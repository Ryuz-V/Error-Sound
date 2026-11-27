# Default Sound Assets

This folder stores the bundled `.wav` audio files shipped with Error Sound.

## Free CC0 Sound Sources

1. Kenney Audio Assets (CC0 Public Domain) for short UI and game sound effects.
2. Freesound.org filtered by the Creative Commons 0 license.
3. OpenGameArt.org sound effects released under CC0.

## OS Audio Player Notes

- Windows: Uses PowerShell `System.Media.SoundPlayer` for `.wav` files and `System.Windows.Media.MediaPlayer` for `.mp3` files. PCM 16-bit 44.1kHz `.wav` files give the lowest latency.
- macOS: Uses the built-in `afplay` utility, supporting both `.wav` and `.mp3`.
- Linux: Uses `paplay` (PulseAudio) with a fallback to `aplay` (ALSA, `.wav` only).
