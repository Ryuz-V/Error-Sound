import * as vscode from 'vscode';
import { getConfig } from '../config';
import { AudioPlayer } from '../player';

export function registerTerminalTrigger(
  context: vscode.ExtensionContext,
  player: AudioPlayer
): void {
  const disposable = vscode.window.onDidEndTerminalShellExecution(async (e) => {
    const config = getConfig();
    if (!config.enabled || !config.triggers.terminal) {
      return;
    }

    if (typeof e.exitCode === 'number' && e.exitCode !== 0) {
      player.playErrorSound('terminal', `Terminal exit code: ${e.exitCode}`);
      return;
    }

    if (config.terminalKeywords && config.terminalKeywords.length > 0) {
      try {
        const stream = e.execution.read();
        const lowerKeywords = config.terminalKeywords.map((k) => k.toLowerCase());

        for await (const chunk of stream) {
          const lowerChunk = chunk.toLowerCase();
          for (const kw of lowerKeywords) {
            if (lowerChunk.includes(kw)) {
              player.playErrorSound('terminal', `Terminal keyword matched: "${kw}"`);
              return;
            }
          }
        }
      } catch {
        // Shell integration stream may be unavailable when a terminal closes early.
      }
    }
  });

  context.subscriptions.push(disposable);
}
