# Agent Deck

Agent Deck is a USB control surface for managing coding sessions on a Mac. Six keys show which sessions are running, waiting for input or finished. Press Focus to bring the next waiting session's Terminal tab forward.

[Fusion assembly](CAD/AgentDeck.step) · [Print and build](docs/assembly.md) · [Parts list](PCB/BOM.csv) · [Production files](production/) · [Companion](Companion/README.md)

[![Complete deck with twelve keys, clickable dials and two faders](docs/assembled.png)](CAD/AgentDeck.step)

## Hardware

Rev B puts the twelve keys in four rows of three. The two clickable knobs sit between the keys and faders. A 99 × 99 mm two-layer board sits on six posts inside the 140 × 120 mm [printed case](docs/assembly.md). The USB-C socket faces the rear.

| PCB and switch plate in the tray | How the case fits together |
| --- | --- |
| [![Inside the Fusion assembly with the lid and caps removed](docs/inside.png)](CAD/AgentDeck.step) | [![Lid, plate, circuit board and tray](docs/exploded.png)](docs/assembly.md) |

| [Schematic](PCB/docs/schematic.pdf) | [Routing with ground fills hidden](PCB/docs/routing.png) |
| --- | --- |
| [![Rev B schematic](PCB/docs/schematic.png)](PCB/docs/schematic.pdf) | [![Front and back copper tracks](PCB/docs/routing.png)](PCB/docs/routing.png) |

KiCad 10.0.9 reports [zero ERC errors or warnings](PCB/checks/erc.txt), [zero DRC violations and zero unconnected pads](PCB/checks/drc.txt). All PCB checks are enabled. See the [pin map and LED footprint notes](PCB/README.md) and [full-size fit sheet](PCB/docs/board-fit.pdf). This revision has passed the digital checks. Physical fit and electrical testing are still open.

### Bill of materials

| Source | Parts for one deck |
| --- | --- |
| Kit | 1 XIAO RP2040, 12 MX switches, 12 white DSA caps, 12 SK6812 MINI-E LEDs, 2 EC11E encoders, 6 M3 screws and inserts |
| Panel | 2 Bourns PTA6043-2015CPB103 faders, 4 M2 screws, 1 Waveshare 14657 display, tape and flexible wire |
| Board | 1 PCB, MCP23017, SN74AHCT1G125, 7 resistors, 17 capacitors and two 7-pin strips |
| Print | 1 tray, 1 lid, 1 switch plate, 2 dial knobs and 2 slider caps |

The [full BOM](PCB/BOM.csv) lists values, packages and spares. **The kit OLED and the Waveshare module use different pin orders.** Follow the [display wiring table and cable notes](docs/assembly.md#panel-hardware) before powering J1.

### Display plans

The current lid and firmware use the 0.91″ Waveshare 14657. Its lit area is only 22.38 × 5.58 mm. For easier reading at desk height, the next display to try is a [2.42″ Waveshare OLED](https://www.waveshare.com/2.42inch-oled-module.htm) tilted toward the user above the keys. It has about twelve times the lit area. The [larger display](docs/assembly.md#larger-display) needs a new mount and driver before it can go into the build.

## Rev B controls

Follow the [installation guide](Firmware/README.md#install) to load both the [XIAO runtime](production/firmware.uf2) and the [CIRCUITPY files](production/CIRCUITPY/). The [one-key prototype](Firmware/bench/README.md) has different wiring.

| Left | Centre | Right |
| --- | --- | --- |
| A1 | A2 | NEW · Command-N |
| A3 | A4 | STOP · hold 0.8 s for Control-C |
| A5 | A6 | REVIEW · session counts |
| VOICE · hold F18 | FOCUS · next waiting session | PROFILE · filter Focus by provider |

Press A1–A6 to focus a live session. Turn the upper dial to preview a project and its state on the OLED, then click to bring its tab forward. The lower dial scrolls. Click it to switch between lines and pages. The faders send relative volume and brightness changes on supported hosts.

**NEW, VOICE and STOP go to the foreground app.** Check which window is active before holding STOP. Previewing a session leaves that window alone.

## Companion

The [companion](Companion/README.md) tracks Claude Code and Codex sessions started through its launchers. Both share the same attention queue. Questions and approvals stay in the terminal. The browser view below uses sample sessions, a wider status display and labeled keys.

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

Agent Deck is an independent student project for Hack Club Uplink.
