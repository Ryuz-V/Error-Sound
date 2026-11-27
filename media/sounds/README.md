# Default Sound Assets

This folder stores the bundled audio files shipped with Error Sound (`perfect-fart.mp3` and `recovery-chime.wav`).

## Free CC0 Sound Sources

1. Kenney Audio Assets (CC0 Public Domain) for short UI and game sound effects.
2. Freesound.org filtered by the Creative Commons 0 license.
3. OpenGameArt.org sound effects released under CC0.

## OS Audio Player Notes

- Windows: Uses a persistent PowerShell audio worker with `winmm.dll` (`mciSendString`) for `.mp3` files and `System.Media.SoundPlayer` for `.wav` files.
- macOS: Uses the built-in `afplay` utility, supporting both `.wav` and `.mp3`.
- Linux: Uses `paplay` (PulseAudio) with a fallback to `aplay` (ALSA, `.wav` only).
