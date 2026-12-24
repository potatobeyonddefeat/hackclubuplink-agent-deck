# Agent Deck

Agent Deck is a USB control surface for managing coding sessions on a Mac. Six keys show which sessions are running, waiting for input or finished. Press Focus to bring the next waiting session's Terminal tab forward.

[Rev B assembly](CAD/AgentDeck.step) · [Print and build](docs/assembly.md) · [Parts list](PCB/BOM.csv) · [Production files](production/) · [Companion](Companion/README.md)

[![Rev B with a flush 2.23″ OLED, six session keys and six command keys](docs/assembled.png)](CAD/AgentDeck.step)

**Rev B uses the [Waveshare Pico-OLED-2.23](https://www.waveshare.com/pico-oled-2.23.htm).** Its 55.02 × 13.10 mm lit area is about 5.8 times the size of the original display. Both show 128 × 32 pixels. The render shows a sample session drawn with the released SSD1305 driver. The two-tone caps are optional.

The first build still needs a physical fit check and [USB current measurements](Firmware/README.md#usb-power). The display, controller and dimmed LEDs add up to about 87 mA on paper. The whole deck declares 100 mA.

## Hardware

Rev B puts the six session keys in the top two rows and the six commands below them. The two clickable knobs sit between the keys and faders. A 99 × 99 mm two-layer board sits on six posts inside the 140 × 120 mm [printed case](docs/assembly.md). The USB-C socket faces the rear.

| Rev B board in the tray | Rev B case and panel hardware |
| --- | --- |
| [![Inside the case with the lid and caps removed](docs/inside.png)](CAD/AgentDeck.step) | [![Bezel, OLED, lid, plate, circuit board and tray](docs/exploded.png)](docs/assembly.md) |

| [Schematic](PCB/docs/schematic.pdf) | [Routing with ground fills hidden](PCB/docs/routing.png) |
| --- | --- |
| [![Rev B schematic](PCB/docs/schematic.png)](PCB/docs/schematic.pdf) | [![Front and back copper tracks](PCB/docs/routing.png)](PCB/docs/routing.png) |

KiCad 10.0.9 reports [zero ERC errors or warnings](PCB/checks/erc.txt), [zero DRC violations and zero unconnected pads](PCB/checks/drc.txt). All PCB checks are enabled. See the [pin map, encoder slots and LED footprint notes](PCB/README.md) and [full-size fit sheet](PCB/docs/board-fit.pdf).

### Bill of materials

| Source | Parts for one deck |
| --- | --- |
| Kit | 1 XIAO RP2040, 12 MX switches, 12 white DSA caps, 12 SK6812 MINI-E LEDs, 2 EC11E encoders, 6 M3 screws and inserts |
| Panel | 2 Bourns PTA6043-2015CPB103 faders, 4 M2 screws, 1 Pico-OLED-2.23, tape and flexible wire |
| Board | 1 PCB, MCP23017, SN74AHCT1G125, 7 resistors, 17 capacitors and two low-profile TLW-107-05-G-S pin strips |
| Print | 1 tray, 1 lid, 1 OLED bezel, 1 switch plate, 2 dial knobs and 2 slider caps |

The [full BOM](PCB/BOM.csv) lists values, packages and spares. Self-source the display, low-profile headers and a slim USB-C data cable with a plug body no larger than 12 × 5.3 mm.

### Display assembly

Remove both Pico socket strips and move the six zero-ohm links to I²C. Follow the [display wiring table](docs/assembly.md#display-wiring) for the module pull-ups, four wires from J1 and the reset lead from D9. The lid and tray move the board and controls 6.5 mm forward to make room for the flush bezel.

The [0.91″ fallback](docs/assembly.md#091-fallback) keeps the earlier lid, tray, assembly and SSD1306 firmware together.

## Rev B controls

Follow the [installation guide](Firmware/README.md#install) to load both the [XIAO runtime](production/firmware.uf2) and the [CIRCUITPY files](production/CIRCUITPY/).

| Left | Centre | Right |
| --- | --- | --- |
| A1 | A2 | A3 |
| A4 | A5 | A6 |
| NEW · Command-N | STOP · hold 0.8 s for Control-C | REVIEW · session counts |
| VOICE · hold F18 | FOCUS · next waiting session | PROFILE · filter Focus by provider |

The kit comes with blank white caps. To match the render, use light caps with faint A1–A6 engravings on top and six charcoal DSA caps below.

Press A1–A6 to focus a live session. Turn the upper dial to preview a project and its state on the OLED, then click to bring its tab forward. The lower dial scrolls. Click it to switch between lines and pages. The faders send relative volume and brightness changes on supported hosts.

**NEW, VOICE and STOP go to the foreground app.** Check which window is active before holding STOP. Previewing a session leaves that window alone.

## Companion

The [companion](Companion/README.md) tracks Claude Code and Codex sessions started through its launchers. Both share the same attention queue. Questions and approvals stay in the terminal. The browser view below uses sample sessions.

[![Virtual deck with four sample sessions and two waiting for input](Companion/docs/live.png)](Companion/README.md)

## Build progress

- [x] Simulate session activity and verify macOS Terminal focus with two live sessions.
- [x] Route the Rev B board and export the Gerbers, drills and [board STEP](PCB/AgentDeck.step).
- [ ] Check the physical parts against the printout.
- [x] Model the assembled deck and export the individual printable case parts.
- [x] Package the Rev B firmware and test the controls and serial link with stand-in peripherals.
- [ ] Assemble the board, measure USB current and verify the controls with live sessions.

## Inspiration and references

- [Work Louder Creator Micro 2 Agent Bundle](https://www.worklouder.cc/shop/keyboards/creator-micro-2-agent-bundle)
- [Kip's BlackMacro project](https://flavortown.hackclub.com/projects/18546)
- [Hack Club Uplink approved parts](https://uplink.hackclub.com/guide/hackpad/approved-parts)
- [Seeed XIAO RP2040](https://wiki.seeedstudio.com/XIAO-RP2040/)
- [QMK Raw HID](https://docs.qmk.fm/features/rawhid)
- [Claude Code hooks](https://code.claude.com/docs/en/hooks)
- [Codex app-server overview](https://developers.openai.com/blog/codex-as-a-platform)


Disclosure:
AI assistance was used in order to generate tests, simulations, and the README/other Documentation files.
