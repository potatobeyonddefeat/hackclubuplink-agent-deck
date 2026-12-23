# Agent Deck

> A tactile command surface for coding agents.

Agent Deck is my Hack Club Uplink prototype concept: a small USB-powered control deck for managing multiple AI coding sessions on a Mac. Instead of constantly switching between agent windows, I want to see which session is running, waiting for input, or finished and jump directly to the one that needs my attention.

The [virtual deck](Companion/README.md) tracks live Claude Code and Codex sessions. Both can [wait for input on the same deck](Companion/docs/claude-and-codex.png). The [one-key prototype](Firmware/README.md) has firmware and a USB serial link. The physical build is still pending.

## Design direction

The current working layout is a 140 × 120 mm enclosure with USB-C on the rear edge, a wide OLED display, twelve mechanical keys in a 4 × 3 grid, two rotary encoders, and two vertical faders. Six frosted keys are intended for individual agent status and six dark keys for commands. Exact component envelopes and case clearance still need to be verified before fabrication.

| Control | Proposed function |
| --- | --- |
| Display | Selected agent, project label, live state, and dial assignments |
| Agent keys A1–A6 | Focus assigned sessions; live status where supported |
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

The circular arrows cycle through one attention queue across Claude Code and Codex. On macOS, Focus brings the matching Terminal tab forward. Questions and approvals stay in the terminal.

The Uplink kit includes the 12 switches and two clickable dials; wide OLED, faders, expander, optional status LEDs, and frosted caps are extras. The exact SKU and fit still need confirmation.

## Planned architecture

- **Hardware:** Seeed XIAO RP2040, physical controls, I²C display, and a proposed MCP23017 GPIO expander to fit the full panel. The 12 keys and two encoder clicks can use 14 expander inputs; 8 direct MCU signals remain in use (9 if optional status LEDs are fitted). The main two-layer PCB stays within 100 × 100 mm despite the larger printed enclosure. Display and faders may mount separately with internal wiring. This pin budget is not a tested circuit.
- **Firmware:** Original input scanning, display rendering, and bidirectional communication over USB. Media controls should remain useful even without the companion app.
- **Mac companion:** A small local app for device communication, app profiles, live status, and selection of the active session.
- The companion tracks sessions started through its Claude Code and Codex launchers. It reads Claude Code hooks and Codex app-server events.

## Development progress

- Print the full-size faceplate study and verify actual component envelopes -- ❌
- Finalize selected controls, screen module, faders, optional lighting, PCB and USB-C placement -- ❌
- Prototype the companion with simulated agent events -- ✅
- Verify macOS Terminal focus with two live sessions -- ✅
- Breadboard the illuminated button, encoder and display -- ❌
- Test a fader on the breadboard -- ❌
- Verify a real Claude Code session updates correctly -- ✅
- Add and verify a Codex session through a supported API -- ✅
- Complete original schematic, PCB layout, case design, and fit tests -- ❌
- Build hardware, test failure/reconnect cases, record demo -- ❌
- Add actual part list, screenshots, build instructions, and firmware -- ❌

##  Repository layout

```text
CAD/          Enclosure source and assembled exports
PCB/          KiCad source and manufacturing exports
Firmware/     Microcontroller source and pin map
Companion/    Mac companion and provider adapters
docs/         Design brief, protocol, BOM and test results
```

The local server and virtual deck live in `Companion/`. The remaining folders will fill in as the build progresses.

## Inspiration and references

- [Work Louder Creator Micro 2 Agent Bundle](https://www.worklouder.cc/shop/keyboards/creator-micro-2-agent-bundle)
- [Kip's BlackMacro project](https://flavortown.hackclub.com/projects/18546)
- [Hack Club Uplink approved parts](https://uplink.hackclub.com/guide/hackpad/approved-parts)
- [Seeed XIAO RP2040](https://wiki.seeedstudio.com/XIAO-RP2040/)
- [QMK Raw HID](https://docs.qmk.fm/features/rawhid)
- [Claude Code hooks](https://code.claude.com/docs/en/hooks)
- [Codex app-server overview](https://developers.openai.com/blog/codex-as-a-platform)

Agent Deck is an independent student project; it is not an official OpenAI, Anthropic, or Work Louder accessory. This expanded draft supersedes the earlier small-layout proposal. This is a draft to adapt as I develop and document my own design and firmware.
