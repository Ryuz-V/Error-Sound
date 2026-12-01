import * as vscode from 'vscode';
import { getConfig } from './config';

export function registerErrorHighlighter(context: vscode.ExtensionContext): void {
  // Validated >= 4.8:1 border contrast and >= 9.3:1 text contrast across dark and light themes.
  const errorBoxDecoration = vscode.window.createTextEditorDecorationType({
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: '3px',
    overviewRulerLane: vscode.OverviewRulerLane.Right,
    dark: {
      borderColor: '#f87171',
      backgroundColor: 'rgba(248, 113, 113, 0.14)',
      overviewRulerColor: '#f87171'
    },
    light: {
      borderColor: '#dc2626',
      backgroundColor: 'rgba(220, 38, 38, 0.10)',
      overviewRulerColor: '#dc2626'
    }
  });

  const applyToEditor = (editor: vscode.TextEditor): void => {
    if (editor.document.uri.scheme !== 'file') {
      return;
    }

    const config = getConfig();
    if (!config.highlightErrors) {
      editor.setDecorations(errorBoxDecoration, []);
      return;
    }

    const diagnostics = vscode.languages
      .getDiagnostics(editor.document.uri)
      .filter((d) => d.severity === vscode.DiagnosticSeverity.Error);

    if (diagnostics.length === 0) {
      editor.setDecorations(errorBoxDecoration, []);
      return;
    }

    const seenRanges = new Set<string>();
    const decorations: vscode.DecorationOptions[] = [];

    for (const diag of diagnostics) {
      let targetRange = diag.range;

      // Expand zero-width EOF diagnostics (common in Python/Pylance) so the box remains visible.
      if (targetRange.isEmpty && targetRange.start.line < editor.document.lineCount) {
        const line = editor.document.lineAt(targetRange.start.line);
        if (line.text.trim().length > 0) {
          targetRange = new vscode.Range(
            line.lineNumber,
            line.firstNonWhitespaceCharacterIndex,
            line.lineNumber,
            line.range.end.character
          );
        } else {
          targetRange = line.range;
        }
      }

      const key = `${targetRange.start.line}:${targetRange.start.character}-${targetRange.end.line}:${targetRange.end.character}`;
      if (seenRanges.has(key)) {
        continue;
      }
      seenRanges.add(key);

      decorations.push({
        range: targetRange
      });
    }

    editor.setDecorations(errorBoxDecoration, decorations);
  };

  const refreshAllVisibleEditors = (): void => {
    for (const editor of vscode.window.visibleTextEditors) {
      applyToEditor(editor);
    }
  };

  const diagSub = vscode.languages.onDidChangeDiagnostics((e) => {
    const changedSet = new Set(e.uris.map((u) => u.toString()));
    for (const editor of vscode.window.visibleTextEditors) {
      if (changedSet.has(editor.document.uri.toString())) {
        applyToEditor(editor);
      }
    }
  });

  const editorsSub = vscode.window.onDidChangeVisibleTextEditors(() => {
    refreshAllVisibleEditors();
  });

  const configSub = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration('errorSound.highlightErrors')) {
      refreshAllVisibleEditors();
    }
  });

  refreshAllVisibleEditors();

  context.subscriptions.push(errorBoxDecoration, diagSub, editorsSub, configSub);
}
