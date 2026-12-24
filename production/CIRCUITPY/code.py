"""Agent Deck Rev B, XIAO RP2040."""

import time

import adafruit_ssd1305
import analogio
import board
import digitalio
import neopixel_write
import rotaryio
import usb_cdc
import usb_hid

from deck import Buttons, Fader, KEYS, frame, key_mask, pixels


class PicoOLED(adafruit_ssd1305.SSD1305_I2C):
    """Waveshare Pico-OLED-2.23 with the flex facing the keys."""

    def __init__(self, bus, reset):
        # Release reset before I2CDevice probes the address, including on retry.
        reset.value = False
        time.sleep(.010)
        reset.value = True
        time.sleep(.010)
        self.ready = False
        super().__init__(128, 32, bus, addr=0x3c, col=4, external_vcc=True)

    def poweron(self):
        # The base constructor calls poweron before init_display. Keep the
        # pixels off until the contrast is set and old RAM contents are gone.
        if self.ready:
            super().poweron()

    def init_display(self):
        self.poweroff()
        self.contrast(0x3f)
        for cmd in (
            0xa1, 0xc8, 0xa6,        # segment remap, COM scan, normal video
            0xa8, 31, 0xda, 0x12,    # 32 rows, alternate COM pins
            0xd3, 0, 0x40,           # offset and start line
            0xd5, 0xf0, 0xd8, 0x05,  # panel clock and drive mode
            0xd9, 0xc2, 0xdb, 0x08,  # precharge and VCOMH
            0x20, 0, 0xa4,           # horizontal addressing, display RAM
        ):
            self.write_cmd(cmd)
        self.fill(0)
        self.show()
        self.ready = True
        self.poweron()


class Expander:
    def __init__(self, bus):
        self.bus = bus
        self.register = bytes([0x12])
        self.data = bytearray(2)
        self.ready = False

    def read(self):
        if not self.bus.try_lock():
            return None
        try:
            if not self.ready:
                self.bus.writeto(0x20, b"\x00\x7f\x7f")  # IODIRA, IODIRB
                self.bus.writeto(0x20, b"\x0c\x7f\x7f")  # GPPUA, GPPUB
                self.ready = True
            self.bus.writeto_then_readfrom(0x20, self.register, self.data)
            return key_mask(self.data[0], self.data[1])
        except OSError:
            self.ready = False
            return None
        finally:
            self.bus.unlock()


class Host:
    def __init__(self, port):
        self.port = port
        port.timeout = 0
        port.write_timeout = .025
        self.line = bytearray()
        self.next_poll = 0
        self.clear()

    def clear(self):
        self.sessions = {}
        self.preview = None
        self.profile = "All"
        self.last = None
        self.line = bytearray()

    def send(self, command):
        if self.port.connected:
            self.port.write((command + "\n").encode())

    def update(self, now):
        if not self.port.connected:
            if self.last is not None or self.line:
                self.clear()
            return
        if self.last is not None and now - self.last >= 3:
            self.clear()
        if now >= self.next_poll:
            self.send("DECK 2")
            self.next_poll = now + 1
        for char in self.port.read(512) or b"":
            if char != 10:
                if len(self.line) <= 1280:
                    self.line.append(char)
                continue
            try:
                if len(self.line) <= 1280:
                    self.sessions, self.preview, self.profile = frame(self.line)
                    self.last = now
            except (ValueError, KeyError, TypeError):
                pass
            self.line = bytearray()

    def select(self, slot):
        item = self.sessions.get(slot)
        if item and item["state"] != "stale":
            self.send("PRESS " + slot + " " + item["id"])


def device(page, usage):
    return next(d for d in usb_hid.devices if d.usage_page == page and d.usage == usage)


class Controls:
    def __init__(self, host):
        self.host = host
        self.keyboard = device(1, 6)
        self.mouse = device(1, 2)
        self.consumer = device(12, 1)
        self.voice = False
        self.stop_at = None
        self.review = False
        self.pages = False
        self.message = ""
        self.until = 0

    def flash(self, label, now):
        self.message = label
        self.until = now + 1

    def key(self, modifiers=0, code=0):
        self.keyboard.send_report(bytes([modifiers, 0, code, 0, 0, 0, 0, 0]))

    def tap(self, modifiers, code):
        self.key(modifiers, code)
        self.key(0, 0x6d if self.voice else 0)

    def button(self, name, down, now):
        if name == "VOICE":
            self.voice = down
            self.key(0, 0x6d if down else 0)  # Hold F18 for a mapped dictation shortcut.
        elif name == "STOP":
            self.stop_at = now + .8 if down else None
        elif not down:
            return
        elif name == "NEW":
            self.tap(8, 0x11)  # Command-N in the foreground app.
        elif name == "BROWSE":
            self.host.select(self.host.preview)
        elif name == "SCROLL":
            self.pages = not self.pages
            self.flash("Pages" if self.pages else "Lines", now)
        elif name == "REVIEW":
            self.review = not self.review
        elif name in ("FOCUS", "PROFILE"):
            self.host.send(name)
        else:
            self.host.select(name)

    def held(self, now):
        if self.stop_at is not None and now >= self.stop_at:
            self.stop_at = None
            self.tap(1, 6)  # Control-C once per hold.
            self.flash("Interrupt", now)

    def turn(self, dial, steps):
        for _ in range(min(abs(steps), 6)):
            if dial == 0:
                self.host.send("NEXT" if steps > 0 else "PREV")
            elif self.pages:
                self.tap(0, 0x4e if steps > 0 else 0x4b)
            else:
                self.mouse.send_report(bytes([0, 0, 0, 255 if steps > 0 else 1]))

    def slide(self, index, step, now):
        usage = (0xe9 if step > 0 else 0xea) if index == 0 else (0x6f if step > 0 else 0x70)
        self.consumer.send_report(bytes([usage, 0]))
        self.consumer.send_report(b"\x00\x00")
        self.flash(("Volume " if index == 0 else "Brightness ") + ("+" if step > 0 else "-"), now)

    def screen(self, now):
        host = self.host
        if self.stop_at is not None:
            return ("Hold STOP", "Control-C", "Foreground app")
        if self.voice:
            return ("Voice", "F18 held", "Release to end")
        if self.host.last is None:
            return ("Agent Deck", "USB offline", self.message if now < self.until else "Rev B")
        hint = self.message if now < self.until else "View " + host.profile
        if self.review:
            count = sum(s["state"] == "waiting" for s in host.sessions.values())
            return ("%d sessions" % len(host.sessions), "%d waiting" % count, hint)
        item = host.sessions.get(host.preview)
        if item:
            return (item["slot"] + " " + item["provider"], item["project"],
                    self.message if now < self.until else item["state"].upper() + " " + host.profile.split()[0])
        return ("Agent Deck", "No sessions", hint)


def check_strip(data):
    # One dim green pixel at a time, in daisy-chain order D1 to D12.
    buf = bytearray(36)
    for offset in range(0, len(buf), 3):
        buf[offset] = 8
        neopixel_write.neopixel_write(data, buf)
        time.sleep(.5)
        buf[offset] = 0
    neopixel_write.neopixel_write(data, buf)


def run():
    data = digitalio.DigitalInOut(board.D8)
    data.switch_to_output(value=False)
    dark = bytearray(36)
    neopixel_write.neopixel_write(data, dark)
    reset = digitalio.DigitalInOut(board.D9)
    reset.switch_to_output(value=True)
    bus = board.I2C()
    expander = Expander(bus)
    if expander.read() == 1 << KEYS.index("REVIEW"):
        check_strip(data)
    buttons = Buttons()
    dials = (rotaryio.IncrementalEncoder(board.D2, board.D3, divisor=4),
             rotaryio.IncrementalEncoder(board.D6, board.D7, divisor=4))
    positions = [dial.position for dial in dials]
    inputs = (analogio.AnalogIn(board.D0), analogio.AnalogIn(board.D1))
    faders = (Fader(), Fader())
    host = Host(usb_cdc.data)
    controls = Controls(host)
    oled = None
    screen = None
    lights = dark
    next_scan = next_slide = next_display = retry_oled = 0

    while True:
        now = time.monotonic()
        try:
            host.update(now)
            if now >= next_scan:
                mask = expander.read()
                if mask is None:
                    controls.stop_at = None
                    if controls.voice:
                        controls.button("VOICE", False, now)
                    buttons = Buttons()
                    next_scan = now + .25
                else:
                    for key, down in buttons.update(mask, now):
                        controls.button(key, down, now)
                    controls.held(now)
                    next_scan = now + .004

            for i, dial in enumerate(dials):
                position = dial.position
                delta = position - positions[i]
                positions[i] = position
                if delta:
                    controls.turn(i, delta)

            if now >= next_slide:
                next_slide = now + .025
                for i, adc in enumerate(inputs):
                    step = faders[i].update(adc.value)
                    if step:
                        controls.slide(i, step, now)
        except OSError:
            # The USB endpoint may disappear between a poll and a reply.
            host.clear()
            controls.stop_at = None

        if now >= next_display:
            next_display = now + .05
            states = pixels(host.sessions, host.preview, buttons.stable) if (
                host.last is not None and buttons.raw is not None) else dark
            if lights != states:
                neopixel_write.neopixel_write(data, states)
                lights = states
            if now < retry_oled:
                continue
            lines = controls.screen(now) if expander.ready else ("Check U2", "MCP23017", "Address 0x20")
            try:
                if oled is None:
                    oled = PicoOLED(bus, reset)
                if lines != screen:
                    oled.fill(0)
                    for i, line in enumerate(lines):
                        oled.text(line[:16], 0, i * 12, 1)
                    oled.show()
                    screen = lines
            except (OSError, ValueError):
                oled = screen = None
                retry_oled = now + 1
        time.sleep(.002)


if __name__ == "__main__":
    run()
