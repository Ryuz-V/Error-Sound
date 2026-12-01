import * as vscode from 'vscode';
import { registerErrorHighlighter } from './highlighter';
import { AudioPlayer } from './player';
import { showSoundQuickPick } from './quickPick';
import { StatusBarManager } from './statusBar';
import { registerDebugTrigger } from './triggers/debug';
import { registerDiagnosticsTrigger } from './triggers/diagnostics';
import { registerTerminalTrigger } from './triggers/terminal';

let player: AudioPlayer | undefined;
let statusBar: StatusBarManager | undefined;

export function activate(context: vscode.ExtensionContext): void {
  player = new AudioPlayer(context);
  statusBar = new StatusBarManager();

  registerTerminalTrigger(context, player);
  registerDebugTrigger(context, player);
  registerDiagnosticsTrigger(context, player);
  registerErrorHighlighter(context);

  const openSoundsCmd = vscode.commands.registerCommand(
    'errorSound.openSounds',
    () => {
      if (!player) {
        return;
      }
      showSoundQuickPick(player, () => statusBar?.update());
    }
  );

  const toggleCmd = vscode.commands.registerCommand('errorSound.toggle', async () => {
    const cfg = vscode.workspace.getConfiguration('errorSound');
    const current = cfg.get<boolean>('enabled', true);
    await cfg.update('enabled', !current, vscode.ConfigurationTarget.Global);
    statusBar?.update();
    const statusMsg = !current ? 'enabled' : 'muted';
    vscode.window.showInformationMessage(`Error Sound is now ${statusMsg}.`);
  });

  const testCmd = vscode.commands.registerCommand('errorSound.testSound', () => {
    if (!player) {
      return;
    }
    const played = player.playErrorSound('Manual Test Sound', true);
    if (played) {
      vscode.window.showInformationMessage('Error Sound: Playing active error sound.');
    } else {
      vscode.window.showWarningMessage('Error Sound: No sound file available to play.');
    }
  });

  const pickSoundCmd = vscode.commands.registerCommand('errorSound.pickCustomSound', async () => {
    const uris = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: true,
      openLabel: 'Select Audio File (.wav / .mp3)',
      filters: {
        Audio: ['wav', 'mp3']
      }
    });

    if (!uris || uris.length === 0) {
      return;
    }

    const cfg = vscode.workspace.getConfiguration('errorSound');
    const currentList = cfg.get<string[]>('customSounds', []);
    const newPaths = uris.map((u) => u.fsPath);
    const combined = Array.from(new Set([...currentList, ...newPaths]));

    await cfg.update('customSounds', combined, vscode.ConfigurationTarget.Global);
    if (newPaths.length > 0) {
      await cfg.update('selectedSound', newPaths[0], vscode.ConfigurationTarget.Global);
      player?.playDirect(newPaths[0]);
    }

    vscode.window.showInformationMessage(
      `Error Sound: Added ${newPaths.length} custom sound file(s) and set as active.`
    );
  });

  const settingsCmd = vscode.commands.registerCommand('errorSound.openSettings', () => {
    vscode.commands.executeCommand('workbench.action.openSettings', 'errorSound');
  });

  const configWatcher = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration('errorSound')) {
      statusBar?.update();
    }
  });

  context.subscriptions.push(
    player,
    statusBar,
    openSoundsCmd,
    toggleCmd,
    testCmd,
    pickSoundCmd,
    settingsCmd,
    configWatcher
  );
}

export function deactivate(): void {
  player?.dispose();
  statusBar?.dispose();
}
