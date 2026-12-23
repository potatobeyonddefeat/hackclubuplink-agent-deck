import json
import time

import adafruit_ssd1306
import board
import keypad
import pwmio
import rotaryio
import usb_cdc


button = keypad.Keys((board.D0,), value_when_pressed=False, interval=0.005, debounce_threshold=4)
encoder = rotaryio.IncrementalEncoder(board.D1, board.D2, divisor=4)
led = [pwmio.PWMOut(pin, frequency=1000) for pin in (board.D6, board.D7, board.D8)]
oled = adafruit_ssd1306.SSD1306_I2C(128, 64, board.I2C(), addr=0x3C)
port = usb_cdc.data
port.timeout = 0
port.write_timeout = 0.05

colors = {
    "idle": (0, 25, 4),
    "running": (0, 60, 255),
    "waiting": (255, 90, 0),
    "failed": (255, 0, 0),
    "menu": (105, 0, 150),
    "stale": (0, 0, 0),
}


def show(session, empty="No sessions"):
    state = session["state"] if session else "stale"
    for channel, level in zip(led, colors[state]):
        channel.duty_cycle = level * 257
    oled.fill(0)
    if session:
        oled.text(session["slot"] + "  " + session["provider"], 0, 0, 1)
        oled.text(session["project"], 0, 14, 1)
        oled.text(state.upper(), 0, 28, 1, size=2)
        hint = "Turn to browse" if state == "stale" else "Press to focus"
        oled.text(hint, 0, 54, 1)
    else:
        oled.text("Agent Deck", 0, 8, 1, size=2)
        oled.text(empty, 0, 38, 1)
    oled.show()


def run():
    show(None, "Waiting for USB")
    current = None
    position = encoder.position
    line = bytearray()
    last_reply = None
    next_poll = 0
    while True:
        now = time.monotonic()
        if port.connected and now >= next_poll:
            port.write(b"DECK 1\n")
            next_poll = now + 1
        if last_reply is not None and (not port.connected or now - last_reply > 3):
            last_reply = None
            current = None
            line = bytearray()
            show(None, "Link lost")

        # Send the ID that was on screen at the press, even if a slot is reused.
        event = button.events.get()
        if event and event.pressed and current and current["state"] != "stale":
            port.write(("PRESS " + current["id"] + "\n").encode())
        new_position = encoder.position
        if new_position != position:
            if current:
                delta = new_position - position
                port.write((b"NEXT\n" if delta > 0 else b"PREV\n") * min(6, abs(delta)))
            position = new_position

        for value in port.read(256) or b"":
            if value != 10:
                if len(line) < 256:
                    line.append(value)
                continue
            try:
                session = json.loads(line.decode())
                if session is not None and (session["state"] not in colors or
                        not all(isinstance(session[k], str) for k in ("slot", "provider", "project", "id"))):
                    continue
                if session != current or last_reply is None:
                    show(session)
                current = session
                last_reply = now
            except (ValueError, KeyError, TypeError):
                pass
            finally:
                line = bytearray()
        time.sleep(0.005)


run()
