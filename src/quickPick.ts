import * as path from 'path';
import * as vscode from 'vscode';
import { getConfig } from './config';
import { AudioPlayer } from './player';

interface SoundQuickPickItem extends vscode.QuickPickItem {
  soundId?: string;
  filePath?: string;
  actionType?: 'sound' | 'toggle' | 'add' | 'settings';
}

const PREVIEW_TOOLTIP = 'Play / Preview Sound';
const SET_ACTIVE_TOOLTIP = 'Set as Active Error Sound';
const REMOVE_TOOLTIP = 'Remove from List';

export async function showSoundQuickPick(
  player: AudioPlayer,
  onStatusChange?: () => void
): Promise<void> {
  const quickPick = vscode.window.createQuickPick<SoundQuickPickItem>();
  quickPick.placeholder = 'Type to search sounds...';
  quickPick.title = 'Error Sound: Search & Play Sounds';
  quickPick.matchOnDescription = true;
  quickPick.matchOnDetail = true;

  const addBtn: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('add'),
    tooltip: 'Add Custom Sound (.wav / .mp3)'
  };
  const settingsBtn: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('gear'),
    tooltip: 'Open Settings'
  };
  quickPick.buttons = [addBtn, settingsBtn];

  function refreshItems(): void {
    const config = getConfig();
    const allSounds = player.getAllSounds();
    const items: SoundQuickPickItem[] = [];

    items.push({
      label: config.enabled ? '$(unmute) Status: Enabled' : '$(mute) Status: Muted',
      description: 'Click to enable or mute sounds',
      actionType: 'toggle'
    });

    items.push({
      label: 'Sounds',
      kind: vscode.QuickPickItemKind.Separator
    });

    const playIcon = new vscode.ThemeIcon('play');
    const checkIcon = new vscode.ThemeIcon('check');
    const trashIcon = new vscode.ThemeIcon('trash');

    for (const s of allSounds) {
      const isSelected =
        (s.isDefault && (config.selectedSound === 'default' || !config.selectedSound)) ||
        config.selectedSound === s.id;

      const itemButtons: vscode.QuickInputButton[] = [
        {
          iconPath: playIcon,
          tooltip: PREVIEW_TOOLTIP
        }
      ];

      if (!isSelected) {
        itemButtons.push({
          iconPath: checkIcon,
          tooltip: SET_ACTIVE_TOOLTIP
        });
      }

      if (!s.isDefault) {
        itemButtons.push({
          iconPath: trashIcon,
          tooltip: REMOVE_TOOLTIP
        });
      }

      items.push({
        label: isSelected ? `$(check) ${s.name}` : `$(play) ${s.name}`,
        description: isSelected ? 'Active Error Sound' : s.isDefault ? 'Default' : 'Custom',
        detail: s.filePath,
        soundId: s.id,
        filePath: s.filePath,
        actionType: 'sound',
        buttons: itemButtons
      });
    }

    items.push({
      label: 'Actions',
      kind: vscode.QuickPickItemKind.Separator
    });

    items.push({
      label: '$(add) Add Custom Sound...',
      description: 'Select a .wav or .mp3 file from your computer',
      actionType: 'add'
    });

    items.push({
      label: '$(gear) Open Settings...',
      description: 'Configure volume, cooldown, and triggers',
      actionType: 'settings'
    });

    quickPick.items = items;
  }

  quickPick.onDidTriggerButton(async (button) => {
    if (button === addBtn) {
      await pickAndAddCustomSound(player, refreshItems);
    } else if (button === settingsBtn) {
      quickPick.hide();
      vscode.commands.executeCommand('workbench.action.openSettings', 'errorSound');
    }
  });

  quickPick.onDidTriggerItemButton(async (e) => {
    const item = e.item;
    const button = e.button;

    if (!item.filePath) {
      return;
    }

    if (button.tooltip === PREVIEW_TOOLTIP) {
      player.playDirect(item.filePath);
    } else if (button.tooltip === SET_ACTIVE_TOOLTIP && item.soundId) {
      await setSelectedSound(item.soundId, item.label.replace(/\$\([^)]+\)\s*/g, ''));
      refreshItems();
    } else if (button.tooltip === REMOVE_TOOLTIP && item.soundId) {
      await removeCustomSound(item.soundId);
      refreshItems();
    }
  });

  quickPick.onDidAccept(async () => {
    const selected = quickPick.selectedItems[0];
    if (!selected) {
      return;
    }

    if (selected.actionType === 'toggle') {
      const cfg = vscode.workspace.getConfiguration('errorSound');
      const current = cfg.get<boolean>('enabled', true);
      await cfg.update('enabled', !current, vscode.ConfigurationTarget.Global);
      onStatusChange?.();
      refreshItems();
      const statusText = !current ? 'enabled' : 'muted';
      vscode.window.showInformationMessage(`Error Sound is now ${statusText}.`);
    } else if (selected.actionType === 'sound' && selected.filePath && selected.soundId) {
      player.playDirect(selected.filePath);
      const cleanName = selected.label.replace(/\$\([^)]+\)\s*/g, '');
      await setSelectedSound(selected.soundId, cleanName);
      refreshItems();
    } else if (selected.actionType === 'add') {
      await pickAndAddCustomSound(player, refreshItems);
    } else if (selected.actionType === 'settings') {
      quickPick.hide();
      vscode.commands.executeCommand('workbench.action.openSettings', 'errorSound');
    }
  });

  refreshItems();
  quickPick.show();
}

async function setSelectedSound(soundId: string, soundName: string): Promise<void> {
  const cfg = vscode.workspace.getConfiguration('errorSound');
  await cfg.update('selectedSound', soundId, vscode.ConfigurationTarget.Global);
  vscode.window.showInformationMessage(`Active error sound set to "${soundName}".`);
}

async function removeCustomSound(soundPath: string): Promise<void> {
  const cfg = vscode.workspace.getConfiguration('errorSound');
  const currentList = cfg.get<string[]>('customSounds', []);
  const updated = currentList.filter((p) => p !== soundPath);
  await cfg.update('customSounds', updated, vscode.ConfigurationTarget.Global);

  const selected = cfg.get<string>('selectedSound', 'default');
  if (selected === soundPath) {
    await cfg.update('selectedSound', 'default', vscode.ConfigurationTarget.Global);
  }

  vscode.window.showInformationMessage(
    `Removed "${path.basename(soundPath)}" from custom sounds.`
  );
}

async function pickAndAddCustomSound(
  player: AudioPlayer,
  onUpdated: () => void
): Promise<void> {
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
    player.playDirect(newPaths[0]);
  }

  vscode.window.showInformationMessage(
    `Added ${newPaths.length} custom sound(s).`
  );

  onUpdated();
}
