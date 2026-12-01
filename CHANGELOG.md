# Changelog

## [0.1.0] - Initial Release

- Plays an audio alert on terminal command failures, debugger exceptions, and editor diagnostic errors.
- Draws a bordered highlight box around active error code ranges in the editor (`errorSound.highlightErrors`).
- Adds a Quick Pick sound selector (`Error Sound: Open Sounds`) to search, preview, add, and remove custom `.wav` and `.mp3` files.
- Adds a `Sound` status bar shortcut for quick access and mute control.
- Supports configurable volume, an on/off anti-spam cooldown toggle (`errorSound.cooldownEnabled` + `errorSound.cooldownMs`), and per-trigger toggles.
