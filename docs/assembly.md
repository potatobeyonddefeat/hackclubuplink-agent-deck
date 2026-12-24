# Building the Rev B case

Open [AgentDeck.step](../CAD/AgentDeck.step) in Fusion to see the assembled deck. The printed shell measures 140 × 120 × 28.8 mm. The assembled height at the knobs is 43.3 mm. The six M3 screws go in from underneath.

Use the Rev B tray, lid, plate and PCB together. The fourth row of switches occupies the old centre mounting point. H5 now sits just to the right of PROFILE. The two encoder shafts line up vertically between the plate and the faders.

![Rev B tray, PCB, switches, 2.23″ OLED, bezel and lid](exploded.png)

The kit includes blank white caps. For the finish shown here, use lightly engraved A1–A3 and A4–A6 caps on the first two rows and six charcoal 1u DSA caps on the bottom two.

## Parts to print

Use the individual solids in [production](../production). Set the slicer to millimetres and drop each part onto the bed. The lid, switch plate and tray retain their position relative to the PCB.

| File | Count | Orientation |
| --- | ---: | --- |
| [Tray.step](../production/Tray.step) | 1 | Floor down, posts up |
| [Lid.step](../production/Lid.step) | 1 | Lettering against a smooth bed, insert posts up |
| [Bezel.step](../production/Bezel.step) | 1 | Flat underside down, rounded edge up. Aim for three 0.2 mm layers. |
| [SwitchPlate.step](../production/SwitchPlate.step) | 1 | Flat, 1.5 mm thick |
| [Knob.step](../production/Knob.step) | 2 | Flat top down, D socket up |
| [SliderCap.step](../production/SliderCap.step) | 2 | Stripe down, lever socket up |

The lip has 0.30 mm of clearance per side. Try a short test print of one switch opening, a knob and an insert bore first. The plate has 14.2 mm square holes. Each 8 mm lid post has a 4.4 mm pilot for a nominal 5 × 4 mm insert. Check the insert supplier's pilot recommendation before heating. The dial sockets assume a 6 mm D shaft with a flat 2 mm from the axis. The knobs sit 2.5 mm above the face to leave room for the click.

## Panel hardware

- Use two [Bourns PTA6043-2015CPB103](https://www.bourns.com/docs/product-datasheets/pta.pdf) faders. Each is a single 10 kΩ linear track with 60 mm travel. The lid uses a 71 mm screw pitch and a 3.6 × 67.6 mm slot. Fasten each body to the underside with two M2 × 4 mm pan heads. Check engagement and free travel before tightening.
- Use the [Waveshare Pico-OLED-2.23](https://www.waveshare.com/pico-oled-2.23.htm) with its flex facing the keys. The [drawing](https://files.waveshare.com/wiki/Pico-OLED-2.23/pico-oled-2_23.pdf) gives a 63 × 26 mm board and another 4 mm for the flex. The case moves the board and controls 6.5 mm forward. Use the lid and tray as a pair.
- Use two [Samtec TLW-107-05-G-S](https://www.digikey.com/en/products/detail/samtec-inc/TLW-107-05-G-S/1105013) strips under the XIAO. The pitch is 2.54 mm and the plastic spacer is **1.52 mm high**. Seat the module level, USB facing the rear. Trim excess pin length after soldering. Ordinary 2.54 mm high spacers raise the USB socket by 1.02 mm and use up nearly all the cable clearance.
- Use flexible leads at J1–J3. The vertical headers in the reference STEP mark pad positions. Tall plug housings would hit the lid. Solder the wires directly to the board. Pin 2 of each fader connector goes to the wiper. Wire the end reached at the top to 3.3 V.

## Display wiring

Disconnect USB. Remove **both 9 mm Pico socket strips** from the OLED before fitting it. Protect the glass and ribbon during rework. Leave the flex connector and its latch in place. Inspect the plated holes for lifted pads or bridges.

The module ships in SPI mode. With the back facing you and the printed USB symbol to the right, move each of the six 0 Ω links from SPI to I2C. See the [link locations](https://www.waveshare.com/w/upload/1/16/Pico_OLED_2.23_Guide.png) and [Waveshare schematic](https://files.waveshare.com/upload/c/c3/Pico_OLED_2.23_SchDoc.pdf). Check continuity against this table before connecting the deck.

| Module link | I²C connection |
| --- | --- |
| H1 · BS1 | 3.3 V |
| H2 · BS2 | DIN, tying the controller's D2 and D1 data pins together |
| H3 · DC | GND for address `0x3C` |
| H4 · CS | GND |
| H5 · DIN | P_SDA |
| H6 · CLK | P_SCL |

Leave the module's VSYS power selection and enable link at their factory settings. On the published schematic the module has **1 kΩ pull-ups R4 and R5** on CLK and DIN. In parallel with the deck’s 4.7 kΩ pair this would give about 825 Ω per line. Identify the module resistors by continuity to CLK, DIN and the local 3.3 V rail. If fitted as shown, remove those two module pull-ups and keep the deck's R1 and R2. **Leave the deck's R4 and R5 in place** for the faders. Stop and check the schematic for your module revision if the pads differ.

Use the [Pico header numbering](https://www.waveshare.com/wiki/Pico-OLED-2.23) on the display. The five leads go to the following pads.

| Deck connection | Display pad | Function |
| --- | --- | --- |
| J1 pin 1 | 3 · GND | Ground |
| J1 pin 2 | 39 · VSYS | 3.3 V supply |
| J1 pin 3 | 10 · GP7 | SCL |
| J1 pin 4 | 9 · GP6 | SDA |
| U1 pad 10 · XIAO D9 (GP4) | 16 · GP12 | Active-low RST |

J1 reads GND, VCC, SCL, SDA from left to right with USB at the rear. The reset lead goes directly to the solder joint on U1. This pad has no PCB trace. D9 here means the XIAO pin, separate from the LED marked D9. Leave VBUS and 3V3(OUT) on the Pico footprint open. Check polarity and continuity with power removed. Keep the leads clear of the USB socket, insert posts and fader mechanisms. Strain-relieve the harness with enough slack to lift the lid.

## Fitting the screen

Feed the wires through the opening from above. Seat the display in the 63.8 × 26.8 mm pocket with the flex in the narrow cutout toward the keys. Use 0.30 mm insulating mounting tape on the two short ledges. Keep the ribbon free and check that the board sits flat. The shortened middle post and rib pass under the display.

The 0.61 mm bezel sits in a 0.8 mm recess. After checking the display, secure the rim with thin adhesive film, about 0.19 mm installed thickness. The window is offset toward the USB edge. Centre it over the lit pixels. Keep adhesive and pressure off the glass.

Use a USB-C data cable with a plug body **12 × 5.3 mm or smaller**. With the low-profile strips, that plug clears the folded ribbon by 1.155 mm in CAD. A 14 × 7 mm body leaves only 0.305 mm. Check the real moulding, shoulder, solder joints and cable angle before tightening the case.

## 0.91 fallback

The [complete 0.91″ build](https://github.com/potatobeyonddefeat/hackclubuplink-agent-deck/tree/5d06760a5ad912584e227866c33475b424b36bdf) is also available as a [ZIP](https://github.com/potatobeyonddefeat/hackclubuplink-agent-deck/archive/5d06760a5ad912584e227866c33475b424b36bdf.zip). Use its lid, tray, header height, Waveshare 14657 wiring and SSD1306 firmware together. The main PCB copper and drill files are the same. The small panel uses J1 alone. Leave D9 free. The kit OLED still needs a separate size and pinout check.

## Assembly order

1. Fit the surface-mount parts and reverse LEDs. Check one switch against its LED and plate opening before soldering the row. The LED lens points toward the keycap.
2. Install the plate on the switches before soldering them to the board. Solder the encoders, XIAO and panel leads. Leave caps and knobs off.
3. Heat-set the six inserts flush with the lower ends of the lid posts. Fit the display and faders. Leave the bezel off and the wired lid loose for the [first power and display checks](../Firmware/README.md#board-checks).
4. Seat the PCB on the six tray posts, USB facing the rear port. Lower the lid vertically over the encoder shafts, making sure no wires cross a post. The lid posts rest on the component side of the PCB. Tighten the six M3 × 16 screws evenly from below. Stop if the board bows.
5. Fit the bezel, keycaps, knobs and slider caps. Check the faders at both end stops, both encoder clicks, the USB plug and all twelve keys.

## Rebuilding the model

With CadQuery 2.8 and Arial available, run `python tools/enclosure.py` from the repository root, then `python tools/check_fit.py`. The generator writes the individual print parts to `production/` and the panel and assembled STEP to `tools/build/`. Inspect the result before replacing the released assembly. For Fusion, choose the [DeckAssembly folder](../tools/DeckAssembly) in Scripts and Add-Ins. It imports the board, tray, plate, lid, bezel and panel, then exports the STEP and viewport capture to `tools/build/`.

The [fit check](../tools/check_fit.py) compares the exported parts with the PCB, LED apertures, six mounting paths, control travel and both USB plug sizes. The assembled STEP uses simplified OLED envelopes and reimported with 365 valid solids. To repeat the more detailed clearance check, extract [Waveshare’s model](https://files.waveshare.com/wiki/Pico-OLED-2.23/pico-oled-2.23_3D.zip) and run `python tools/check_fit.py /path/to/pico-oled-2_23.stp`. The checker omits both socket strips. Wiring, adhesive, solder joints, post strength and print shrinkage still need a physical build.
