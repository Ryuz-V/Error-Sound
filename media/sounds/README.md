# Default Sound Assets

Folder ini diperuntukkan bagi berkas audio bawaan ekstensi (.wav atau .mp3).

## Rekomendasi Sumber Audio CC0 / Bebas Lisensi
1. **Kenney Audio Assets** (CC0 Public Domain) - Efek suara game dan antarmuka.
2. **Freesound.org** - Filter pencarian dengan lisensi "Creative Commons 0".
3. **OpenGameArt.org** - Kategori efek suara dengan lisensi CC0.

## Catatan Kompatibilitas Format Audio Tiap OS
- **Windows**: Menggunakan PowerShell `System.Media.SoundPlayer` (mendukung native .wav) atau `System.Windows.Media.MediaPlayer` (.mp3 dan .wav). Format `.wav` (PCM 16-bit 44.1kHz) memiliki latensi paling rendah dan kompatibilitas tertinggi tanpa ketergantungan driver pihak ketiga.
- **macOS**: Menggunakan utilitas bawaan `afplay` yang mendukung `.wav` dan `.mp3` secara native.
- **Linux**: Menggunakan `paplay` (PulseAudio), `aplay` (ALSA, khusus .wav), atau `ffplay` jika terpasang.
