import * as cp from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Readable, Writable } from 'stream';
import * as vscode from 'vscode';
import { getConfig, SoundTarget, TARGET_SETTING_KEYS } from './config';

type WinAudioWorker = cp.ChildProcessByStdio<Writable, null, Readable>;

export interface SoundItem {
  id: string;
  name: string;
  filePath: string;
  isDefault: boolean;
}

export class AudioPlayer {
  private lastPlayTimestamp = 0;
  private outputChannel: vscode.OutputChannel;
  private winWorker: WinAudioWorker | null = null;
  private isDisposed = false;

  constructor(private context: vscode.ExtensionContext) {
    this.outputChannel = vscode.window.createOutputChannel('Error Sound');
    if (os.platform() === 'win32') {
      this.ensureWindowsWorker();
    }
  }

  public getDefaultSoundPath(): string {
    return this.context.asAbsolutePath(path.join('media', 'sounds', 'perfect-fart.mp3'));
  }

  public getAllSounds(target: SoundTarget): SoundItem[] {
    const defaultPath = this.getDefaultSoundPath();
    const result: SoundItem[] = [];

    if (fs.existsSync(defaultPath)) {
      result.push({
        id: 'default',
        name: 'Default (perfect-fart.mp3)',
        filePath: defaultPath,
        isDefault: true
      });
    }

    const config = getConfig();
    const listKey = TARGET_SETTING_KEYS[target].list;
    const targetPaths = config[listKey];
    const mergedPaths = Array.from(new Set([...targetPaths, ...config.legacyCustomSounds]));

    for (const customPath of mergedPaths) {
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

  public getActiveSoundId(target: SoundTarget): string {
    const config = getConfig();
    const activeKey = TARGET_SETTING_KEYS[target].active;
    const targetSound = config[activeKey];
    if (targetSound && targetSound !== 'default') {
      return targetSound;
    }
    if (config.legacySelectedSound && config.legacySelectedSound !== 'default') {
      return config.legacySelectedSound;
    }
    return 'default';
  }

  public getSelectedSoundPath(target: SoundTarget): string {
    const activeId = this.getActiveSoundId(target);
    const sounds = this.getAllSounds(target);

    if (activeId !== 'default') {
      const match = sounds.find((s) => s.id === activeId);
      if (match && fs.existsSync(match.filePath)) {
        return match.filePath;
      }
      if (fs.existsSync(activeId)) {
        return activeId;
      }
    }

    const defaultItem = sounds.find((s) => s.isDefault);
    if (defaultItem) {
      return defaultItem.filePath;
    }

    return this.getDefaultSoundPath();
  }

  public playErrorSound(target: SoundTarget, reason?: string, force = false): boolean {
    const config = getConfig();
    if (!config.enabled && !force) {
      return false;
    }

    const now = Date.now();
    if (
      !force &&
      config.cooldownEnabled &&
      config.cooldownMs > 0 &&
      now - this.lastPlayTimestamp < config.cooldownMs
    ) {
      this.outputChannel.appendLine(`[Cooldown] Suppressed ${target} sound for reason: ${reason || 'unspecified'}`);
      return false;
    }

    const soundPath = this.getSelectedSoundPath(target);
    if (!fs.existsSync(soundPath)) {
      this.outputChannel.appendLine(`[Error] Sound file not found for ${target}: ${soundPath}`);
      return false;
    }

    this.lastPlayTimestamp = now;
    this.outputChannel.appendLine(
      `[Play ${target.toUpperCase()} Sound] Reason: ${reason || 'manual'}, File: ${path.basename(soundPath)}`
    );
    this.executePlayback(soundPath, config.volume, !force && config.cooldownEnabled);
    return true;
  }

  public playDirect(filePath: string, volume?: number): void {
    if (!fs.existsSync(filePath)) {
      vscode.window.showErrorMessage(`Sound file not found: ${filePath}`);
      return;
    }
    const config = getConfig();
    const vol = typeof volume === 'number' ? volume : config.volume;
    this.outputChannel.appendLine(`[Sound Preview] Playing: ${path.basename(filePath)}`);
    this.executePlayback(filePath, vol, false);
  }

  private executePlayback(filePath: string, volume: number, preventOverlap: boolean): void {
    const platform = os.platform();
    const volumeRatio = Math.max(0, Math.min(1, volume / 100));

    try {
      if (platform === 'win32') {
        this.playWindows(filePath, volumeRatio, preventOverlap);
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

  private ensureWindowsWorker(): WinAudioWorker | null {
    if (this.isDisposed) {
      return null;
    }
    if (this.winWorker && !this.winWorker.killed && this.winWorker.stdin.writable) {
      return this.winWorker;
    }

    // Keep one warm PowerShell session alive to avoid ~700ms cold-start delay per sound.
    const worker = cp.spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-NoLogo', '-Command', '-'],
      {
        windowsHide: true,
        stdio: ['pipe', 'ignore', 'pipe']
      }
    );

    worker.stderr.on('data', (chunk: Buffer) => {
      const msg = chunk.toString().trim();
      if (msg) {
        this.outputChannel.appendLine(`[Windows Audio Worker] ${msg}`);
      }
    });

    worker.on('exit', () => {
      if (this.winWorker === worker) {
        this.winWorker = null;
      }
    });

    worker.on('error', (err) => {
      this.outputChannel.appendLine(`[Windows Audio Error] ${err.message}`);
      if (this.winWorker === worker) {
        this.winWorker = null;
      }
    });

    const defaultMciPath = this.getDefaultSoundPath().replace(/'/g, "''");
    const initCmd =
      'Add-Type -MemberDefinition \'[DllImport("winmm.dll", CharSet=CharSet.Auto)] public static extern int mciSendString(string c, System.Text.StringBuilder r, int l, IntPtr h);\' -Name WinAudio -Namespace Native; ' +
      '$sp = New-Object System.Media.SoundPlayer; ' +
      '$lastWav = ""; ' +
      `$def = '${defaultMciPath}'; ` +
      'if (Test-Path -LiteralPath $def) { [Native.WinAudio]::mciSendString((\'open "\' + $def + \'" type mpegvideo alias errsnd\'), $null, 0, [IntPtr]::Zero) | Out-Null; $lastMci = $def } else { $lastMci = "" }\n';

    worker.stdin.write(initCmd);
    this.winWorker = worker;
    return worker;
  }

  private playWindows(filePath: string, volumeRatio: number, preventOverlap: boolean): void {
    const worker = this.ensureWindowsWorker();
    const psSingleQuoted = filePath.replace(/'/g, "''");

    if (worker && worker.stdin.writable) {
      if (filePath.toLowerCase().endsWith('.wav')) {
        const cmd =
          `$p = '${psSingleQuoted}'; ` +
          `if ($lastWav -ne $p) { $sp.SoundLocation = $p; $sp.Load(); $lastWav = $p }; ` +
          `$sp.Play()\n`;
        worker.stdin.write(cmd);
        return;
      }

      const mciVolume = Math.round(volumeRatio * 1000);
      const overlapGuard = preventOverlap
        ? `$modeBuf = New-Object System.Text.StringBuilder 32; [Native.WinAudio]::mciSendString('status errsnd mode', $modeBuf, 32, [IntPtr]::Zero) | Out-Null; if ($modeBuf.ToString() -ne 'playing') { `
        : 'if ($true) { ';

      const cmd =
        `$p = '${psSingleQuoted}'; ` +
        `if ($lastMci -ne $p) { ` +
        `[Native.WinAudio]::mciSendString('close errsnd', $null, 0, [IntPtr]::Zero) | Out-Null; ` +
        `[Native.WinAudio]::mciSendString(('open "' + $p + '" type mpegvideo alias errsnd'), $null, 0, [IntPtr]::Zero) | Out-Null; ` +
        `$lastMci = $p ` +
        `}; ` +
        overlapGuard +
        `[Native.WinAudio]::mciSendString('setaudio errsnd volume to ${mciVolume}', $null, 0, [IntPtr]::Zero) | Out-Null; ` +
        `[Native.WinAudio]::mciSendString('play errsnd from 0', $null, 0, [IntPtr]::Zero) | Out-Null ` +
        `}\n`;
      worker.stdin.write(cmd);
      return;
    }

    // Fallback if persistent worker could not be started.
    const fallbackCmd = `(New-Object System.Media.SoundPlayer '${psSingleQuoted}').PlaySync()`;
    cp.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', fallbackCmd], {
      windowsHide: true,
      stdio: 'ignore'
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
    this.isDisposed = true;
    if (this.winWorker) {
      try {
        this.winWorker.stdin.write(
          "[Native.WinAudio]::mciSendString('close errsnd', $null, 0, [IntPtr]::Zero) | Out-Null; exit\n"
        );
        this.winWorker.stdin.end();
        this.winWorker.kill();
      } catch {
        // Worker already exited.
      }
      this.winWorker = null;
    }
    this.outputChannel.dispose();
  }
}
