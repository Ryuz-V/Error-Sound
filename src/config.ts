import * as vscode from 'vscode';

export type PlayMode = 'random' | 'sequential' | 'fixed';

export interface ErrorSoundConfig {
  enabled: boolean;
  highlightErrors: boolean;
  volume: number;
  cooldownEnabled: boolean;
  cooldownMs: number;
  selectedSound: string;
  playMode: PlayMode;
  customSounds: string[];
  triggers: {
    terminal: boolean;
    debug: boolean;
    diagnostics: boolean;
    successOnRecovery: boolean;
  };
  terminalKeywords: string[];
}

export function getConfig(): ErrorSoundConfig {
  const cfg = vscode.workspace.getConfiguration('errorSound');
  return {
    enabled: cfg.get<boolean>('enabled', true),
    highlightErrors: cfg.get<boolean>('highlightErrors', true),
    volume: Math.min(100, Math.max(0, cfg.get<number>('volume', 80))),
    cooldownEnabled: cfg.get<boolean>('cooldownEnabled', true),
    cooldownMs: Math.max(0, cfg.get<number>('cooldownMs', 2500)),
    selectedSound: cfg.get<string>('selectedSound', 'default'),
    playMode: cfg.get<PlayMode>('playMode', 'fixed'),
    customSounds: cfg.get<string[]>('customSounds', []),
    triggers: {
      terminal: cfg.get<boolean>('triggers.terminal', true),
      debug: cfg.get<boolean>('triggers.debug', true),
      diagnostics: cfg.get<boolean>('triggers.diagnostics', true),
      successOnRecovery: cfg.get<boolean>('triggers.successOnRecovery', false)
    },
    terminalKeywords: cfg.get<string[]>('terminalKeywords', [
      'error',
      'Traceback',
      'Exception',
      'FAILED',
      'panic',
      'FATAL',
      'SyntaxError'
    ])
  };
}
