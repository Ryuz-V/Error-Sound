import * as path from 'path';
import * as vscode from 'vscode';
import { getConfig, SoundTarget, TARGET_SETTING_KEYS } from './config';
import { AudioPlayer } from './player';

interface SoundQuickPickItem extends vscode.QuickPickItem {
  soundId?: string;
  filePath?: string;
  target?: SoundTarget;
  actionType?: 'sound' | 'toggle' | 'add' | 'settings';
}

const PREVIEW_TOOLTIP = 'Play / Preview Sound';
const SET_ACTIVE_TOOLTIP = 'Set as Active Sound';
const REMOVE_TOOLTIP = 'Remove from List';

export async function showSoundQuickPick(
  player: AudioPlayer,
  onStatusChange?: () => void
): Promise<void> {
  const quickPick = vscode.window.createQuickPick<SoundQuickPickItem>();
  quickPick.placeholder = 'Type to search Code, Terminal & Debugger error sounds...';
  quickPick.title = 'Error Sound: Code, Terminal & Debugger Sound Picker';
  quickPick.matchOnDescription = true;
  quickPick.matchOnDetail = true;

  const settingsBtn: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('gear'),
    tooltip: 'Open Settings'
  };
  quickPick.buttons = [settingsBtn];

  const appendTargetSection = (
    items: SoundQuickPickItem[],
    target: SoundTarget,
    playIcon: vscode.ThemeIcon,
    checkIcon: vscode.ThemeIcon,
    trashIcon: vscode.ThemeIcon
  ): void => {
    const meta = TARGET_SETTING_KEYS[target];
    const activeId = player.getActiveSoundId(target);
    const sounds = player.getAllSounds(target);

    items.push({
      label: `${meta.label} Error Sound`,
      kind: vscode.QuickPickItemKind.Separator
    });

    for (const s of sounds) {
      const isSelected = (s.isDefault && activeId === 'default') || activeId === s.id;
      const itemButtons: vscode.QuickInputButton[] = [
        { iconPath: playIcon, tooltip: PREVIEW_TOOLTIP }
      ];

      if (!isSelected) {
        itemButtons.push({ iconPath: checkIcon, tooltip: SET_ACTIVE_TOOLTIP });
      }
      if (!s.isDefault) {
        itemButtons.push({ iconPath: trashIcon, tooltip: REMOVE_TOOLTIP });
      }

      items.push({
        label: isSelected ? `$(check) ${s.name}` : `$(play) ${s.name}`,
        description: isSelected
          ? `Active (${meta.label})`
          : s.isDefault
            ? `Default (${meta.label})`
            : `Custom (${meta.label})`,
        detail: s.filePath,
        soundId: s.id,
        filePath: s.filePath,
        target,
        actionType: 'sound',
        buttons: itemButtons
      });
    }

    items.push({
      label: `$(add) Add Custom ${meta.label} Sound...`,
      description: `Select a .wav or .mp3 file for ${meta.label} errors`,
      target,
      actionType: 'add'
    });
  };

  function refreshItems(): void {
    const config = getConfig();
    const items: SoundQuickPickItem[] = [];

    items.push({
      label: config.enabled ? '$(unmute) Status: Enabled' : '$(mute) Status: Muted',
      description: 'Click to enable or mute sounds',
      actionType: 'toggle'
    });

    const playIcon = new vscode.ThemeIcon('play');
    const checkIcon = new vscode.ThemeIcon('check');
    const trashIcon = new vscode.ThemeIcon('trash');

    appendTargetSection(items, 'code', playIcon, checkIcon, trashIcon);
    appendTargetSection(items, 'terminal', playIcon, checkIcon, trashIcon);
    appendTargetSection(items, 'debug', playIcon, checkIcon, trashIcon);

    items.push({
      label: 'Settings',
      kind: vscode.QuickPickItemKind.Separator
    });

    items.push({
      label: '$(gear) Open Settings...',
      description: 'Configure volume, cooldown, highlight box, and triggers',
      actionType: 'settings'
    });

    quickPick.items = items;
  }

  quickPick.onDidTriggerButton((button) => {
    if (button === settingsBtn) {
      quickPick.hide();
      vscode.commands.executeCommand('workbench.action.openSettings', 'errorSound');
    }
  });

  quickPick.onDidTriggerItemButton(async (e) => {
    const item = e.item;
    const button = e.button;

    if (!item.filePath || !item.target) {
      return;
    }

    if (button.tooltip === PREVIEW_TOOLTIP) {
      player.playDirect(item.filePath);
    } else if (button.tooltip === SET_ACTIVE_TOOLTIP && item.soundId) {
      await setSelectedSound(
        item.target,
        item.soundId,
        item.label.replace(/\$\([^)]+\)\s*/g, '')
      );
      refreshItems();
    } else if (button.tooltip === REMOVE_TOOLTIP && item.soundId) {
      await removeCustomSound(item.target, item.soundId);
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
    } else if (
      selected.actionType === 'sound' &&
      selected.filePath &&
      selected.soundId &&
      selected.target
    ) {
      player.playDirect(selected.filePath);
      const cleanName = selected.label.replace(/\$\([^)]+\)\s*/g, '');
      await setSelectedSound(selected.target, selected.soundId, cleanName);
      refreshItems();
    } else if (selected.actionType === 'add' && selected.target) {
      await pickAndAddCustomSound(player, selected.target, refreshItems);
    } else if (selected.actionType === 'settings') {
      quickPick.hide();
      vscode.commands.executeCommand('workbench.action.openSettings', 'errorSound');
    }
  });

  refreshItems();
  quickPick.show();
}

async function setSelectedSound(
  target: SoundTarget,
  soundId: string,
  soundName: string
): Promise<void> {
  const meta = TARGET_SETTING_KEYS[target];
  const cfg = vscode.workspace.getConfiguration('errorSound');
  await cfg.update(meta.active, soundId, vscode.ConfigurationTarget.Global);
  vscode.window.showInformationMessage(`${meta.label} error sound set to "${soundName}".`);
}

async function removeCustomSound(target: SoundTarget, soundPath: string): Promise<void> {
  const meta = TARGET_SETTING_KEYS[target];
  const cfg = vscode.workspace.getConfiguration('errorSound');

  const currentList = cfg.get<string[]>(meta.list, []);
  const updated = currentList.filter((p) => p !== soundPath);
  await cfg.update(meta.list, updated, vscode.ConfigurationTarget.Global);

  // Also clean up legacy shared list if the sound came from an older setup.
  const legacyList = cfg.get<string[]>('customSounds', []);
  if (legacyList.includes(soundPath)) {
    await cfg.update(
      'customSounds',
      legacyList.filter((p) => p !== soundPath),
      vscode.ConfigurationTarget.Global
    );
  }

  const active = cfg.get<string>(meta.active, 'default');
  if (active === soundPath) {
    await cfg.update(meta.active, 'default', vscode.ConfigurationTarget.Global);
  }

  vscode.window.showInformationMessage(
    `Removed "${path.basename(soundPath)}" from ${meta.label} custom sounds.`
  );
}

export async function pickAndAddCustomSound(
  player: AudioPlayer,
  target: SoundTarget,
  onUpdated?: () => void
): Promise<void> {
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

  if (newPaths.length > 0) {
    await cfg.update(meta.active, newPaths[0], vscode.ConfigurationTarget.Global);
    player.playDirect(newPaths[0]);
  }

  vscode.window.showInformationMessage(
    `Added ${newPaths.length} custom ${meta.label} sound(s) and set as active.`
  );

  onUpdated?.();
}
