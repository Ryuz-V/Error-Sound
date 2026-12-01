import * as vscode from 'vscode';
import { getConfig } from '../config';
import { AudioPlayer } from '../player';

const TYPING_SETTLE_MS = 350;
const SPAM_FALLBACK_MS = 250;

export function registerDiagnosticsTrigger(
  context: vscode.ExtensionContext,
  player: AudioPlayer
): void {
  const errorCountsByUri = new Map<string, number>();
  const editedUris = new Set<string>();
  const lastEditTimestampByUri = new Map<string, number>();
  const settleTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const clearSettleTimer = (uriStr: string): void => {
    const timer = settleTimers.get(uriStr);
    if (timer) {
      clearTimeout(timer);
      settleTimers.delete(uriStr);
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
    const now = Date.now();

    editedUris.add(uriStr);
    lastEditTimestampByUri.set(uriStr, now);
    clearSettleTimer(uriStr);

    const delayMs = config.cooldownEnabled ? TYPING_SETTLE_MS : SPAM_FALLBACK_MS;

    const timer = setTimeout(() => {
      settleTimers.delete(uriStr);
      if (!editedUris.has(uriStr)) {
        return;
      }

      const cfg = getConfig();
      if (!cfg.enabled || !cfg.triggers.diagnostics) {
        editedUris.delete(uriStr);
        return;
      }

      const currentErrorCount = countErrors(uri);
      errorCountsByUri.set(uriStr, currentErrorCount);

      if (currentErrorCount > 0) {
        editedUris.delete(uriStr);
        player.playErrorSound('code', `Diagnostics: ${currentErrorCount} error(s) in ${uri.fsPath}`);
      } else {
        // Keep editedUris briefly in case a slower language server publishes errors slightly after typing stops.
        setTimeout(() => {
          editedUris.delete(uriStr);
        }, 650);
      }
    }, delayMs);

    settleTimers.set(uriStr, timer);
  });

  const diagnosticDisposable = vscode.languages.onDidChangeDiagnostics((e) => {
    const config = getConfig();
    if (!config.enabled || !config.triggers.diagnostics) {
      return;
    }

    const now = Date.now();

    for (const uri of e.uris) {
      if (uri.scheme !== 'file') {
        continue;
      }

      const uriStr = uri.toString();
      const currentErrorCount = countErrors(uri);
      const previousErrorCount = errorCountsByUri.get(uriStr);
      errorCountsByUri.set(uriStr, currentErrorCount);

      if (editedUris.has(uriStr)) {
        const lastEdit = lastEditTimestampByUri.get(uriStr) ?? 0;

        // When cooldown is enabled, wait until keystrokes pause so mid-word typing does not fire repeatedly.
        if (config.cooldownEnabled && now - lastEdit < TYPING_SETTLE_MS) {
          continue;
        }

        clearSettleTimer(uriStr);
        editedUris.delete(uriStr);

        if (currentErrorCount > 0) {
          player.playErrorSound('code', `Diagnostics: ${currentErrorCount} error(s) in ${uri.fsPath}`);
          break;
        }
        continue;
      }

      // Ignore initial diagnostic scan when opening an untouched file.
      if (previousErrorCount !== undefined && currentErrorCount > previousErrorCount) {
        const delta = currentErrorCount - previousErrorCount;
        player.playErrorSound('code', `Diagnostics: +${delta} error(s) in ${uri.fsPath}`);
        break;
      }
    }
  });

  const closeDisposable = vscode.workspace.onDidCloseTextDocument((doc) => {
    const uriStr = doc.uri.toString();
    clearSettleTimer(uriStr);
    editedUris.delete(uriStr);
    lastEditTimestampByUri.delete(uriStr);
    errorCountsByUri.delete(uriStr);
  });

  const timerCleanup = new vscode.Disposable(() => {
    for (const timer of settleTimers.values()) {
      clearTimeout(timer);
    }
    settleTimers.clear();
  });

  context.subscriptions.push(
    editDisposable,
    diagnosticDisposable,
    closeDisposable,
    timerCleanup
  );
}
