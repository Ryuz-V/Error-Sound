# Changelog

## [0.1.0] - Initial Release

- Plays separate error sounds for Code/Editor (`errorSound.codeSound`, `errorSound.customCodeSounds`), Terminal (`errorSound.terminalSound`, `errorSound.customTerminalSounds`), and Debugger (`errorSound.debugSound`, `errorSound.customDebugSounds`).
- Draws a bordered highlight box around active error code ranges in the editor (`errorSound.highlightErrors`).
- Adds a Quick Pick sound selector (`Error Sound: Open Sounds`) with separate Code, Terminal, and Debugger sections to search, preview, add, and remove custom `.wav` and `.mp3` files.
- Adds dedicated commands to pick and test Code, Terminal, and Debugger sounds independently.
- Adds a `Sound` status bar shortcut for quick access and mute control.
- Supports configurable volume, an on/off anti-spam cooldown toggle (`errorSound.cooldownEnabled` + `errorSound.cooldownMs`), and per-trigger toggles.
