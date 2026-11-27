# Error Sound

![version](https://img.shields.io/badge/version-0.1.0-blue) ![license](https://img.shields.io/badge/license-MIT-green) ![VS Code](https://img.shields.io/badge/VS%20Code-1.93.0%2B-blue)

Plays a funny sound every time you hit an error in your code, terminal, or debugger.

## Features

- Plays a sound when a terminal command returns a non-zero exit code or prints matching error keywords.
- Catches unhandled debugger exceptions and non-zero debug exit codes.
- Tracks editor diagnostics and triggers audio only when new errors appear on a file, avoiding repeated alerts on every keystroke.
- Applies a configurable cooldown delay so rapid errors do not stack overlapping audio.
- Provides a Quick Pick sound selector and status bar shortcut (`Sound`) to preview, add, or mute custom `.wav` and `.mp3` files.

## How To Use?

Easy, just type whatever you like until you get an error and you will hear the sound of a blessing. You can customize it with your own audio anytime:

## Adding Your Own Sound File
1. Click **`Sound`** in the bottom-right Status Bar (or press `Ctrl + Shift + P` and choose `Error Sound: Open Sounds (Search & Play)`).
2. Click the **`+`** button at the top of the search bar (or run `Error Sound: Pick Custom Sound`) to add any `.wav` or `.mp3` file from your computer.
3. Select any sound from the list to test it and set it as your active error sound.
4. Need quiet time? Run `Error Sound: Toggle On/Off` to mute or unmute sounds anytime.

## Commands

Open the Command Palette (`Ctrl + Shift + P`) and run:

- `Error Sound: Open Sounds (Search & Play)`: Search, preview, add, and select the active error sound.
- `Error Sound: Toggle On/Off`: Enable or mute all error sounds.
- `Error Sound: Test Sound`: Play the currently selected error sound.
- `Error Sound: Pick Custom Sound`: Add custom `.wav` or `.mp3` files from disk.
- `Error Sound: Open Settings`: Open Error Sound configuration in VS Code Settings.

## Extension Settings

This extension contributes the following settings:

- `errorSound.enabled`: Enable or disable Error Sound effects (default: `true`)
- `errorSound.selectedSound`: Active sound played on error, set to `"default"` or a file path (default: `"default"`)
- `errorSound.volume`: Sound playback volume from 0 to 100 (default: `80`)
- `errorSound.cooldownMs`: Cooldown between sounds in milliseconds to prevent spam (default: `500`)
- `errorSound.customSounds`: Array of absolute file paths to custom `.wav` or `.mp3` files (default: `[]`)
- `errorSound.triggers.terminal`: Play sound on terminal command error (default: `true`)
- `errorSound.triggers.debug`: Play sound on debugger exception or non-zero exit (default: `true`)
- `errorSound.triggers.diagnostics`: Play sound when editor errors appear or remain on edit (default: `true`)
- `errorSound.triggers.successOnRecovery`: Play a recovery chime when a terminal command succeeds after a failure (default: `false`)
- `errorSound.terminalKeywords`: Terminal output keywords that trigger an error sound (default: `["error", "Traceback", "Exception", "FAILED", "panic", "FATAL", "SyntaxError"]`)

### Example (`settings.json`)

```json
{
  "errorSound.enabled": true,
  "errorSound.volume": 80,
  "errorSound.cooldownMs": 500,
  "errorSound.selectedSound": "C:\\Sounds\\vine-boom.mp3",
  "errorSound.customSounds": [
    "C:\\Sounds\\vine-boom.mp3",
    "C:\\Sounds\\bruh.wav"
  ],
  "errorSound.triggers.terminal": true,
  "errorSound.triggers.debug": true,
  "errorSound.triggers.diagnostics": true,
  "errorSound.triggers.successOnRecovery": false
}
```

## Contributing
Pull requests welcome!, Add your idea, improve detection logic, add add your new features.

Repository: 
https://github.com/Ryuz-V/Error-Sound

## License
MIT