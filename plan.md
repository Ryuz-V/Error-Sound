Saya ingin membuat VS Code Extension bernama "Error Soundboard" (nama bisa kamu sarankan yang lebih menarik dan belum dipakai di Marketplace). Extension ini memutar efek suara (seperti soundboard/meme sound) setiap kali terjadi error saat saya coding, debug, atau menjalankan perintah di terminal.

## Spesifikasi
- Bahasa: TypeScript, target VS Code engine ^1.93.0 (agar Terminal Shell Integration API stabil)
- Bundler: esbuild (supaya .vsix kecil dan cepat)
- Interaksi: Command Palette + Status Bar (toggle on/off & ikon mute) + Settings. Sidebar Webview untuk soundboard manual bersifat opsional (jelaskan dulu trade-off-nya).

## Trigger error yang harus didukung (masing-masing bisa di-on/off lewat settings)
1. Terminal: gunakan `window.onDidEndTerminalShellExecution`, bunyi jika `exitCode !== 0`. Opsional: scan output via `execution.read()` untuk keyword seperti "error", "Traceback", "Exception", "FAILED" (keyword bisa diatur user).
2. Debug: gunakan `debug.registerDebugAdapterTrackerFactory('*', ...)` untuk menangkap event `stopped` dengan reason `exception`, event `output` dengan category `stderr`, dan event `exited` dengan exitCode bukan 0.
3. Editor: gunakan `languages.onDidChangeDiagnostics`, bunyi hanya ketika jumlah error (DiagnosticSeverity.Error) baru bertambah, bukan setiap perubahan.
4. (Opsional) Bunyi sukses saat exit code 0 setelah sebelumnya gagal.

## Pemutaran suara
- Extension host (Node) tidak punya audio API, jadi jelaskan opsi yang dipilih dan alasannya, misalnya:
  a) Spawn pemutar bawaan OS: `afplay` (macOS), PowerShell `System.Media.SoundPlayer` atau `Media.MediaPlayer` (Windows), `paplay`/`aplay`/`ffplay` (Linux)
  b) Webview tersembunyi dengan `<audio>` (jika dipakai, gunakan `asWebviewUri` dan `localResourceRoots` yang benar)
- Format yang didukung: .wav dan .mp3 (jelaskan batasan tiap OS)
- Sertakan 3-5 sound default yang royalty-free/CC0 (jelaskan dari mana dan cara mengganti lisensinya) di folder `media/sounds/`
- Tangani error saat player tidak ditemukan (tampilkan pesan yang jelas, jangan crash)

## Settings (contributes.configuration)
- `errorSoundboard.enabled`, `volume` (0-100), `cooldownMs` (cegah spam suara, default 3000)
- `playMode`: "random" | "sequential" | "fixed"
- `customSounds`: array path file suara milik user
- `triggers.terminal`, `triggers.debug`, `triggers.diagnostics`, `terminalKeywords`

## Commands
- `Error Soundboard: Toggle On/Off`
- `Error Soundboard: Test Sound`
- `Error Soundboard: Pick Custom Sound` (file picker)
- `Error Soundboard: Open Settings`

## Yang saya minta dari kamu (bertahap, kode lengkap siap jalan)
1. Struktur folder lengkap + `package.json` valid untuk `vsce publish` (name, displayName, description, version, publisher, engines.vscode, categories, activationEvents, main, contributes, icon, repository, license, keywords, galleryBanner). Gunakan `onStartupFinished` sebagai activation event, dan jelaskan `extensionKind` agar suara diputar di mesin lokal saat dipakai lewat Remote SSH/WSL/Dev Container.
2. `tsconfig.json`, `esbuild.js`, `.vscodeignore`, `.gitignore`, `README.md` (dengan GIF/demo placeholder, daftar fitur, settings, dan catatan lisensi sound), `CHANGELOG.md`, `LICENSE`.
3. `src/extension.ts` dan modul terpisah (`player.ts`, `triggers/terminal.ts`, `triggers/debug.ts`, `triggers/diagnostics.ts`, `statusBar.ts`, `config.ts`).
4. Perintah terminal lengkap: install dependency, build, test lokal via Extension Development Host (F5, termasuk `launch.json` dan `tasks.json`), `vsce package`, cara membuat publisher dan Personal Access Token (Azure DevOps), `vsce login`, dan `vsce publish`.
5. Checklist sebelum publish (ukuran paket, ikon 128x128 PNG, lisensi audio, uji di Windows/macOS/Linux) dan keterbatasan yang perlu saya tahu (misalnya shell integration tidak aktif di semua shell).

Mulai dari langkah 1 dan 2 dulu, lalu lanjut ke kode inti setelah saya konfirmasi.