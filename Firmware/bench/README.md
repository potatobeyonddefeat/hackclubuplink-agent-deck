# One-key bench prototype

The encoder browses live sessions. The OLED shows the previewed key, provider, project and state. Press the lit button to raise that session's macOS Terminal tab. The press leaves any question or approval open.

## Parts and wiring

Use the standard [Seeed XIAO RP2040](https://wiki.seeedstudio.com/XIAO-RP2040/), a USB-C data cable, a breadboard, headers and jumpers. Wire with USB unplugged. Use 3.3 V logic throughout, including the display's I²C pull-ups. Label the pins from the breakout's silkscreen because module pin order varies.

| Part | Connection | XIAO pin |
| --- | --- | --- |
| One normally open momentary pushbutton | Switch contacts | D0 (GP26) and GND |
| Same button's common-cathode RGB LED | Common cathode | GND |
| Three 1 kΩ resistors | Red, green and blue anodes, one resistor in series per channel | D6 (GP0), D7 (GP1), D8 (GP2) respectively |
| One mechanical quadrature encoder | A, B and common | D1 (GP27), D2 (GP28) and GND |
| One 3.3 V SSD1306 OLED, 128×64, I²C address 0x3C | SDA, SCL | D4 (GP6), D5 (GP7) |
| Same OLED | VCC, GND | 3V3, GND |

Choose a bare RGB LED that lights at low current. A translucent key with a separate common-cathode RGB LED underneath also works. A 12 V illuminated switch or an addressable LED needs different wiring. The encoder and switch use internal pull-ups. Leave the encoder's push contacts open. The firmware expects four transitions per detent. Swap A and B if turning clockwise moves backward.

## Load the board

1. From the repository root, run `sh Firmware/prepare.sh bench`. This downloads the [XIAO CircuitPython runtime](https://circuitpython.org/board/seeeduino_xiao_rp2040/), [SSD1306 driver](https://docs.circuitpython.org/projects/ssd1306/en/latest/), framebuffer and font into `Firmware/build/`. The script only prepares files on the Mac.
2. With the board connected, hold BOOT, tap RESET and release BOOT. Copy the UF2 from `build/` to [RPI-RP2](https://learn.adafruit.com/welcome-to-circuitpython/installing-circuitpython). The board restarts as **CIRCUITPY**.
3. Copy the **contents** of `build/CIRCUITPY/` to the root of that drive. Eject the drive, unplug and reconnect. The OLED should say **Waiting for USB**. The board exposes one [USB data port](https://docs.circuitpython.org/en/latest/shared-bindings/usb_cdc/index.html).
4. Run `ls /dev/cu.usbmodem*` and use the new device path in place of the example below. Stop any previous companion server first.

```sh
cd Companion
npm ci
DECK_PORT=/dev/cu.usbmodem101 npm start
```

The companion opens only the port you specify. The board sends `DECK 1` once a second. Each reply holds the displayed session's ID, key, provider, short project name and state. Changes are sent immediately. The encoder sends `NEXT` or `PREV`. A `PRESS` carries the displayed ID so a delayed press cannot target a replacement session.

## Bench check

1. With no sessions the button should be off. In a separate macOS Terminal tab, [launch Claude Code and ask the LED question](../../Companion/README.md#check-a1). Look for dim green at idle, blue while running and amber when the choice opens. Failed turns show red. Purple is a possible menu.
2. Switch to another app and press the button once. Verify the correct tab comes forward and the question is unanswered. Allow macOS Automation access to Terminal if prompted.
3. Launch a second session. Turn one detent. Verify the display changes while the foreground app stays put. Press once to bring up the second tab.
4. A stale launcher should darken the button. Stop the companion and check for **Link lost** within three seconds. Restart with the same port and confirm the key recovers.

## Test record

On the Mac, two real Claude Code sessions drove the companion through a pseudo-terminal serial link. I ran `code.py` with stand-ins for the board peripherals. Encoder and button events raised the corresponding Terminal tabs. A fresh question produced green, blue and amber output values. Pausing the launcher turned the output off and resuming restored amber.

The physical bench check is still open. USB enumeration, actual LED brightness and color balance, switch debounce, encoder detents and OLED wiring need a board.
