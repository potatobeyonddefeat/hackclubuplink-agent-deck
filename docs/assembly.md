# Building the Rev B case

Open [AgentDeck.step](../CAD/AgentDeck.step) in Fusion to see the assembled deck. The printed shell measures 140 × 120 × 28.8 mm. The assembled height at the knobs is 43.3 mm. The six M3 screws go in from underneath.

Use the Rev B tray, lid, plate and PCB together. The fourth row of switches occupies the old centre mounting point. H5 now sits just to the right of PROFILE. The two encoder shafts line up vertically between the plate and the faders.

![Rev B tray, PCB, switches, 0.91″ OLED and lid](exploded.png)

These parts fit the 0.91″ screen. The [larger display](#larger-display) is an optional preview. The kit includes blank white caps. For the finish shown here, use lightly engraved A1–A3 and A4–A6 caps on the first two rows and six charcoal 1u DSA caps on the bottom two.

## Parts to print

Use the individual solids in [production](../production). Set the slicer to millimetres and drop each part onto the bed. The lid, switch plate and tray retain their position relative to the PCB.

| File | Count | Orientation |
| --- | ---: | --- |
| [Tray.step](../production/Tray.step) | 1 | Floor down, posts up |
| [Lid.step](../production/Lid.step) | 1 | Lettering against a smooth bed, insert posts up |
| [SwitchPlate.step](../production/SwitchPlate.step) | 1 | Flat, 1.5 mm thick |
| [Knob.step](../production/Knob.step) | 2 | Flat top down, D socket up |
| [SliderCap.step](../production/SliderCap.step) | 2 | Stripe down, lever socket up |

The lip has 0.30 mm of clearance per side. Try a short test print of one switch opening, a knob and an insert bore first. The plate has 14.2 mm square holes. Each 8 mm lid post has a 4.4 mm pilot for a nominal 5 × 4 mm insert. Check the insert supplier's pilot recommendation before heating. The dial sockets assume a 6 mm D shaft with a flat 2 mm from the axis. The knobs sit 2.5 mm above the face to leave room for the click.

## Panel hardware

- Use two [Bourns PTA6043-2015CPB103](https://www.bourns.com/docs/product-datasheets/pta.pdf) faders. Each is a single 10 kΩ linear track with 60 mm travel. The lid uses a 71 mm screw pitch and a 3.6 × 67.6 mm slot. Fasten each body to the underside with two M2 × 4 mm pan heads. Check engagement and free travel before tightening.
- The display pocket fits a [Waveshare 14657](https://www.waveshare.com/0.91inch-oled-module.htm), SSD1306, 128 × 32. The [module drawing](https://www.waveshare.com/img/devkit/LCD/0.91inch-OLED-Module/0.91inch-OLED-Module-size.jpg) gives a 36 × 12.5 mm outline. The 36.8 × 13.3 mm pocket leaves 0.4 mm per side. The viewing window is 27 × 8.6 mm. Secure the glass at the short ends with thin double-sided mounting tape, keeping adhesive off the pixels. Face the rear socket toward the faders. The model allows 0.3 mm for tape. Confirm the glass and connector depths on the actual module.
- **Wire the display by signal name.** With USB at the rear, J1 reads GND, VCC, SCL, SDA from left to right. The Waveshare pads read VCC, GND, SDA, SCL in the drawing. Connect J1 pins 1, 2, 3, 4 to those positions 2, 1, 4, 3 respectively. Check continuity with USB unplugged. Use 3.3 V. The kit display can substitute only after verifying its dimensions, address, driver and orientation.
- Use flexible leads at J1–J3. The vertical headers in the reference STEP indicate pad positions. Tall plug housings would hit the lid. Solder the leads directly to the board, strain-relieve them and route the display wires around the rear of the XIAO. Check pin 2 on each fader connector goes to the wiper. Wire the end reached at the top to 3.3 V.

## Larger display

![Optional 2.23″ display with a flush bezel](preview/assembled.png)

Unzip the [preview assembly](preview/AgentDeck-2.23-preview.zip) and open the STEP file in Fusion. It uses a simplified display model for layout. Keep the preview parts separate from the Rev B print files.

The [Waveshare Pico-OLED-2.23](https://www.waveshare.com/pico-oled-2.23.htm) has a 55.02 × 13.10 mm active area. Its board is 63 × 26 mm. The [drawing](https://files.waveshare.com/wiki/Pico-OLED-2.23/pico-oled-2_23.pdf) shows the flex cable extending another 4 mm. The original lid has only 28.1 mm behind the keys. Shifting the board, posts and controls 6.5 mm toward the front gives the display 34.6 mm while keeping the case at 140 × 120 mm.

The preview has a 63.8 × 26.8 mm opening with a separate cutout for the flex. A thin bezel sits flush with the lid, with the pixels 0.8 mm below it. A rib supports the shortened centre rear post. Both the tray and lid change, so use them as a pair.

**The stock Pico sockets collide with the deck.** I checked the [manufacturer’s STEP model](https://www.waveshare.com/wiki/Pico-OLED-2.23) with both 9 mm socket strips removed. That version cleared the board and a slim 12 × 5.3 mm USB plug. A 14 × 7 mm plug touched the display assembly. Check the actual cable, room for low-profile wiring, bezel retention and post strength on a prototype.

This module uses an SSD1305 and ships configured for SPI. It needs the I²C modification, a reset connection and driver checks before it can replace the SSD1306. Do not use the 0.91″ wiring instructions for this panel.

## Assembly order

1. Fit the surface-mount parts and reverse LEDs. Check one switch against its LED and plate opening before soldering the row. The LED lens points toward the keycap.
2. Install the plate on the switches before soldering them to the board. Solder the encoders, XIAO and panel leads. Leave caps and knobs off.
3. Heat-set the six inserts flush with the lower ends of the lid posts. Fit the display and faders. The wired lid stays loose for the first electrical checks.
4. Seat the PCB on the six tray posts, USB facing the rear port. Lower the lid vertically over the encoder shafts, making sure no wires cross a post. The lid posts rest on the component side of the PCB. Tighten the six M3 × 16 screws evenly from below. Stop if the board bows.
5. Fit the keycaps, knobs and slider caps. Check the faders at both end stops, both encoder clicks, the USB plug and all twelve keys.

## Rebuilding the model

With CadQuery 2.8 and Arial available, run `python tools/enclosure.py` from the repository root, then `python tools/check_fit.py`. The first command generates the individual parts and a temporary panel model. In Fusion's Scripts and Add-Ins dialog, choose the [DeckAssembly folder](../tools/DeckAssembly) and run it. The script creates a fresh design, imports the KiCad board, tray, plate, lid and panel, then exports the STEP and viewport capture to `tools/build/`. Inspect the result before replacing the released assembly.

The [fit check](../tools/check_fit.py) compares the exported solids, a maximum-size LED body at each window, six post paths, full key and fader sweeps, knob depression and a 14 × 7 mm USB plug. The Rev B assembly reimported with 359 valid solids, including the updated board with four 3.30 × 1.60 mm encoder slots. These checks cover nominal geometry. Wire routing, adhesive, solder joints, insert displacement and print shrinkage still need a physical build.
