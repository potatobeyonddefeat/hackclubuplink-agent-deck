"""Rev B mechanical parts. Dimensions in mm from the PCB's rear left corner."""

from pathlib import Path
import math
import cadquery as cq

ROOT = Path(__file__).resolve().parents[1]
PARTS = ROOT / "production"
WORK = ROOT / "tools" / "build"
CENTRE = (60, 45.5)
MOUNTS = [(4.5, 4.5), (44, 4.5), (94.5, 4.5),
          (4.5, 94.5), (74.5, 94.5), (94.5, 94.5)]
KEY_X = (20, 39.05, 58.1)
KEY_Y = (30.45, 49.5, 68.55, 87.6)
KEYS = [(x, y) for y in KEY_Y for x in KEY_X]
DIALS = [(81, 40), (81, 78.1)]
SLIDERS = (105, 121)
OLED = (55, 1.5)
ACTIVE = (55, -.95)
SEAM = 2.4
ROOF = 12.8
FACE = 15.6


# The STEP uses negative Y towards the front edge.
def box(x, y, z, width, length, height, radius=0):
    shape = cq.Workplane("XY").box(width, length, height, centered=(True, True, False))
    if radius:
        shape = shape.edges("|Z").fillet(radius)
    return shape.translate((x, -y, z))


def cylinder(x, y, z, diameter, height):
    return cq.Workplane("XY", origin=(x, -y, z)).circle(diameter / 2).extrude(height)


def shell(offset, z, height):
    return box(*CENTRE, z, 140 - 2 * offset, 120 - 2 * offset, height, 11 - offset)


def usb():
    # Keep the cut open to the split line so the board can drop in vertically.
    return box(62, CENTRE[1] - 57.5, 1, 16, 13, 10.7).edges("|Y and >Z").fillet(1.7)


def tray():
    floor = -13.2
    base = shell(0, floor, SEAM - floor).faces("<Z").edges().chamfer(1.6)
    base = base.cut(shell(3.9, -10.6, 16))
    lip = shell(2.7, SEAM, 1.4).cut(shell(3.9, SEAM - 1, 4))
    base = base.union(lip).cut(usb())
    for x, y in MOUNTS:
        base = base.union(cylinder(x, y, -10.6, 8, 10.6))
        base = base.cut(cylinder(x, y, -14, 3.6, 15))
        base = base.cut(cylinder(x, y, -14, 6.7, 4.2))
    return base


def key_field(z, margin, height, radius):
    width = KEY_X[-1] - KEY_X[0]
    depth = KEY_Y[-1] - KEY_Y[0]
    return box(KEY_X[0] + width / 2, KEY_Y[0] + depth / 2, z,
               width + 2 * margin, depth + 2 * margin, height, radius)


def lid():
    top = shell(0, SEAM, FACE - SEAM).faces(">Z").edges().chamfer(1.5)
    top = top.cut(shell(2.4, SEAM - 1, ROOF - SEAM + 1)).cut(usb())
    top = top.cut(key_field(12, 10.35, 5, 3))
    for x, y in MOUNTS:
        # Inserts enter the bottom of the posts. Leave a blind relief for the screw.
        if (x, y) == (44, 4.5):
            # Bridge the rear middle post to the roof beside the display flex.
            post = cylinder(x, y, 1.6, 8, 6.6)
            post = post.union(box(x, 10.4, 4.7, 8, 13.4, 3.5))
            post = post.union(box(x, 16.9, 4.7, 8, 2.6, 8.5))
        else:
            post = cylinder(x, y, 1.6, 8, ROOF - 1.6)
        post = post.cut(cylinder(x, y, 1, 4.4, 5.3)).cut(cylinder(x, y, 6, 3.6, 1.15))
        top = top.union(post)
    for x, y in DIALS:
        top = top.cut(cylinder(x, y, 12, 8.6, 5))
    # Drop the bare module in from above. Tape the short ends to the ledges.
    top = top.cut(box(*OLED, 10, 63.8, 26.8, 7, 1.1))
    top = top.cut(box(55, 16.2, 10, 13.6, 5.6, 7, .6))
    top = top.cut(box(55, 3.5, 14.8, 68, 31.8, 2, 2.9))
    for x, side in ((23.1, -1), (86.9, 1)):
        top = top.union(box(x + side * 1.15, 1, 10.55, 2.1, 11, 2.7, .3))
        top = top.union(box(x + side * .25, 1, 9.25, 4.5, 11, 1.3, .5))

    for x in SLIDERS:
        # A CP lever is widest at the foot. The travel is measured centre to centre.
        top = top.cut(box(x, 60, 12, 3.6, 67.6, 5, .65))
        for y in (24.5, 95.5):
            top = top.cut(cylinder(x, y, 12, 2.35, 5))
        for i in range(11):
            length = 2.8 if i % 5 == 0 else 1.45
            top = top.cut(box(x - 3 - length / 2, 30 + i * 6, FACE - .4,
                              length, .6, 1, .2))
    for text, x, y, size in (("AGENT DECK", 109, 3.5, 4.4),
                             ("BROWSE", 81, 53, 2.4), ("SCROLL", 81, 91.1, 2.4),
                             ("VOL", 105, 17, 3.4),
                             ("BRT", 121, 17, 3.4)):
        letters = cq.Workplane("XY", origin=(x, -y, FACE - .45)).text(
            text, size, 1, font="Arial", kind="bold", combine=False)
        top = top.cut(letters)
    return top


def bezel():
    rim = box(55, 3.5, FACE - .61, 67.4, 31.2, .61, 2.6)
    rim = rim.cut(box(*ACTIVE, 14.5, 58.5, 16.6, 2, 1.45))
    return rim.faces(">Z").edges().fillet(.18)


def switch_plate():
    # MX flange underside at 5 mm above the top of the board.
    plate = key_field(5.095, 9.25, 1.5, 2)
    for x, y in KEYS:
        plate = plate.cut(box(x, y, 4, 14.2, 14.2, 4))
    return plate


def shaft(x, y, z, height, allowance=0):
    round_part = cylinder(x, y, z, 6 + 2 * allowance, height)
    return round_part.cut(box(x, y - 4.5 - allowance, z - .5, 10, 5, height + 1))


def knob():
    body = cylinder(0, 0, 0, 16.8, 12).faces(">Z").edges().chamfer(.8)
    grooves = [(8.5 * math.sin(i * math.pi / 18), 8.5 * math.cos(i * math.pi / 18))
               for i in range(36)]
    body = body.faces("<Z").workplane().pushPoints(grooves).circle(.5).cutBlind(-10.6)
    body = body.cut(shaft(0, 0, -1, 9.5, .12))
    return body.cut(box(0, -5, 11.5, .9, 4, 1, .25))


def slider_cap():
    body = box(0, 0, 0, 12.6, 10.2, 11, 2).faces(">Z").edges().fillet(1.6)
    body = body.cut(box(0, 0, -1, 2.1, 5.3, 10.5))
    body = body.cut(box(0, 0, 9, 1.6, 4.3, 1))
    return body.cut(box(0, 0, 10.5, 9.2, 1, 1, .45))


def save_step(part, path):
    cq.exporters.export(part, str(path))
    tidy(path)


def tidy(path):
    path.write_text("\n".join(line.rstrip() for line in path.read_text().splitlines()) + "\n")


def dsa():
    blank = (cq.Workplane("XY", origin=(0, 0, 11.1))
             .rect(18.1, 18.1).workplane(offset=7.6).rect(13.5, 13.5)
             .loft().edges("not (|X or |Y)").fillet(1.7)
             .edges(">Z").fillet(.65))
    dish = cq.Workplane("XY", origin=(0, 0, 45.7)).sphere(28)
    return blank.cut(dish).cut(box(0, 0, 10, 14.8, 14.8, 3.5, 1)).cut(
        box(0, 0, 13, 5, 5, 3.25))


def hardware():
    # Nominal envelopes for the panel hardware and fasteners.
    for i, x in enumerate(SLIDERS):
        body = box(x, 60, ROOF - 6.5, 9.4, 75, 6.5, .45)
        for y in (24.5, 95.5):
            body = body.cut(cylinder(x, y, 9, 2, 4))
            screw = cylinder(x, y, 11.6, 2, 4).union(cylinder(x, y, FACE, 3.9, 1.3))
            yield "M2", screw.cut(box(x, y, 16.4, .55, 3.2, 1)), "steel"
        for y, dxs in ((23.25, (-1.75, 1.75)), (96.75, (1.75,))):
            for dx in dxs:
                body = body.union(box(x + dx, y, 2.6, .8, .5, 3.7))
        yield "PTA6043", body, "steel"
        y = (48, 69)[i]
        yield "CP lever", box(x, y, ROOF, 1.8, 5, 15), "steel"
        yield "Slider cap", slider_cap().translate((x, -y, 18.4)), "dark"

    # Pico-OLED-2.23 without socket strips. Include the folded ribbon under
    # the PCB, which sets the height limit for the USB-C cable moulding.
    yield "Pico OLED PCB", box(*OLED, 10.85, 63, 26, 1.6, 1), "blue"
    yield "OLED glass", box(55, 1.5, 12.45, 62, 24, 2.39, .95), "glass"
    yield "OLED active area", box(*ACTIVE, 14.84, 55.02, 13.10, .01, .15), "screen"
    yield "OLED flex", box(55, 16.5, 12.45, 12.5, 4, 1.2, .35), "brass"
    yield "OLED ribbon", box(55, -1.51, 9.75, 12.51, 4.66, 1.1, .2), "brass"
    yield "OLED connector", box(54.978, 3.432, 8.85, 15.4, 5.2, 2, .2), "dark"
    yield "OLED inductor", box(77.754, -1.065, 9.5, 2.5, 3.2, 1.35, .2), "dark"
    yield "OLED driver", box(75.034, 4.233, 9.85, 2.9, 2.824, 1, .2), "dark"
    yield "OLED regulator", box(38.104, 1.983, 9.8, 3, 2.5, 1.05, .2), "dark"
    for x, y in MOUNTS:
        yield "M3 insert", cylinder(x, y, 1.6, 4.4, 4).cut(cylinder(x, y, 1, 3, 6)), "brass"
        screw = cylinder(x, y, -9.8, 3, 16).union(cylinder(x, y, -12.8, 5.5, 3))
        yield "M3", screw.faces("<Z").workplane().polygon(6, 2.9).cutBlind(-1.5), "steel"
    for x, y in DIALS:
        yield "Knob", knob().translate((x, -y, 18.1)), "dark"
    cap = dsa()
    for i, (x, y) in enumerate(KEYS):
        if i < 6:
            legend = cq.Workplane("XY", origin=(0, 0, 17)).text(
                f"A{i + 1}", 4.4, 3, font="Arial", kind="bold", combine=False)
            floor = cq.Workplane("XY", origin=(0, 0, 45.52)).sphere(28)
            key = cap.cut(legend.intersect(floor))
            yield f"A{i + 1}", key.translate((x, -y, 0)), "white"
        else:
            yield "DSA", cap.translate((x, -y, 0)), "dark"


COLORS = dict(dark="282b33", slate="414756", base="656c7b", blue="184378",
              white="f6f4ee", steel="969aa0", brass="ecb255", glass="0d1017",
              screen="1e3244")


def color(name):
    return cq.Color(COLORS[name])


def build():
    WORK.mkdir(exist_ok=True)
    PARTS.mkdir(exist_ok=True)
    board = cq.importers.importStep(str(ROOT / "PCB" / "AgentDeck.step")).val()
    assembly = cq.Assembly(name="Agent Deck")
    assembly.add(board, name="Rev B PCB", color=cq.Color("254d46"))
    panel = cq.Assembly(name="Panel")
    pieces = {"Tray": tray(), "Lid": lid(), "Bezel": bezel(), "SwitchPlate": switch_plate(),
              "Knob": knob(), "SliderCap": slider_cap()}
    for name, part in pieces.items():
        assert part.val().isValid() and len(part.solids().vals()) == 1, name
        save_step(part, PARTS / (name + ".step"))
        if name in ("Knob", "SliderCap"):
            continue
        shade = {"Tray": "base", "Lid": "slate", "SwitchPlate": "dark", "Bezel": "dark"}[name]
        assembly.add(part, name=name, color=color(shade))
    for i, (name, part, shade) in enumerate(hardware()):
        assert part.val().isValid(), name
        panel.add(part, name=f"{name} {i + 1}", color=color(shade))
    assembly.add(panel)
    panel.export(str(WORK / "Panel.step"))
    assembly.export(str(WORK / "AgentDeck.step"))
    tidy(WORK / "AgentDeck.step")


if __name__ == "__main__":
    build()
