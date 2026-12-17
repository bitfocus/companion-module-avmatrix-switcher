## Avmatrix Switcher

Control your Avmatrix switcher directly from Bitfocus Companion. Trigger sources, transitions, layers and audio from physical buttons, a Stream Deck or any Companion surface, and keep every button in sync with the switcher.

### Supported models

- SHARK S6
- SHARK S6 PLUS
- SHARK S5
- SHARK H5
- SHARK H4K
- SHARK H4K PLUS

### Features

- **Sources**: switch PGM and PVW sources, patterns and color bars
- **Transitions**: CUT, AUTO, wipes, MIX / DIP and T-Bar control
- **Layers**: PIP, LUMA, CHROMA, DSK and LOGO
- **Audio**: channel enable, volume, AFV and delay (model dependent)
- **Streaming**: toggle Stream outputs (model dependent)
- **System**: FTB, freeze and mute
- **Live feedback**: button highlights follow changes made on the switcher front panel as well as in Companion
- **Ready to use**: bundled presets for common buttons, or build your own with actions and feedbacks

### Model notes

The SHARK H4K and SHARK H4K PLUS offer a compact feature set:

- 4 inputs and a single PIP layer
- 3 wipe patterns
- No streaming (Stream 1-3)
- No XLR / Line In audio, All AFV or global audio reset

The SHARK S6 has a different feature layout:

- No MUTE key and no T-Bar
- Stream 1 and Stream 2
- PIP status buttons show PVW / PGM instead of KEY / ON AIR
- POP is available instead of LUMA
- Audio volume is adjusted in dB (-60 to +12 dB) instead of 0-100

### Getting started

1. Add an **Avmatrix Switcher** connection in Companion.
2. Choose your switcher from the **Device** list. If it is not listed, enter its IP address in **Target IP**, turn on **Manual Device Model** and select your model.
3. Save the connection. The status turns green once Companion is connected to the switcher.
4. Drag presets onto your buttons, or create your own actions and feedbacks.

### Configuration

- **Device**: switchers found automatically on your local network. If nothing is found, the list shows `No supported device found`.
- **Target IP**: the switcher's IP address. Filled in automatically from the selected Device, or entered by hand when the switcher is on another network.
- **Manual Device Model**: off by default, so the detected model is used. Turn it on to always use the model you select below - useful when you enter the IP address manually and the switcher cannot be detected.
- **Device list**: switchers that were not seen in the latest scan are marked `[offline]`. Use the **Clear Offline Device History** action to tidy the list; online switchers and the current target are kept.

The Companion host and the switcher should be on the same network, and any firewall should allow the two to communicate.

### Troubleshooting

- **Status stays disconnected**: check the IP address, make sure the switcher is powered on and reachable from the Companion host, and close any other app that may be controlling the switcher.
- **Switcher not found**: enter the IP address manually, turn on **Manual Device Model** and pick the matching model.
- **A button does not update**: some firmware only reports a change after it happens. Press the matching key on the switcher once to refresh the state.

For help and feature requests, please use the GitHub issue tracker of this repository.
