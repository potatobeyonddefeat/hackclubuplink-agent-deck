# Agent Deck

Agent Deck is a USB control surface for managing coding sessions on a Mac. Six keys show which sessions are running, waiting for input or finished. Pressing Focus on the virtual deck brings the next waiting session's Terminal tab forward.

[Fusion assembly](CAD/AgentDeck.step) · [Print and build](docs/assembly.md) · [Parts list](PCB/BOM.csv) · [Production files](production/) · [Companion](Companion/README.md)

[![Complete deck with twelve keys, clickable dials and two faders](docs/assembled.png)](CAD/AgentDeck.step)

## Hardware

A 99 × 99 mm two-layer board sits on six posts inside a 140 × 120 mm printed case. The XIAO's USB-C socket faces the rear. The [lid and tray](docs/assembly.md) clamp the board between them. The 1.5 mm switch plate sits under the keycaps.

| Assembled in Fusion | How the case fits together |
| --- | --- |
| [![Fusion assembly screenshot](docs/fusion.png)](CAD/AgentDeck.step) | [![Lid, plate, circuit board and tray](docs/exploded.png)](docs/assembly.md) |

| [Schematic](PCB/docs/schematic.pdf) | [Routing with ground fills hidden](PCB/docs/routing.png) |
| --- | --- |
| [![Rev A schematic](PCB/docs/schematic.png)](PCB/docs/schematic.pdf) | [![Front and back copper tracks](PCB/docs/routing.png)](PCB/docs/routing.png) |

KiCad 10.0.9 reports [zero ERC errors or warnings](PCB/checks/erc.txt), [zero DRC violations and zero unconnected pads](PCB/checks/drc.txt). All PCB checks are enabled. See the [pin map and LED footprint notes](PCB/README.md) and [full-size fit sheet](PCB/docs/board-fit.pdf). This revision has passed the digital checks. Physical fit and electrical testing are still open.

### Bill of materials

| Source | Parts for one deck |
| --- | --- |
| Kit | 1 XIAO RP2040, 12 MX switches, 12 white DSA caps, 12 SK6812 MINI-E LEDs, 2 EC11E encoders, 6 M3 screws and inserts |
| Panel | 2 Bourns PTA6043-2015CPB103 faders, 4 M2 screws, 1 Waveshare 14657 display, tape and flexible wire |
| Board | 1 PCB, MCP23017, SN74AHCT1G125, 7 resistors, 17 capacitors and two 7-pin strips |
| Print | 1 tray, 1 lid, 1 switch plate, 2 dial knobs and 2 slider caps |

The [full BOM](PCB/BOM.csv) lists values, packages and spares. **The kit OLED and the Waveshare module use different pin orders.** Follow the [display wiring table and cable notes](docs/assembly.md#panel-hardware) before powering J1.

## Controls

| Control | Proposed function |
| --- | --- |
| Display | Selected agent, project label, live state, and dial assignments |
| Agent keys A1–A6 | Show session status and focus the assigned terminal |
| Command 1 | New session |
| Command 2 | Push-to-talk / supported dictation |
| Command 3 | Interrupt the selected session |
| Command 4 | Focus the next agent waiting for attention |
| Command 5 | Review selected session output or a pending request |
| Command 6 | Switch profile / workspace |
| Dial 1 | Reasoning effort, when supported |
| Dial 2 | Scroll output or switch view |
| Left fader | System volume |
| Right fader | Supported display brightness |

## Companion

The [companion](Companion/README.md) tracks Claude Code and Codex sessions started through its launchers. Both share the same attention queue. Questions and approvals stay in the terminal.

[![Virtual deck with two live sessions waiting for input](Companion/docs/claude-and-codex.png)](Companion/README.md)

## Build progress

- [x] Simulate session activity and verify macOS Terminal focus with two live sessions.
- [x] Route the Rev A board and export the Gerbers, drills and [board STEP](PCB/AgentDeck.step).
- [ ] Check the physical parts against the printout.
- [x] Model the assembled deck and export the individual printable case parts.
- [ ] Write and test the full-deck firmware. The [one-key prototype](Firmware/README.md) uses different wiring.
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
