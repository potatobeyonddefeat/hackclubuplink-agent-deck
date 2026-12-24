# Rev B firmware

The [Rev B board](../PCB/README.md) runs CircuitPython on a Seeed XIAO RP2040. It uses a 128 × 32 SSD1305, an MCP23017, two quadrature encoders, two analogue faders and a single chain of twelve reverse-mounted LEDs.

With USB at the back, the first two rows read A1–A3 and A4–A6. NEW, STOP and REVIEW sit above VOICE, FOCUS and PROFILE. Check the [switch and LED order](../PCB/README.md#key-and-led-order) before fitting the caps. On the current Rev B artwork, SW3 reads A3 and SW10 reads STOP.

Prepare the [Waveshare Pico-OLED-2.23](../docs/assembly.md#display-wiring) before connecting USB. It ships in SPI mode. Rev B needs the I²C links, four leads from J1 and a fifth lead from XIAO D9 to RST. For the 0.91″ SSD1306, use the [complete earlier build](../docs/assembly.md#091-fallback).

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

Both faders must be wired before use. They take the first reading as their starting position, then send relative changes with filtering and hysteresis. An unconnected ADC can float. A long sweep spans 16 steps.

## Display

The release includes [Adafruit SSD1305 1.4.6](https://github.com/adafruit/Adafruit_CircuitPython_SSD1305/tree/1.4.6), Framebuf 1.6.12 and its 5 × 8 font. CircuitPython 11.0.1 for this XIAO already contains `adafruit_bus_device.i2c_device` and `spi_device`. Keep the font in the drive root. The image occupies 512 bytes plus one I²C control byte.

`PicoOLED` uses the clock, precharge, VCOMH and scan settings from [Waveshare’s MicroPython I²C example](https://files.waveshare.com/upload/5/5a/Pico_code.7z). It resets the panel before probing, blanks RAM at reduced contrast and then enables the display. The driver's horizontal transfer writes columns 4–131 and pages 0–3. The expander shares the bus. A missing display retries once a second using the same D9 pin.

## Board checks

- Hold REVIEW (SW11) while resetting the XIAO for a six-second strip test. One dim green pixel travels from D1 to D12 in [wiring order](../PCB/README.md#key-and-led-order), then the strip goes dark and normal operation starts. This works without the companion.
- The expander is at `0x20`. Both banks use bits 0–6 with internal pull-ups. GPIOB reads SW1–6 and the upper click. GPIOA reads SW7–12 and the lower click. The debounce period is 20 ms. **Check U2** indicates an I²C read fault.
- Expect `0x3C` and `0x20` on D4/D5. Check the 10 ms active-low D9 reset pulse, text orientation, both edges of the screen and redraws after reconnecting USB. If the screen stays blank, check the six links and VSYS first. Both encoders start at four transitions per detent. Check direction and count on the actual EC11E variants.
- D8 starts with the strip dark. Idle is dim green, running blue, waiting amber, completed green, failed red and a possible menu purple. Stale and empty keys stay dark. Strip output is GRB.
- Press each session key with a different slot previewed. Verify FOCUS alternates between two waiting sessions. Unplug the host or stop the companion. All twelve LEDs should go dark within three seconds of the last valid frame.

## USB power

The [CircuitPython 11.0.1 configuration descriptor](https://github.com/adafruit/circuitpython/blob/11.0.1/supervisor/shared/usb/usb_desc.c#L90-L99) sets `bMaxPower` to `0x32`. The shipped UF2 contains the same value. That gives the entire configured deck **100 mA at USB input**. Aim for 90 mA or less in normal use and keep 10 mA in reserve. The first board still needs measurements.

| Load | Planning current |
| --- | --- |
| [XIAO RP2040](https://files.seeedstudio.com/wiki/XIAO/Seeed-Studio-XIAO-Series-SOM-Datasheet.pdf#page=15) | 28.9 mA in Seeed's normal mode |
| [Pico-OLED-2.23](https://www.waveshare.com/wiki/Pico-OLED-2.23) | 40 mA operating current |
| 12 MINI-E controllers | About 12 mA at 1 mA typical per pixel, even when dark |
| LED light output | About 6 mA average at the firmware ceiling, using 12 mA × 128 / 255 |
| Subtotal | About **86.9 mA** before the expander, buffer, faders, pull-ups and conversion losses |

That leaves about 3 mA to the normal-use target and 13 mA to the USB declaration. The figures come from different operating conditions and supply rails. They cannot establish actual USB input current or a worst case. In particular, grounding DC for I²C puts the [module's 1 kΩ R3](https://files.waveshare.com/upload/c/c3/Pico_OLED_2.23_SchDoc.pdf) across its local supply. That path alone draws about 3 mA. The module rating doesn't say whether it includes this load.

These are planning figures using the [MINI-E data sheet, pages 5–6](https://cdn-shop.adafruit.com/product-files/4960/4960_SK6812MINI-E_REV02_EN.pdf#page=5). The firmware scales the sum of all 36 channel values to at most 128 and sets OLED contrast to `0x3f` before drawing text. Neither setting limits instantaneous current. The BRT fader changes host brightness only.

Measure at the USB input first with the board alone, then with the modified 2.23″ panel installed. Record startup and reconnect inrush separately. Check idle, the strip walk, six busy slots, a full status screen and simultaneous button presses. Capture peak current and voltage at the XIAO, J1 and last LED. Also check suspend and resume. If normal draw exceeds 90 mA, investigate before raising brightness. If the configured load exceeds 100 mA, reduce the load or redesign the power path and USB configuration before use.

The [960 × 240 UART panel](https://www.buydisplay.com/download/manual/ER-TFT3.71-1-5982_Datasheet.pdf#page=11) specifies 250 mA typical and 380 mA maximum at 5 V. It exceeds this budget by itself. Keep it off Rev B and its 3.3 V I²C header.

## USB data

`DECK 2` requests one newline-terminated JSON object containing the preview slot, filter and up to six sessions. Each entry has a short project label, provider, state, slot and session ID. `NEXT` and `PREV` change the preview. `PRESS A2 <id>` focuses only the same session that occupied A2 on the last display update. `FOCUS` and `PROFILE` act on the shared queue.

## Rebuild the release

Run `sh Firmware/prepare.sh` from the repository root to rebuild the release. It checks the runtime and SSD1305 driver digests before copying the files into production.

The Mac test used a pseudo-terminal with six live-mode test sessions and a stand-in for terminal activation. A6 selected its own slot, two Focus presses picked A1 then A3, and the strip cleared stale and exited slots. The pseudo-terminal has no physical DTR line. USB enumeration, real HID reports, current draw and switch feel still need hardware.
