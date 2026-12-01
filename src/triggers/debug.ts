import * as vscode from 'vscode';
import { getConfig } from '../config';
import { AudioPlayer } from '../player';

export function registerDebugTrigger(
  context: vscode.ExtensionContext,
  player: AudioPlayer
): void {
  const factory: vscode.DebugAdapterTrackerFactory = {
    createDebugAdapterTracker(_session: vscode.DebugSession) {
      return {
        onDidSendMessage: (message: unknown) => {
          const config = getConfig();
          if (!config.enabled || !config.triggers.debug) {
            return;
          }

          if (!message || typeof message !== 'object') {
            return;
          }

          const msg = message as {
            type?: string;
            event?: string;
            body?: {
              reason?: string;
              exitCode?: number;
              category?: string;
            };
          };

          if (msg.type !== 'event') {
            return;
          }

          if (msg.event === 'stopped' && msg.body?.reason === 'exception') {
            player.playErrorSound('debug', 'Debugger exception caught');
            return;
          }

          if (
            msg.event === 'exited' &&
            typeof msg.body?.exitCode === 'number' &&
            msg.body.exitCode !== 0
          ) {
            player.playErrorSound('debug', `Debugger exited with code ${msg.body.exitCode}`);
            return;
          }

          if (msg.event === 'output' && msg.body?.category === 'stderr') {
            player.playErrorSound('debug', 'Debugger output stderr');
            return;
          }
        }
      };
    }
  };

  const disposable = vscode.debug.registerDebugAdapterTrackerFactory('*', factory);
  context.subscriptions.push(disposable);
}
