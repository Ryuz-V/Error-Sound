import * as vscode from 'vscode';
import { SoundTarget, TARGET_SETTING_KEYS } from './config';
import { registerErrorHighlighter } from './highlighter';
import { AudioPlayer } from './player';
import { StatusBarManager } from './statusBar';
import { registerDebugTrigger } from './triggers/debug';
import { registerDiagnosticsTrigger } from './triggers/diagnostics';
import { registerTerminalTrigger } from './triggers/terminal';

let player: AudioPlayer | undefined;
let statusBar: StatusBarManager | undefined;

const PICK_COMMANDS: Array<{ target: SoundTarget; command: string }> = [
  { target: 'code', command: 'errorSound.pickCustomCodeSound' },
  { target: 'terminal', command: 'errorSound.pickCustomTerminalSound' },
  { target: 'debug', command: 'errorSound.pickCustomDebugSound' }
];

async function pickCustomSound(audioPlayer: AudioPlayer, target: SoundTarget): Promise<void> {
  const meta = TARGET_SETTING_KEYS[target];
  const uris = await vscode.window.showOpenDialog({
    canSelectFiles: true,
    canSelectFolders: false,
    canSelectMany: true,
    openLabel: `Select ${meta.label} Audio File (.wav / .mp3)`,
    filters: {
      Audio: ['wav', 'mp3']
    }
  });

  if (!uris || uris.length === 0) {
    return;
  }

  const cfg = vscode.workspace.getConfiguration('errorSound');
  const currentList = cfg.get<string[]>(meta.list, []);
  const newPaths = uris.map((u) => u.fsPath);
  const combined = Array.from(new Set([...currentList, ...newPaths]));

  await cfg.update(meta.list, combined, vscode.ConfigurationTarget.Global);
  await cfg.update(meta.active, newPaths[0], vscode.ConfigurationTarget.Global);
  audioPlayer.playDirect(newPaths[0]);

  vscode.window.showInformationMessage(
    `Added ${newPaths.length} custom ${meta.label} sound(s) and set as active.`
  );
}

export function activate(context: vscode.ExtensionContext): void {
  player = new AudioPlayer(context);
  statusBar = new StatusBarManager();

  registerTerminalTrigger(context, player);
  registerDebugTrigger(context, player);
  registerDiagnosticsTrigger(context, player);
  registerErrorHighlighter(context);

  const toggleCmd = vscode.commands.registerCommand('errorSound.toggle', async () => {
    const cfg = vscode.workspace.getConfiguration('errorSound');
    const current = cfg.get<boolean>('enabled', true);
    await cfg.update('enabled', !current, vscode.ConfigurationTarget.Global);
    statusBar?.update();
    const statusMsg = !current ? 'enabled' : 'muted';
    vscode.window.showInformationMessage(`Error Sound is now ${statusMsg}.`);
  });

  const pickDisposables = PICK_COMMANDS.map(({ target, command }) =>
    vscode.commands.registerCommand(command, async () => {
      if (!player) {
        return;
      }
      await pickCustomSound(player, target);
    })
  );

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
    toggleCmd,
    ...pickDisposables,
    settingsCmd,
    configWatcher
  );
}

export function deactivate(): void {
  player?.dispose();
  statusBar?.dispose();
}
