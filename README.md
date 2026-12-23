# Agent Deck

Agent Deck is a USB control surface for managing coding sessions on a Mac. Six keys show which sessions are running, waiting for input or finished. Pressing Focus on the virtual deck brings the next waiting session's Terminal tab forward.

[Board files](PCB/README.md) · [Parts list](PCB/BOM.csv) · [Schematic](PCB/docs/schematic.pdf) · [Gerbers](PCB/AgentDeck-Gerbers.zip) · [Run the companion](Companion/README.md)

[![Rev A board with a XIAO RP2040, twelve MX switches and two clickable encoders](PCB/docs/board.png)](PCB/AgentDeck.step)

## Hardware

The first revision is a 99 × 99 mm two-layer PCB. The XIAO sits at the rear edge so its USB-C port stays accessible. The kit's 0.91 inch OLED and two separately sourced linear faders connect by cable. The planned 140 × 120 mm enclosure leaves room beside the board for the faders.

KiCad 10.0.9 reports [zero ERC errors or warnings](PCB/checks/erc.txt), [zero DRC violations and zero unconnected pads](PCB/checks/drc.txt). The renders show the PCB assembly. Physical fit, power draw and operation still need bench testing. Print the [fit sheet](PCB/docs/board-fit.pdf) at 100% to check the parts before ordering.

| [Schematic](PCB/docs/schematic.pdf) | [Routing with ground fills hidden](PCB/docs/routing.png) |
| --- | --- |
| [![Rev A schematic](PCB/docs/schematic.png)](PCB/docs/schematic.pdf) | [![Front and back copper tracks](PCB/docs/routing.png)](PCB/docs/routing.png) |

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
- [ ] Check the kit parts against the printout and pick the faders and knobs.
- [ ] Model the assembled deck and export the individual printable case parts.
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
