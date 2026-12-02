# Changelog

## [0.1.0] - Initial Release

- Plays separate error sounds for Code/Editor (`errorSound.codeSound`, `errorSound.customCodeSounds`), Terminal (`errorSound.terminalSound`, `errorSound.customTerminalSounds`), and Debugger (`errorSound.debugSound`, `errorSound.customDebugSounds`).
- Draws a bordered highlight box around active error code ranges in the editor (`errorSound.highlightErrors`).
- Adds dedicated commands to pick custom `.wav` and `.mp3` sounds for Code, Terminal, and Debugger independently.
- Adds a `Sound` status bar shortcut for quick mute/unmute control.
- Supports configurable volume, an on/off anti-spam cooldown toggle (`errorSound.cooldownEnabled` + `errorSound.cooldownMs`) with a Command Palette command (`Error Sound: Toggle Cooldown On/Off`), and per-trigger toggles.
