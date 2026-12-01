import * as vscode from 'vscode';

export type SoundTarget = 'code' | 'terminal' | 'debug';

export const TARGET_SETTING_KEYS: Record<
  SoundTarget,
  {
    active: 'codeSound' | 'terminalSound' | 'debugSound';
    list: 'customCodeSounds' | 'customTerminalSounds' | 'customDebugSounds';
    label: string;
  }
> = {
  code: { active: 'codeSound', list: 'customCodeSounds', label: 'Code' },
  terminal: { active: 'terminalSound', list: 'customTerminalSounds', label: 'Terminal' },
  debug: { active: 'debugSound', list: 'customDebugSounds', label: 'Debugger' }
};

export interface ErrorSoundConfig {
  enabled: boolean;
  highlightErrors: boolean;
  volume: number;
  cooldownEnabled: boolean;
  cooldownMs: number;
  codeSound: string;
  terminalSound: string;
  debugSound: string;
  customCodeSounds: string[];
  customTerminalSounds: string[];
  customDebugSounds: string[];
  legacySelectedSound: string;
  legacyCustomSounds: string[];
  triggers: {
    terminal: boolean;
    debug: boolean;
    diagnostics: boolean;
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
    codeSound: cfg.get<string>('codeSound', 'default'),
    terminalSound: cfg.get<string>('terminalSound', 'default'),
    debugSound: cfg.get<string>('debugSound', 'default'),
    customCodeSounds: cfg.get<string[]>('customCodeSounds', []),
    customTerminalSounds: cfg.get<string[]>('customTerminalSounds', []),
    customDebugSounds: cfg.get<string[]>('customDebugSounds', []),
    legacySelectedSound: cfg.get<string>('selectedSound', 'default'),
    legacyCustomSounds: cfg.get<string[]>('customSounds', []),
    triggers: {
      terminal: cfg.get<boolean>('triggers.terminal', true),
      debug: cfg.get<boolean>('triggers.debug', true),
      diagnostics: cfg.get<boolean>('triggers.diagnostics', true)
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
