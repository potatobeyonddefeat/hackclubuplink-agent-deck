"""Interference checks against the exported board, in the board's STEP coordinates."""

import sys
from itertools import combinations
from math import hypot

import cadquery as cq
from enclosure import DIALS, KEYS, MOUNTS, OLED, ROOT, PARTS, SLIDERS, ROOF, box, cylinder, hardware


def overlaps(a, b):
    return all(getattr(a, axis + "max") > getattr(b, axis + "min") + 1e-5
               and getattr(b, axis + "max") > getattr(a, axis + "min") + 1e-5
               for axis in "xyz")


def check(module_path=None):
    pcb = cq.importers.importStep(str(ROOT / "PCB" / "AgentDeck.step")).val()
    core = max(pcb.Solids(), key=lambda s: s.Volume())
    parts = [(name, cq.importers.importStep(str(PARTS / (name + ".step"))).val())
             for name in ("Tray", "Lid", "SwitchPlate", "Bezel")]
    for name, shape, _ in hardware():
        if not (module_path and "OLED" in name):
            parts.append((name, shape.val()))
    if module_path:
        # Waveshare's STEP has two complete 9 mm socket strips on the back.
        module = cq.importers.importStep(module_path).val()
        solids = module.Solids()
        components = [s for s in solids if s.BoundingBox().zlen <= 8]
        assert len(solids) - len(components) == 2, "Check the headers on this module revision"
        bare = cq.Compound.makeCompound(components)
        bare = bare.translate((OLED[0] - 31.5, -OLED[1], 14.85 - 2.4))
        parts.append(("Waveshare OLED", bare))
    lid = parts[1][1]
    bounds = [(name, shape, shape.BoundingBox()) for name, shape in parts]
    board_solids = [(s, s.BoundingBox()) for s in pcb.Solids()]
    errors = []

    def compare(name, a, b):
        volume = a.intersect(b).Volume()
        if volume > .0001:
            errors.append(f"{name} overlap {volume:.4f} mm³ at {b.Center()}")

    for name, part, bb in bounds:
        assert part.isValid(), name
        for solid, other in board_solids:
            if overlaps(bb, other):
                compare(name + " / board", part, solid)
    for (name, a, bb), (other, b, bounds_b) in combinations(bounds, 2):
        if overlaps(bb, bounds_b):
            compare(name + " / " + other, a, b)

    # A full rectangular envelope includes the corners of the largest allowed LED.
    for x, y in KEYS:
        led = box(x, y + 5.08, -.1, 3.3, 2.9, 1.8)
        compare("LED aperture", core, led.val())
        compare("DSA travel", lid, box(x, y, 7, 18.1, 18.1, 12).val())
    for x, y in MOUNTS:
        post = cylinder(x, y, -10.6, 8, 24).val()
        compare("M3 shaft", core, cylinder(x, y, -1, 3, 4).val())
        for s, bb in board_solids:
            if bb.xlen > 98:
                continue
            if overlaps(post.BoundingBox(), bb):
                compare("Post", post, s)
    for x, y in DIALS:
        compare("Knob down", lid, cylinder(x, y, 16.6, 16.8, 12).val())
        for offset in (-5.6, 5.6):
            slot = (cq.Workplane("XY", origin=(x, -y + offset, -1))
                    .slot2D(3.3, 1.6).extrude(4).val())
            compare("EC11E mounting slot", core, slot)
    for x in SLIDERS:
        compare("CP sweep", lid, box(x, 60, ROOF, 1.8, 66.6, 15).val())
    # The plug shoulder stops at the mouth of the XIAO receptacle.
    socket = next(s for s, bb in board_solids if abs(bb.xlen - 9) < .01
                  and abs(bb.ymax - 1.45) < .01)
    usb = socket.BoundingBox()
    for width, height in ((12, 5.3), (14, 7)):
        plug = box((usb.xmin + usb.xmax) / 2, -usb.ymax - 9,
                   (usb.zmin + usb.zmax - height) / 2, width, 18, height).val()
        for name, shape, bb in bounds:
            if overlaps(bb, plug.BoundingBox()):
                compare("USB plug / " + name, plug, shape)
        gap = min(plug.distance(s) for name, s in parts if "OLED" in name)
        print(f"{width} × {height} mm USB plug to OLED clearance: {gap:.3f} mm")
        if gap < .25:
            errors.append(f"{width} × {height} mm plug has less than 0.25 mm under the OLED")
    if errors:
        raise ValueError("\n".join(errors))
    print("No overlaps between printed parts, panel hardware and board.")
    print("12 max-size LEDs clear. Nominal R0.5 corner gap at max body",
          round(.5 - hypot(.3, .1), 3), "mm")
    print("Six M3 paths, posts, key travel, four EC11E slots, encoder presses, fader slots and USB opening clear.")


if __name__ == "__main__":
    check(*sys.argv[1:])
