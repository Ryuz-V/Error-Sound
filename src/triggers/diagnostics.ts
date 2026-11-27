import * as vscode from 'vscode';
import { getConfig } from '../config';
import { AudioPlayer } from '../player';

export function registerDiagnosticsTrigger(
  context: vscode.ExtensionContext,
  player: AudioPlayer
): void {
  // Map of document URI string to last known count of DiagnosticSeverity.Error
  const errorCountsByUri = new Map<string, number>();

  const diagnosticDisposable = vscode.languages.onDidChangeDiagnostics((e) => {
    const config = getConfig();
    if (!config.enabled || !config.triggers.diagnostics) {
      return;
    }

    for (const uri of e.uris) {
      // Only monitor file schemes (ignore internal/git/output documents)
      if (uri.scheme !== 'file') {
        continue;
      }

      const diags = vscode.languages.getDiagnostics(uri);
      const currentErrorCount = diags.filter(
        (d) => d.severity === vscode.DiagnosticSeverity.Error
      ).length;

      const previousErrorCount = errorCountsByUri.get(uri.toString()) ?? 0;
      errorCountsByUri.set(uri.toString(), currentErrorCount);

      // Play sound only when NEW errors are introduced, not on every keystroke
      if (currentErrorCount > previousErrorCount) {
        const delta = currentErrorCount - previousErrorCount;
        player.playErrorSound(`Diagnostics: +${delta} error(s) in ${uri.fsPath}`);
        break; // Trigger once per diagnostic batch to respect cooldown
      }
    }
  });

  // Clean up cache when document is closed
  const closeDisposable = vscode.workspace.onDidCloseTextDocument((doc) => {
    errorCountsByUri.delete(doc.uri.toString());
  });

  context.subscriptions.push(diagnosticDisposable, closeDisposable);
}
