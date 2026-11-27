import * as vscode from 'vscode';
import { getConfig } from '../config';
import { AudioPlayer } from '../player';

const EDIT_FALLBACK_DELAY_MS = 280;

export function registerDiagnosticsTrigger(
  context: vscode.ExtensionContext,
  player: AudioPlayer
): void {
  const errorCountsByUri = new Map<string, number>();
  const editedUris = new Set<string>();
  const fallbackTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const clearFallbackTimer = (uriStr: string): void => {
    const timer = fallbackTimers.get(uriStr);
    if (timer) {
      clearTimeout(timer);
      fallbackTimers.delete(uriStr);
    }
  };

  const countErrors = (uri: vscode.Uri): number => {
    return vscode.languages
      .getDiagnostics(uri)
      .filter((d) => d.severity === vscode.DiagnosticSeverity.Error).length;
  };

  const editDisposable = vscode.workspace.onDidChangeTextDocument((e) => {
    if (e.document.uri.scheme !== 'file' || e.contentChanges.length === 0) {
      return;
    }

    const config = getConfig();
    if (!config.enabled || !config.triggers.diagnostics) {
      return;
    }

    const uri = e.document.uri;
    const uriStr = uri.toString();
    editedUris.add(uriStr);
    clearFallbackTimer(uriStr);

    // Some language servers skip republishing when an edit leaves the exact same error intact.
    const timer = setTimeout(() => {
      fallbackTimers.delete(uriStr);
      if (!editedUris.has(uriStr)) {
        return;
      }
      editedUris.delete(uriStr);

      const cfg = getConfig();
      if (!cfg.enabled || !cfg.triggers.diagnostics) {
        return;
      }

      const currentErrorCount = countErrors(uri);
      errorCountsByUri.set(uriStr, currentErrorCount);
      if (currentErrorCount > 0) {
        player.playErrorSound(`Diagnostics: ${currentErrorCount} error(s) in ${uri.fsPath}`);
      }
    }, EDIT_FALLBACK_DELAY_MS);

    fallbackTimers.set(uriStr, timer);
  });

  const diagnosticDisposable = vscode.languages.onDidChangeDiagnostics((e) => {
    const config = getConfig();
    if (!config.enabled || !config.triggers.diagnostics) {
      return;
    }

    for (const uri of e.uris) {
      if (uri.scheme !== 'file') {
        continue;
      }

      const uriStr = uri.toString();
      clearFallbackTimer(uriStr);

      const currentErrorCount = countErrors(uri);
      const previousErrorCount = errorCountsByUri.get(uriStr);
      const wasEdited = editedUris.delete(uriStr);
      errorCountsByUri.set(uriStr, currentErrorCount);

      if (wasEdited) {
        if (currentErrorCount > 0) {
          player.playErrorSound(`Diagnostics: ${currentErrorCount} error(s) in ${uri.fsPath}`);
          break;
        }
        continue;
      }

      // Ignore initial diagnostic scan when opening an untouched file.
      if (previousErrorCount !== undefined && currentErrorCount > previousErrorCount) {
        const delta = currentErrorCount - previousErrorCount;
        player.playErrorSound(`Diagnostics: +${delta} error(s) in ${uri.fsPath}`);
        break;
      }
    }
  });

  const closeDisposable = vscode.workspace.onDidCloseTextDocument((doc) => {
    const uriStr = doc.uri.toString();
    clearFallbackTimer(uriStr);
    editedUris.delete(uriStr);
    errorCountsByUri.delete(uriStr);
  });

  const timerCleanup = new vscode.Disposable(() => {
    for (const timer of fallbackTimers.values()) {
      clearTimeout(timer);
    }
    fallbackTimers.clear();
  });

  context.subscriptions.push(
    editDisposable,
    diagnosticDisposable,
    closeDisposable,
    timerCleanup
  );
}
