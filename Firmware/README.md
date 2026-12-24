# Rev B firmware

The [Rev B board](../PCB/README.md) runs CircuitPython on a Seeed XIAO RP2040. It uses a 128 × 32 SSD1306, an MCP23017, two quadrature encoders, two analogue faders and a single chain of twelve reverse-mounted LEDs. The [one-key bench version](bench/README.md) uses different wiring. Keep it off Rev B.

Look for REV B on the board. The six session keys occupy the two left columns of the first three rows. VOICE, FOCUS and PROFILE run across the bottom. The switch numbers are unchanged from Rev A, but the [LED order](../PCB/README.md#key-and-led-order) is different.

The released display driver targets the 0.91″ Waveshare 14657. The [larger display proposal](../docs/assembly.md#larger-display) calls for an SSD1309 and a 128 × 64 layout.

## Install

1. Download the [production folder](../production). With USB connected, hold BOOT on the XIAO, tap RESET and release BOOT. Copy [firmware.uf2](../production/firmware.uf2) to **RPI-RP2**. This installs the [board runtime](https://circuitpython.org/board/seeeduino_xiao_rp2040/).
2. After the drive reappears as **CIRCUITPY**, copy **everything inside** [production/CIRCUITPY](../production/CIRCUITPY/) to the drive root. The drive should contain `boot.py`, `code.py`, `deck.py`, the font, its licence and `lib/`. Eject it and reconnect USB so boot.py can configure the serial port.
3. On the Mac, find the board with `ls /dev/cu.usbmodem*`. Stop any previous server on port 4173. Replace the sample path below with the board's device.

```sh
cd Companion
npm ci
DECK_PORT=/dev/cu.usbmodem101 npm start
```

Open [the live deck](http://127.0.0.1:4173) and [start a session](../Companion/README.md). Allow automation of Terminal if macOS asks. The board requests live status over the data port once per second. It also receives changes as they happen.

## Controls

| Key or dial | Action |
| --- | --- |
| A1–A6 | Bring the matching live Terminal tab forward. Empty and stale slots do nothing. |
| NEW | Send Command-N to the front application. In Terminal this opens a new window. Start the launcher there. |
| VOICE | Hold F18 while pressed. Assign F18 in the dictation tool you use. |
| STOP | Hold for 0.8 seconds to send Control-C **to the foreground app**. Release early to cancel. |
| FOCUS | Cycle through waiting sessions in the current provider filter. |
| REVIEW | Toggle the OLED between the current preview and session counts. |
| PROFILE | Cycle All, Claude Code and Codex for the attention queue. |
| Upper dial | Turn to preview a session and click to focus it. |
| Lower dial | Turn to scroll. Click to switch between wheel and Page Up/Down. |
| VOL and BRT | Relative USB volume and display brightness steps. Host support varies. |

The keyboard, scroll wheel and media controls work without a running companion. They go to the host directly. **Select the intended terminal before using STOP.** The upper dial previews without changing focus. Nothing on the deck answers a permission prompt.

Both faders must be wired before use. They take the first reading as their starting position, then send relative changes with filtering and hysteresis. An unconnected ADC can float. A long sweep spans 16 steps. Keep the OLED socket toward the faders and match the [cable wiring](../docs/assembly.md#panel-hardware) by signal name.

## Board checks

- Hold REVIEW (SW11) while resetting the XIAO for a six-second strip test. One dim green pixel travels from D1 to D12 in [wiring order](../PCB/README.md#key-and-led-order), then the strip goes dark and normal operation starts. This works without the companion.
- The expander is at `0x20`. Both banks use bits 0–6 with internal pull-ups. GPIOB reads SW1–6 and the upper click. GPIOA reads SW7–12 and the lower click. The debounce period is 20 ms. **Check U2** indicates an I²C read fault.
- The display is at `0x3C` on D4/D5. The firmware retries a missing display. Both encoders start at four transitions per detent. Check direction and count on the actual EC11E variants.
- D8 starts with the strip dark. Idle is dim green, running blue, waiting amber, completed green, failed red and a possible menu purple. Stale and empty keys stay dark. Strip output is GRB. The sum of the 36 channel values is capped at 384 out of 9180. This software limit needs a USB current measurement on the assembled board.
- Press each session key with a different slot previewed. Verify FOCUS alternates between two waiting sessions. Unplug the host or stop the companion. All twelve LEDs should go dark within three seconds of the last valid frame.

## USB data

`DECK 2` requests one newline-terminated JSON object containing the preview slot, filter and up to six sessions. Each entry has a short project label, provider, state, slot and session ID. `NEXT` and `PREV` change the preview. `PRESS A2 <id>` focuses only the same session that occupied A2 on the last display update. `FOCUS` and `PROFILE` act on the shared queue. The earlier `DECK 1` handshake still works for the one-key prototype.

## Rebuild and test

Run `sh Firmware/prepare.sh` from the repository root to rebuild the release from the pinned runtime and driver versions. It checks the runtime digest before copying the release into production. Run `python3 Firmware/test_deck.py` for the board tests and `npm test` from Companion for the host tests.

The Mac test used a pseudo-terminal with six live-mode test sessions and a stand-in for terminal activation. A6 selected its own slot, two Focus presses picked A1 then A3, and the strip cleared stale and exited slots. The pseudo-terminal has no physical DTR line. USB enumeration, real HID reports, current draw and switch feel still need hardware.
