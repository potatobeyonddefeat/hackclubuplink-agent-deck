# Rev B build files

These files go together. Check that the top two rows read A1–A3 and A4–A6 and that STOP is on SW10. Use the 0.91″ Waveshare 14657 with this lid. The [recessed 2.23″ display](../docs/assembly.md#larger-display) in the renders uses the same outside dimensions, with different post positions, a wider cutout and a different display controller.

| Destination | Files |
| --- | --- |
| PCB fabricator | [gerbers.zip](gerbers.zip), two copper layers, 1.6 mm FR-4. Check the twelve milled windows and four plated slots in the order preview. |
| Printer | [Tray](Tray.step), [Lid](Lid.step) and [SwitchPlate](SwitchPlate.step) once each, [Knob](Knob.step) and [SliderCap](SliderCap.step) twice each. Use millimetres. |
| XIAO boot drive | Copy [firmware.uf2](firmware.uf2) to RPI-RP2. |
| XIAO application drive | Copy the **contents** of [CIRCUITPY](CIRCUITPY/) to CIRCUITPY, then reconnect USB. Both firmware steps are required. |

[Assembled model](../CAD/AgentDeck.step) · [Parts list](../PCB/BOM.csv) · [Print orientation and wiring](../docs/assembly.md) · [Firmware setup](../Firmware/README.md)

Use the updated 3.70 × 3.70 mm LED windows. Confirm the kit against the [printable check](../PCB/docs/board-fit.pdf) before ordering. The physical build is pending.
