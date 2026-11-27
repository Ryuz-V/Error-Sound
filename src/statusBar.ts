import * as vscode from 'vscode';
import { getConfig } from './config';

export class StatusBarManager {
  private item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100
    );
    this.item.command = 'errorSound.openSounds';
    this.update();
    this.item.show();
  }

  public update(): void {
    const config = getConfig();
    if (config.enabled) {
      this.item.text = '$(unmute) Sound';
      this.item.tooltip = 'Error Sound: Aktif (Klik untuk membuka daftar suara)';
      this.item.backgroundColor = undefined;
    } else {
      this.item.text = '$(mute) Sound';
      this.item.tooltip = 'Error Sound: Dibisukan (Klik untuk membuka daftar suara / aktifkan)';
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }
  }

  public dispose(): void {
    this.item.dispose();
  }
}
