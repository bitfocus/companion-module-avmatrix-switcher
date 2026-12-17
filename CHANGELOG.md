# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Planned

- **NR1**: plan the move to `@companion-module/base` v2.x (Companion 4.3+ / 5.0+) to gain expression support and the latest module API.

## [1.1.2] - 2026-12-17

Documentation and presentation update only; no protocol, action, feedback, preset or configuration behaviour changes.

### Changed

- **Module description**: now reads "Control Avmatrix switchers from Companion" in the manifest template, built manifest and package description.
- **Help page**: rewritten as a user-facing product guide (features, model notes, getting started, configuration and troubleshooting) and no longer includes protocol, port, command or logging details.
- **Product naming**: internal product codes are no longer shown in public docs (README, CHANGELOG, HELP) or Companion UI text (action descriptions, protocol family display names); public model names such as SHARK S6 / SHARK S6 PLUS / S5 / H5 / H4K / H4K PLUS are used instead.

## [1.1.1] - 2026-12-16

Fixes the follow-up review of v1.1.0.

### Fixed

- **Manual scan / protocol family**: when a manual scan switches the protocol family, the connection is now torn down and recreated, so the new family's probe command, heartbeat priority/interval and report handling take effect (H4K / S6 no longer keep sending `0xEEEE` and the S6 follow-up poll starts). The rebuild only happens when the scanned device is the configured Target IP, so the profile cannot fall back to the default for another host.
- **Scan list merge**: a scan that finds a device now merges into the existing device list instead of replacing it; unseen entries keep their old `lastSeen` and stay labelled `[offline]` until Clear Offline Device History. The merged list is persisted, and the target refresh only considers devices seen by the current scan.

## [1.1.0] - 2026-12-02

Protocol work for SHARK S6 and SHARK H4K, plus the fixes raised in the v1.0.2 and v1.0.3 reviews. Minor bump, because the SHARK S6 gains its own protocol family and command set.

### Added

- **SHARK S6**: the S6 now uses its own protocol family instead of the S6 PLUS command set - dedicated PGM / PVW source commands (0x0012 / 0x0013), transitions (effect + wipe style / direction / softness + Dip colour), PIP1 / PIP2 and POP, Chroma, DSK, LOGO, the 0x00F0~0x00FA aggregated reports, and queries for the key snapshot / Stream / PIP state right after connecting.
- **Per-channel audio for SHARK S6**: MASTER / MIC1 / MIC2 / SDI1~4 / HDMI5~6 / EAR buttons (enable, volume, AFV, line mode, earphone source), All AFV and the public-channel delay; the UI works in -60~+12 dB and the module converts it to the 0~72 protocol value.
- **Stream 1 / 2 platform switches for SHARK S6** through the dedicated 0x0052 command (the generic STREAM panel key is not used on this model).
- **POP group** (status, source 1 / 2, shortcut); SHARK S6 exposes POP in place of LUMA.
- **Device list maintenance**: entries the last scan did not see are marked offline, and a "Clear Offline Device History" action drops them (the current target is always kept).
- **H4K state**: 0x0110 is parsed into PGM / PVW / wipe / speed / FTB / freeze / T-Bar, and the active key module (0x0130) drives the KEY / ON AIR highlight.

### Changed

- **H4K writes** send the full fixed field layout (Param_Vaild is a bitmask, Data keeps every field), fixing wipe-style changes that were read from the first field.
- **H4K queries** use the 0x01xx read codes with an empty payload and are parsed with the layout of the command that was sent, so replies are no longer shifted by SET-only fields.
- **H4K WIPE** style dropdown lists styles 0~27 and sends the id unchanged.
- **H4K PIP / LUMA / CHROMA** are mutually exclusive: pressing a layer's KEY / ON AIR key closes the other layers and the highlight follows the device read-back.
- **SHARK S6 DSK FillSource** keeps the SDI1 … HDMI6 / COLORBAR / BLACK order in the UI but sends the device enumeration (SDI1→2 … HDMI6→7, COLORBAR→1, BLACK→0).
- **SHARK S6 variables**: `tbar_value` is not defined, because the model has no T-Bar.

### Fixed

- **H4K heartbeat**: a scanned device carries a MAC, so the 0xEEEE heartbeat was used even though H4K never answers it - the device dropped offline after ~15 s and every key press was rejected. H4K now probes with 0x0001 (as the SHARK S6 does with 0x00FA); the SHARK S6 PLUS / S5 / H5 family keeps the original MAC → 0xEEEE priority.
- **Scan socket**: the discovery bind callback now guards `address()` / `setBroadcast()`, so a socket closed by a timeout or an abort can no longer throw synchronously and crash the module.
- **M1**: "Scan Network for Devices" now persists `config.devices` and refreshes the profile / MAC of the current target (the selected Device first, then the typed Target IP) instead of only logging the result.
- **L1**: the Last Action (Flash) example key now uses the real format (`set_source|source=pgm5`).
- **L2**: parsed `[Report]` traffic is logged at `debug`, and the per-packet / bind / broadcast scan lines were lowered as well; the tally, discovered devices and warnings are now the only scan output at `info`.
- **L4**: the Device Model field uses `isVisibleExpression` instead of the deprecated `isVisible` function, which API 2.0 ignores.
- **H1**: all source comments are English again, and the reference to a documentation file that is not shipped with the module was removed.
- **Scan log levels**: the per-packet line, the scan banner, the interface / NIC dump, the raw discovery list and the per-device "discovered" lines are `debug` again, and the supported-device list is no longer printed twice; `info` keeps the tally, the warnings and one list of found devices.
- **POP buttons**: removed the temporary raw-hex diagnostic that logged every POP command at `info`.
- **SHARK S6 polling**: the PIP / Chroma / DSK / Audio / Stream follow-up queries no longer run on every 2 s 0x00FA reply; they run on a 10 s timer and when the 0x00FA snapshot changes, so an idle connection stays at the 0x00FA heartbeat only.
- **Help page**: added the SHARK S6 differences (no MUTE / T-Bar, Stream 1-2 only, PIP PVW / PGM, POP instead of LUMA, audio in dB) and the device list notes (`[offline]` labels and Clear Offline Device History).

### Notes

- SHARK S6 PLUS / S5 / H5 keep their protocol tables, key map, presets and behaviour unchanged; every new code path is gated by the active protocol family.

### Review follow-up

v1.0.2 review:

| ID     | Issue                                                                       | Key change                                                     |
| ------ | --------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Probe  | H4K sent the 0xEEEE heartbeat once a MAC was known, so it dropped offline   | `probeOverridesHeartbeat` on `avm-h4k` (probe 0x0001)          |
| Socket | discovery `bind` callback could throw on a socket closed by timeout / abort | guarded `address()` / `setBroadcast()`                         |
| DSK    | SHARK S6 DSK FillSource sent the wrong source ids                           | UI order kept, device enumeration sent (COLORBAR→1, BLACK→0)   |
| H1     | Chinese comments and a reference to a doc that is not shipped               | English-only comments, dead reference removed                  |
| L1     | wrong example key in the Last Action (Flash) feedback                       | `set_source\|source=pgm5`                                      |
| L2     | parsed `[Report]` traffic logged at `info`                                  | lowered to `debug` (scan per-packet lines too)                 |
| L4     | deprecated `isVisible` function on the Device Model field                   | `isVisibleExpression: '!!$(options:manualModel)'`              |
| M1     | manual "Scan Network for Devices" only logged its result                    | persists `config.devices` + refreshes the target profile / MAC |

v1.0.3 review:

| ID   | Issue                                                       | Key change                                                        |
| ---- | ----------------------------------------------------------- | ----------------------------------------------------------------- |
| Ver. | new model support needs a minor bump; tag lived on the fork | v1.1.0, tag from the Bitfocus repository                          |
| Scan | per-packet / NIC / raw list lines back at `info`            | back to `debug`, one info-level device list                       |
| POP  | raw-hex diagnostic logged on every POP press                | removed                                                           |
| S6   | six extra queries on every 2 s 0x00FA reply                 | 10 s timer + on snapshot change, idle keeps 0x00FA only           |
| HELP | no SHARK S6 section, no device-list notes                   | S6 differences + `[offline]` / Clear Offline Device History notes |

## [1.0.2] - 2026-11-09

Fixes for the issues raised in the v1.0.1 review.

### Fixed

- **H2**: wrap the 16-bit packet index (and the 32-bit session id) so commands keep working after 65,535 packets.
- **Manual IP**: added a "Manual Device Model" switch (off by default, so the scan is always used). When enabled, the selected model always wins over the scan result; this fixes a typed Target IP that cannot be discovered falling back to the S6 PLUS protocol, which made every action fail silently on a SHARK H4K. A warning is logged when the switch is on without a model.
- **M1**: restart the heartbeat when the device comes back, so a later dropout is still detected.
- **L1**: keep the active scanner on the instance and abort a running scan (timers and sockets) from `destroy()` / `disconnect()`.
- **Scan timeout**: the 10 s safety timeout now aborts through `abortScan()` (sets the abort flag, clears round timers and closes sockets), and `sendScan()` catches synchronous `dgram` errors, so a late round can no longer send on a closed socket and crash the module.
- **L2**: register the short follow-up timers started by button presses and clear them in `destroy()`; stop the query loops once the instance is gone.
- **L3**: build the PIP1/2/3 Adjust and LUMA Adjust presets from the active protocol (H4K defaults to IN1 as the PIP source and Clip 0).
- **L4**: include the IP address in the Device dropdown labels so two units of the same model can be told apart.
- **L5**: list every supported model (S6, S6 PLUS, S5, H5, H4K, H4K PLUS) in HELP.md and the manifest keywords.
- **L6**: log `[Report 0x0110]`, `[Switch]`, `[Set]`, `[Report]`, `[Reply]` and `[Query Reply]` at debug level; H4K reports are no longer handled twice.
- **L7**: pass the action-flash key explicitly instead of keeping it in shared state, so concurrent actions flash the correct button.
- **Build errors**: `sendToDevice()` now catches `buildCommand()` failures and returns false instead of rejecting the action callback (same crash class as the v1.0.0 H1 fix).
- **N2**: the Last Action (Flash) key option now resolves variables.
- **N4**: removed unused code (`sendCommandWithCallback`, `send`, `hexOf`, the unused key-value tables, unused DeviceCommands entries and the unused preset `flashKey` field) and the remaining non-null assertion.

### Changed

- **M2**: action options now store device-independent key ids (`pgm1`, `cut`, `stream2`, `pip_on_air`, ...), mapped to the active protocol key map when sent. Presets use the same ids, so buttons keep pressing the same logical key after a profile change.
- **N1**: renamed the action id `audio_mic_pregate` to `audio_mic_pregain`, renamed "Transition MIX / DIP" to "Transition MIX / DIP / FREEZE", and made the LOGO Select labels 1-based.
- **N3**: PGM/PVW and WIPE feedback dropdowns are built from the protocol capabilities (input and wipe counts); action descriptions no longer show protocol hex codes or fixed ranges.
- **H1**: all code comments, action and feedback text, log messages, the CHANGELOG and HELP.md are now in English.

### Notes

- Outside the H4K family, behaviour is kept equivalent for SHARK S6 PLUS / S5 / H5 and SHARK S6.
- v1.0.0 N2 (zero-width characters ordering the preset categories) is intentionally kept.

## [1.0.1] - 2026-11-02

Fixes for the issues raised in the `companion-module-avmatrix-switcher v1.0.0` review (`review-avmatrix-switcher-v1.0.0-20261030-090507`).

### Security

- **C1**: added the template's supply-chain hardening to `.yarnrc.yml`: `enableScripts: false`, `npmMinimalAgeGate: 3d` and `npmPreapprovedPackages: ["@companion-module/*"]`, preventing install scripts and blocking versions published less than 3 days ago.

### Fixed

- **H1**: `sendCommand()` / `sendCommandWithCallback()` now `await this.udp.send(...)`; a failed send (link down / unreachable route) no longer becomes an unhandled rejection that crashes Node 22, but is caught and returns `false`.
- **H2**: with a manually typed Target IP (other subnet, not discovered), the heartbeat no longer skips sending; it keeps probing with the family `probeCommand` or the `0xFFFF` discovery packet and switches to Connection Failure after consecutive misses.
- **H3**: the start-up scan only auto-selects a device on first setup (Device and Target IP both empty); otherwise it only refreshes the device list and keeps the selected device / manually typed Target IP.
- **M1**: the UDP sockets created per network interface during a scan are tracked in `scanSockets` and closed on `disconnect()` and on timeout, fixing the post-destroy send/listen and the failed-scan leak.
- **M2**: added `connectedHost`; `configUpdated()` now compares against the actually connected host, fixing "changing Target IP back to the Device value still sends to the old address".
- **M3**: a failed heartbeat send also counts as a miss, so the status turns to Connection Failure when the Companion host loses the network instead of staying green.
- **M4**: an empty scan result no longer clears `discoveredDevices`, keeping the previous device list and MAC/model info.
- **M5**: with no device and no Target IP, the status becomes `BadConfig` (asking for a Target IP) instead of staying in Connecting forever.
- **M6**: presets stay registered after `init()` / `applyDeviceProfile()` and are no longer cleared with `setPresetDefinitions({})` on connection changes.
- **L1**: `destroy()` clears the 400 ms action-flash timer `flashTimer`.
- **L2**: reset the `blinkOn` phase on disconnect/reconnect and call `updateBlink()` when back online, fixing FTB/MUTE/Freeze no longer blinking after a reconnect.
- **L3**: call `updateBlink()` after locally toggling FTB/MUTE/Freeze, fixing "steady light, no blink".
- **L4**: AUTO is treated as a momentary action: it lights briefly and is released automatically, fixing the always-on and inverted state.
- **L5**: `moveTBar()` refuses to run while disconnected; a failed send rolls back the local base and does not update the display variables; `tbar_value` is written only after a successful send.
- **L6**: corrected the example key of the "Last Action (Flash)" feedback to the real format (`set_source|source=5`, and `key:NN` for reports).
- **L7**: PIP/LUMA/CHROMA/DSK/LOGO status feedbacks use readable names and have a `description`; `connection_status` is renamed to "Device Disconnected" and documents its meaning.
- **L8**: removed the ineffective `$(self:tbar_value)` static text from the T-Bar Move action and replaced it with an explanation.
- **L9**: translated the config tooltips (Device / Target IP) to English.
- **L10**: removed the unpublished `legacyIds: ["szavm"]` from `companion/manifest.json`.
- **L11**: lowered traffic logs such as `[Recv]`, `[Send]`, `[Heartbeat]` and `[Report]` to `debug`; `warn` is no longer downgraded to `info`, greatly reducing run-time log noise.

### Changed

- **N1**: tightened types: `handleDeviceReport(packet: ParsedPacket)`, `getDeviceState(): DeviceState` (new `DeviceState` interface), improving type safety of the report path.

### Notes

- **N2** (zero-width characters ordering preset categories): **intentionally kept**. Removing it would make the preset group order depend on Companion's rendering and risk a regression, so it is left unchanged.
- No network or lifecycle change touched the protocol command tables, key maps or state layouts of SHARK S6 PLUS / S5 / H5 or SHARK S6; the old families behave exactly as before.

### Review follow-up

| ID  | Fix                                                                            | Key change                                                          |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| C1  | `.yarnrc.yml` supply-chain hardening                                           | `enableScripts` / `npmMinimalAgeGate` / `npmPreapprovedPackages`    |
| H1  | a failed send no longer crashes the process                                    | `await udp.send()` inside `try/catch`                               |
| H2  | a manual IP can connect                                                        | probe is still sent (and counted as a miss) without a target device |
| H3  | the start-up scan no longer takes over the connection / overwrites a manual IP | only first setup auto-selects a device                              |
| M1  | scan socket leak                                                               | `scanSockets` closed together                                       |
| M2  | Target IP change still sent to the old address                                 | reconnect decided by `connectedHost`                                |
| M3  | status stayed green without a network                                          | a failed send also counts as a miss                                 |
| M4  | an empty scan cleared the device list                                          | only overwrite when non-empty                                       |
| M5  | no device and no IP stayed in Connecting                                       | `BadConfig` status is reported                                      |
| M6  | presets vanished with the online state                                         | no more `setPresetDefinitions({})`                                  |
| L1  | flash timer was not released                                                   | `destroy()` clears `flashTimer`                                     |
| L2  | blinking stopped after a reconnect                                             | reset `blinkOn` + `updateBlink()`                                   |
| L3  | local press stayed solid                                                       | `updateBlink()` after the flip                                      |
| L4  | AUTO stayed on / state inverted                                                | momentary highlight, released automatically                         |
| L5  | T-Bar variable changed before sending                                          | variable written only on success, rolled back on failure            |
| L6  | wrong example key in the flash feedback                                        | real key format                                                     |
| L7  | feedbacks shown by internal id                                                 | readable names + `description`                                      |
| L8  | literal `$(self:tbar_value)` shown                                             | replaced with an explanation                                        |
| L9  | config tooltips were in Chinese                                                | translated to English                                               |
| L10 | legacyId declared on first release                                             | `szavm` removed                                                     |
| L11 | packet/heartbeat info noise and duplicate handling                             | lowered to `debug`, `warn` passes through                           |
| N1  | loose typing                                                                   | `ParsedPacket` / `DeviceState`                                      |
| N2  | zero-width ordering                                                            | intentionally kept (avoids category reordering)                     |
| NR1 | base v2.x migration                                                            | planned for a later release                                         |

## [1.0.0] - 2026-10-30

### Added

- First release.
- Control Avmatrix switchers over UDP (port 7000).
- Support for SHARK S6 and SHARK S6 PLUS, plus other models using the same UDP protocol.
- Automatic device discovery via UDP broadcast, with a manually typed Target IP for other subnets.
- Actions, feedbacks and presets for PGM / PVW sources, CUT / AUTO / FTB / MUTE, PIP / LUMA / CHROMA / DSK / LOGO, transitions (WIPE) and T-Bar.
- State follows the device reports, so button feedback also updates when the hardware panel is used.

### Notes

- This release was reviewed by Bitfocus with the verdict "Changes Required"; the fixes are in [1.0.1].
