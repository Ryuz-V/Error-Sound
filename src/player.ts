import * as cp from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { getConfig } from './config';

export interface SoundItem {
  id: string;
  name: string;
  filePath: string;
  isDefault: boolean;
}

export class AudioPlayer {
  private lastPlayTimestamp = 0;
  private outputChannel: vscode.OutputChannel;

  constructor(private context: vscode.ExtensionContext) {
    this.outputChannel = vscode.window.createOutputChannel('Error Sound');
  }

  public getDefaultSoundPath(): string {
    return this.context.asAbsolutePath(path.join('media', 'sounds', 'default-error.wav'));
  }

  public getSuccessSoundPath(): string | null {
    const p = this.context.asAbsolutePath(path.join('media', 'sounds', 'recovery-chime.wav'));
    return fs.existsSync(p) ? p : null;
  }

  public getAllSounds(): SoundItem[] {
    const defaultPath = this.getDefaultSoundPath();
    const result: SoundItem[] = [];

    if (fs.existsSync(defaultPath)) {
      result.push({
        id: 'default',
        name: 'Default Error Buzz',
        filePath: defaultPath,
        isDefault: true
      });
    }

    const config = getConfig();
    for (const customPath of config.customSounds) {
      try {
        if (fs.existsSync(customPath)) {
          result.push({
            id: customPath,
            name: path.basename(customPath),
            filePath: customPath,
            isDefault: false
          });
        }
      } catch {
        // Ignore unreadable custom paths so a stale entry does not break listing.
      }
    }

    return result;
  }

  public getSelectedSoundPath(): string {
    const config = getConfig();
    const sounds = this.getAllSounds();

    if (config.selectedSound && config.selectedSound !== 'default') {
      const match = sounds.find((s) => s.id === config.selectedSound);
      if (match && fs.existsSync(match.filePath)) {
        return match.filePath;
      }
    }

    const defaultItem = sounds.find((s) => s.isDefault);
    if (defaultItem) {
      return defaultItem.filePath;
    }

    return this.getDefaultSoundPath();
  }

  public playErrorSound(reason?: string, force = false): boolean {
    const config = getConfig();
    if (!config.enabled && !force) {
      return false;
    }

    const now = Date.now();
    if (!force && now - this.lastPlayTimestamp < config.cooldownMs) {
      this.outputChannel.appendLine(`[Cooldown] Suppressed sound for reason: ${reason || 'unspecified'}`);
      return false;
    }

    const soundPath = this.getSelectedSoundPath();
    if (!fs.existsSync(soundPath)) {
      this.outputChannel.appendLine(`[Error] Sound file not found: ${soundPath}`);
      return false;
    }

    this.lastPlayTimestamp = now;
    this.outputChannel.appendLine(`[Play Error Sound] Reason: ${reason || 'manual'}, File: ${path.basename(soundPath)}`);
    this.executePlayback(soundPath, config.volume);
    return true;
  }

  public playDirect(filePath: string, volume?: number): void {
    if (!fs.existsSync(filePath)) {
      vscode.window.showErrorMessage(`Berkas suara tidak ditemukan: ${filePath}`);
      return;
    }
    const config = getConfig();
    const vol = typeof volume === 'number' ? volume : config.volume;
    this.outputChannel.appendLine(`[Sound Preview] Playing: ${path.basename(filePath)}`);
    this.executePlayback(filePath, vol);
  }

  public playRecoverySound(): boolean {
    const config = getConfig();
    if (!config.enabled || !config.triggers.successOnRecovery) {
      return false;
    }

    const sound = this.getSuccessSoundPath();
    if (!sound) {
      return false;
    }

    this.outputChannel.appendLine('[Play] Trigger: Terminal Recovery Success');
    this.executePlayback(sound, config.volume);
    return true;
  }

  private executePlayback(filePath: string, volume: number): void {
    const platform = os.platform();
    const volumeRatio = Math.max(0, Math.min(1, volume / 100));

    try {
      if (platform === 'win32') {
        this.playWindows(filePath, volumeRatio);
      } else if (platform === 'darwin') {
        this.playDarwin(filePath, volumeRatio);
      } else {
        this.playLinux(filePath, volumeRatio);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.outputChannel.appendLine(`[Playback Failure] ${message}`);
    }
  }

  private playWindows(filePath: string, volumeRatio: number): void {
    const normalizedPath = filePath.replace(/'/g, "''");
    let command: string;

    if (filePath.toLowerCase().endsWith('.wav')) {
      command = `(New-Object System.Media.SoundPlayer '${normalizedPath}').PlaySync()`;
    } else {
      const volFormatted = volumeRatio.toFixed(2);
      command = `Add-Type -AssemblyName presentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Open([System.Uri]'${normalizedPath}'); $p.Volume = ${volFormatted}; $p.Play(); Start-Sleep -Milliseconds 1500`;
    }

    const child = cp.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
      windowsHide: true,
      stdio: 'ignore'
    });

    child.on('error', (err) => {
      this.outputChannel.appendLine(`[Windows Audio Error] ${err.message}`);
    });
  }

  private playDarwin(filePath: string, volumeRatio: number): void {
    const child = cp.spawn('afplay', ['-v', volumeRatio.toFixed(2), filePath], {
      stdio: 'ignore'
    });

    child.on('error', (err) => {
      this.outputChannel.appendLine(`[macOS afplay Error] ${err.message}`);
    });
  }

  private playLinux(filePath: string, volumeRatio: number): void {
    const paplayVolume = Math.round(volumeRatio * 65536);
    const child = cp.spawn('paplay', [`--volume=${paplayVolume}`, filePath], {
      stdio: 'ignore'
    });

    child.on('error', () => {
      // Fall back to ALSA when PulseAudio is unavailable (WAV only).
      if (filePath.toLowerCase().endsWith('.wav')) {
        const aplayChild = cp.spawn('aplay', ['-q', filePath], { stdio: 'ignore' });
        aplayChild.on('error', () => {
          this.outputChannel.appendLine('[Linux Audio] Neither paplay nor aplay could play the audio file.');
        });
      }
    });
  }

  public dispose(): void {
    this.outputChannel.dispose();
  }
}
