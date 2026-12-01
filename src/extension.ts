import * as vscode from 'vscode';
import { SoundTarget, TARGET_SETTING_KEYS } from './config';
import { registerErrorHighlighter } from './highlighter';
import { AudioPlayer } from './player';
import { pickAndAddCustomSound, showSoundQuickPick } from './quickPick';
import { StatusBarManager } from './statusBar';
import { registerDebugTrigger } from './triggers/debug';
import { registerDiagnosticsTrigger } from './triggers/diagnostics';
import { registerTerminalTrigger } from './triggers/terminal';

let player: AudioPlayer | undefined;
let statusBar: StatusBarManager | undefined;

const TARGET_COMMANDS: Array<{ target: SoundTarget; testCmd: string; pickCmd: string }> = [
  { target: 'code', testCmd: 'errorSound.testCodeSound', pickCmd: 'errorSound.pickCustomCodeSound' },
  {
    target: 'terminal',
    testCmd: 'errorSound.testTerminalSound',
    pickCmd: 'errorSound.pickCustomTerminalSound'
  },
  { target: 'debug', testCmd: 'errorSound.testDebugSound', pickCmd: 'errorSound.pickCustomDebugSound' }
];

export function activate(context: vscode.ExtensionContext): void {
  player = new AudioPlayer(context);
  statusBar = new StatusBarManager();

  registerTerminalTrigger(context, player);
  registerDebugTrigger(context, player);
  registerDiagnosticsTrigger(context, player);
  registerErrorHighlighter(context);

  const openSoundsCmd = vscode.commands.registerCommand('errorSound.openSounds', () => {
    if (!player) {
      return;
    }
    showSoundQuickPick(player, () => statusBar?.update());
  });

  const toggleCmd = vscode.commands.registerCommand('errorSound.toggle', async () => {
    const cfg = vscode.workspace.getConfiguration('errorSound');
    const current = cfg.get<boolean>('enabled', true);
    await cfg.update('enabled', !current, vscode.ConfigurationTarget.Global);
    statusBar?.update();
    const statusMsg = !current ? 'enabled' : 'muted';
    vscode.window.showInformationMessage(`Error Sound is now ${statusMsg}.`);
  });

  const targetDisposables = TARGET_COMMANDS.flatMap(({ target, testCmd, pickCmd }) => {
    const label = TARGET_SETTING_KEYS[target].label;

    const testDisposable = vscode.commands.registerCommand(testCmd, () => {
      if (!player) {
        return;
      }
      const played = player.playErrorSound(target, `Manual Test ${label} Sound`, true);
      if (played) {
        vscode.window.showInformationMessage(`Error Sound: Playing active ${label} error sound.`);
      } else {
        vscode.window.showWarningMessage(`Error Sound: No ${label} sound file available to play.`);
      }
    });

    const pickDisposable = vscode.commands.registerCommand(pickCmd, async () => {
      if (!player) {
        return;
      }
      await pickAndAddCustomSound(player, target);
    });

    return [testDisposable, pickDisposable];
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
    ...targetDisposables,
    settingsCmd,
    configWatcher
  );
}

export function deactivate(): void {
  player?.dispose();
  statusBar?.dispose();
}
