# Agent Deck main board · Rev B

[KiCad project](AgentDeck.kicad_pro) · [Schematic PDF](docs/schematic.pdf) · [Parts list](BOM.csv) · [Board STEP](AgentDeck.step) · [Gerbers and drills](../production/gerbers.zip) · [1:1 fit sheet](docs/board-fit.pdf)

Rev B fits the twelve keys, both clickable dials and the XIAO on a 99 × 99 mm board. The OLED and two panel faders connect by cable. That leaves room to move the display and faders when fitting the 140 × 120 mm case.

**Build status** — KiCad 10.0.9 reported [zero ERC errors or warnings](checks/erc.txt), [zero DRC violations and zero unconnected pads](checks/drc.txt). The board matches the schematic. All PCB checks are enabled, including courtyard, footprint type and via alignment checks. No boards have been built or tested yet. Use the [Rev B firmware](../Firmware/README.md).

| Top with USB at the rear | Underside |
| --- | --- |
| ![Board with the twelve switches and both encoders](docs/top.png) | ![Reverse LEDs, bypass capacitors and fader filter capacitors](docs/bottom.png) |

## Parts to set aside

The [parts list](BOM.csv) includes quantities for one board and separates the kit from purchases. Use 12 of the 16 switches, white caps and MINI-E LEDs. Each switch goes to its own input, so all 20 through-hole diodes are spare. Save the six screws and inserts for the case.

The [case](../docs/assembly.md) uses two Bourns PTA6043-2015CPB103 sliders and a Waveshare Pico-OLED-2.23. Source these along with the expander, buffer, passives, wiring, tape, M2 screws and two **TLW-107-05-G-S** headers. The 1.52 mm insulator keeps the XIAO low enough for the cable to clear the display flex. Keep the kit OLED as a spare. Print the bezel, knobs and slider caps with the case.

## Wiring

Read the board from above with the USB socket at the top. The square pad is pin 1 on each header. **J1 runs GND → VCC → SCL → SDA from left to right.** VCC is 3.3 V. Follow the [I²C modification and five-wire pinout](../docs/assembly.md#display-wiring). Solder low-profile leads at J1–J3 for this lid. The fifth OLED wire runs from U1 pad 10 to the module’s RST pad. The PCB leaves pad 10 isolated for this direct connection.

| Header | Pin 1 | Pin 2 | Pin 3 | Pin 4 |
| --- | --- | --- | --- | --- |
| J1 · OLED | GND | VCC (3.3 V) | SCL | SDA |
| J2 · volume | 3.3 V | Wiper | GND | |
| J3 · brightness | 3.3 V | Wiper | GND | |

J2 and J3 read top to bottom. Connect the high end of each fader to pin 1. R4/C3 and R5/C4 filter the two wipers. Keep the leads clear of the encoder tabs and switch pins.

### Controller

| XIAO | RP2040 | Connection |
| --- | --- | --- |
| D0, D1 | GP26, GP27 | Volume and brightness ADC inputs |
| D2, D3 | GP28, GP29 | E1 A and B |
| D4, D5 | GP6, GP7 | I²C1 SDA and SCL shared by U2 and J1 |
| D6, D7 | GP0, GP1 | E2 A and B |
| D8 | GP2 | Pixel data through U3 and R7 to D1 |
| D9 | GP4 | U1 pad 10, wired directly to OLED reset (Pico pad 16) |
| D10 | GP3 | Spare |

Use pull-ups for both quadrature pairs. The encoder commons, switch returns and metal tabs go to ground. U2 has A0–A2 grounded, so its 7-bit address is `0x20`. R1 and R2 pull the bus up to 3.3 V. Check the display's own pull-ups before connecting it. Expect the SSD1305 at `0x3C` and U2 at `0x20`.

### Key and LED order

Read from the USB edge toward the front. Each cell gives the switch, label, expander pin and LED. D1 sits under A3. Data runs right to left across the first row and reverses direction on each following row. D12 sits under PROFILE.

| Left | Centre | Right |
| --- | --- | --- |
| SW1 · A1 · GPB0 · D3 | SW2 · A2 · GPB1 · D2 | SW3 · A3 · GPB2 · D1 |
| SW5 · A4 · GPB4 · D4 | SW6 · A5 · GPB5 · D5 | SW7 · A6 · GPA0 · D6 |
| SW9 · NEW · GPA2 · D9 | SW10 · STOP · GPA3 · D8 | SW11 · REVIEW · GPA4 · D7 |
| SW4 · VOICE · GPB3 · D10 | SW8 · FOCUS · GPA1 · D11 | SW12 · PROFILE · GPA5 · D12 |

The upper encoder (E1) clicks on GPB6 and the lower one (E2) on GPA6. Poll bits 0–6 on each bank and enable the internal pull-ups. A press reads low. Leave GPA7 and GPB7 unconnected per the [MCP23017 data sheet](https://ww1.microchip.com/downloads/aemDocuments/documents/APID/ProductDocuments/DataSheets/MCP23017-Data-Sheet-DS20001952.pdf). Debounce the switches in firmware.

[![KiCad schematic with controller, expander, panel wiring, keys, dials and LED chain](docs/schematic.png)](docs/schematic.pdf)

## Mechanical reference

All dimensions are in mm from the top left of the board, increasing right and down. The [STEP file](AgentDeck.step) uses the same corner and negative Y toward the front row. It includes approximate models for the XIAO, MX switches and EC11Es. Use measured heights for the switch plate, keycaps, knobs and USB opening. The display, faders, wiring and case are separate from this board model.

| Feature | X | Y |
| --- | --- | --- |
| Rear Ø3.2 mounting holes H1–H3 | 4.5, 44, 94.5 | 4.5 |
| Front Ø3.2 mounting holes H4–H6 | 4.5, 74.5, 94.5 | 94.5 |
| Switch centres | 20, 39.05, 58.10 | 30.45, 49.50, 68.55, 87.60 |
| Encoder axes | 81 | 40, 78.10 |
| XIAO centre | 62 | 10.5 |
| J1 pin 1 | 18 | 10 |
| J2 and J3 pin 1 | 94 | 36, 76 |

Print the [fit sheet](docs/board-fit.pdf) at actual size. Verify its 50 mm scale, then check a loose switch, an encoder and the two 7-pin strips against the holes. The XIAO rows are 15.24 mm apart. The USB socket projects about 1.45 mm past the edge in the reference model. Leave space for the cable moulding.

## Fabrication

The [fabrication ZIP](../production/gerbers.zip) contains nine Gerber X2 plots, the job file and separate metric Excellon files for plated and unplated holes. The profile follows the centre of the 0.05 mm Edge.Cuts stroke. Check the manufacturer's preview for one 99 × 99 outline with R3 corners, twelve internal windows and four plated slots.

| Feature | Rev B |
| --- | --- |
| Stack | 2 layers, 1.6 mm FR-4, 1 oz copper target |
| Track width | 0.20 signals, 0.35 on 3.3 V, 0.50 on 5 V |
| Minimum copper spacing / edge clearance | 0.20 / 0.30 |
| Through vias | Ø0.65 pad, Ø0.30 drill |
| LED milling | 3.70 × 3.70, R0.50 corners, 0.35 pad-to-edge clearance |
| Plated encoder slots | 3.30 × 1.60, rounded ends, 3.90 × 2.20 copper pads |
| Drill counts | 161 plated including 4 slots, 42 unplated |

The MINI-E leads span 5.86 mm. Each 1.4 × 0.82 pad starts 2.20 mm from the centre, giving 0.73 mm nominal lead overlap. Pad 1 is VDD, 2 is data out, 3 is ground and 4 is data in. The lens faces the switches. The 3.70 mm opening leaves 0.184 mm at the rounded corners around a centred 3.30 × 2.90 mm maximum body before milling tolerances. The MX footprint uses KiCad's SW_Cherry_MX_1.00u_PCB with the bottom silk line removed to clear this opening. Its holes and pads are unchanged.

The [kit drawing](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/6727/alps_alps-s-a0008379064-1-1733314-1-13.pdf#page=3) shows 2.6 × 1.5 rectangular openings for the vertical EC11E with a push switch. [JLCPCB](https://jlcpcb.com/help/article/instructions-for-ordering) requires rounded slots at least twice as long as they are wide. The [local footprint](Deck.pretty/EC11E_Switch.kicad_mod) retains the KiCad tab centres. Each slot has a 1.70 mm cutter path and a 1.60 mm tool, giving 3.30 mm overall and 0.30 mm nominal copper on every side. All four tabs connect to ground.

The [plated slot tolerance](https://jlcpcb.com/capabilities/pcb-capabilities) of +0.13/−0.08 mm gives a minimum width of 1.52 mm. The reference STEP tabs measure 2.4 × 0.4 mm. Check a kit encoder against the [fit sheet](docs/board-fit.pdf) when it arrives. Confirm the tab pitch, end clearance, LED milling tolerance and switch light window before ordering.

[![Front copper in red and rear copper in blue with the ground fills hidden](docs/routing.png)](docs/routing.png)

The routing view hides the ground fills. Both copper layers in the fabrication files have stitched ground pours.

### Recheck after changes

Open the project with KiCad 10 and the standard footprint libraries installed. The project includes its own symbols and four project footprints under `Deck.pretty`. Save the schematic and refill the board zones before plotting. From this directory run

```sh
kicad-cli sch erc --severity-all --exit-code-violations -o checks/erc.txt AgentDeck.kicad_sch
kicad-cli pcb drc --refill-zones --all-track-errors --schematic-parity --severity-all --exit-code-violations -o checks/drc.txt AgentDeck.kicad_pcb
```

## First board checks

1. Fit U2, U3 and the passives. On the back, solder one MINI-E first. Its lens faces through the window. The dot marks pad 1 (VDD). Check the other pads against the [MINI-E drawing](https://cdn-shop.adafruit.com/product-files/4960/4960_SK6812MINI-E_REV02_EN.pdf) before fitting the rest.
2. With USB disconnected, check for shorts between ground, 3.3 V and 5 V. Fit the XIAO with USB facing the board edge. Verify J1 voltage and polarity, then disconnect USB before soldering the OLED leads.
3. With Rev B firmware, hold REVIEW (SW11) while resetting the XIAO. One dim green pixel walks from D1 to D12. Check D1 first and repeat with the rest of the chain fitted. Follow the [100 mA USB budget and measurement procedure](../Firmware/README.md#usb-power) before raising brightness. Avoid an unrestricted full-white test.
4. Scan the bus, verify U2 and the OLED, then test each key, both switch clicks and both rotation directions. Sweep both sliders to check travel and direction before closing the case.

### Footprint references

- [Seeed XIAO RP2040 pinout](https://wiki.seeedstudio.com/XIAO-RP2040/) and [Seeed DIP footprint](https://github.com/Seeed-Studio/OPL_Kicad_Library/blob/master/Seeed%20Studio%20XIAO%20Series%20Library/XIAO-RP2040-DIP.kicad_mod)
- [MX-style switch drawing](https://cdn.shopify.com/s/files/1/0565/8070/2297/files/SPEC-KS-3Y10B050NW-X1-Yellow_Switch.pdf?v=1675841028) and [EC11E drawing](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/6727/alps_alps-s-a0008379064-1-1733314-1-13.pdf)
- [SN74AHCT1G125 buffer](https://www.ti.com/product/SN74AHCT1G125)
