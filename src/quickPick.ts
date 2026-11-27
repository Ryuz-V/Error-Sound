import * as path from 'path';
import * as vscode from 'vscode';
import { getConfig } from './config';
import { AudioPlayer } from './player';

interface SoundQuickPickItem extends vscode.QuickPickItem {
  soundId?: string;
  filePath?: string;
  actionType?: 'sound' | 'toggle' | 'add' | 'settings';
}

export async function showSoundQuickPick(
  player: AudioPlayer,
  onStatusChange?: () => void
): Promise<void> {
  const quickPick = vscode.window.createQuickPick<SoundQuickPickItem>();
  quickPick.placeholder = 'Ketik untuk mencari suara...';
  quickPick.title = 'Error Sound: Cari & Putar Suara';
  quickPick.matchOnDescription = true;
  quickPick.matchOnDetail = true;

  const addBtn: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('add'),
    tooltip: 'Tambah Suara Kustom (.wav / .mp3)'
  };
  const settingsBtn: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('gear'),
    tooltip: 'Buka Pengaturan'
  };
  quickPick.buttons = [addBtn, settingsBtn];

  function refreshItems(): void {
    const config = getConfig();
    const allSounds = player.getAllSounds();
    const items: SoundQuickPickItem[] = [];

    items.push({
      label: config.enabled ? '$(unmute) Status: Aktif' : '$(mute) Status: Dibisukan',
      description: 'Klik untuk menghidupkan / mematikan suara',
      actionType: 'toggle'
    });

    items.push({
      label: 'Daftar Suara',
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
          tooltip: 'Putar / Preview Suara'
        }
      ];

      if (!isSelected) {
        itemButtons.push({
          iconPath: checkIcon,
          tooltip: 'Jadikan Suara Error Aktif'
        });
      }

      if (!s.isDefault) {
        itemButtons.push({
          iconPath: trashIcon,
          tooltip: 'Hapus dari Daftar'
        });
      }

      items.push({
        label: isSelected ? `$(check) ${s.name}` : `$(play) ${s.name}`,
        description: isSelected ? 'Suara Error Aktif' : s.isDefault ? 'Bawaan' : 'Kustom',
        detail: s.filePath,
        soundId: s.id,
        filePath: s.filePath,
        actionType: 'sound',
        buttons: itemButtons
      });
    }

    items.push({
      label: 'Tindakan',
      kind: vscode.QuickPickItemKind.Separator
    });

    items.push({
      label: '$(add) Tambah Suara Kustom Baru...',
      description: 'Pilih file .wav atau .mp3 dari komputer',
      actionType: 'add'
    });

    items.push({
      label: '$(gear) Buka Pengaturan...',
      description: 'Atur volume, cooldown, dan trigger',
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

    if (button.tooltip === 'Putar / Preview Suara') {
      player.playDirect(item.filePath);
    } else if (button.tooltip === 'Jadikan Suara Error Aktif' && item.soundId) {
      await setSelectedSound(item.soundId, item.label.replace(/\$\([^)]+\)\s*/g, ''));
      refreshItems();
    } else if (button.tooltip === 'Hapus dari Daftar' && item.soundId) {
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
      const statusText = !current ? 'diaktifkan' : 'dibisukan';
      vscode.window.showInformationMessage(`Error Sound telah ${statusText}.`);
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
  vscode.window.showInformationMessage(`Suara error aktif diatur ke: "${soundName}"`);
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
    `Suara "${path.basename(soundPath)}" dihapus dari daftar suara.`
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
    openLabel: 'Pilih Berkas Suara (.wav / .mp3)',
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
    `Berhasil menambahkan ${newPaths.length} suara kustom.`
  );

  onUpdated();
}
