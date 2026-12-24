"""Inputs follow SW1 through SW12, then the upper and lower encoder clicks."""

import json

KEYS = ("A1", "A2", "A3", "VOICE", "A4", "A5", "A6", "FOCUS",
        "NEW", "STOP", "REVIEW", "PROFILE", "BROWSE", "SCROLL")
# Zero-based strip offsets by switch number. SW4, SW8 and SW12 form the bottom row.
PIXELS = (2, 1, 0, 9, 3, 4, 5, 10, 8, 7, 6, 11)
# Shared across all 36 channels. The strip also draws current with every pixel off.
RGB_LIMIT = 128
STATES = {
    "idle": (0, 7, 2), "running": (0, 12, 45), "completed": (0, 38, 6),
    "waiting": (46, 16, 0), "failed": (42, 0, 0), "menu": (24, 0, 30),
    "stale": (0, 0, 0)
}


def key_mask(a, b):
    # GPIOA/B are active low. Bit 7 is never an input.
    return ~((b & 63) | ((a & 63) << 6) | ((b & 64) << 6) | ((a & 64) << 7)) & 0x3fff


class Buttons:
    def __init__(self):
        self.raw = None
        self.changed = [0] * len(KEYS)

    def update(self, mask, now):
        if self.raw is None:
            self.raw = self.stable = mask
        transitions = mask ^ self.raw
        self.raw = mask
        for i, key in enumerate(KEYS):
            bit = 1 << i
            if transitions & bit:
                self.changed[i] = now
            elif (mask ^ self.stable) & bit and now - self.changed[i] >= .02:
                self.stable ^= bit
                yield key, bool(mask & bit)


class Fader:
    def __init__(self):
        self.average = None

    def update(self, sample):
        if self.average is None:
            self.average = sample
            self.level = (sample + 2048) // 4096
            return 0
        self.average = (self.average * 3 + sample) // 4
        # The dead band prevents chatter at the boundary between two steps.
        offset = self.average - self.level * 4096
        if abs(offset) < 2800:
            return 0
        step = 1 if offset > 0 else -1
        self.level += step
        return step


def frame(line):
    data = json.loads(bytes(line).decode())
    sessions = data["sessions"]
    if not isinstance(sessions, list) or len(sessions) > 6:
        raise ValueError()
    by_slot = {}
    for item in sessions:
        slot = item["slot"]
        if slot not in ("A1", "A2", "A3", "A4", "A5", "A6") or slot in by_slot:
            raise ValueError()
        if item["state"] not in STATES:
            raise ValueError()
        for name, limit in (("id", 36), ("provider", 16), ("project", 16)):
            value = item[name]
            if not isinstance(value, str) or not 1 <= len(value) <= limit:
                raise ValueError()
            if any(ord(char) < 32 or ord(char) > 126 for char in value):
                raise ValueError()
        by_slot[slot] = item
    if data["profile"] not in ("All", "Claude Code", "Codex"):
        raise ValueError()
    preview = data["preview"]
    if (by_slot and preview not in by_slot) or (not by_slot and preview is not None):
        raise ValueError()
    return by_slot, preview, data["profile"]


def pixels(sessions, preview, pressed):
    buf = bytearray(36)
    for i, key in enumerate(KEYS[:12]):
        if key.startswith("A"):
            item = sessions.get(key)
            if not item or item["state"] == "stale":
                continue
            r, g, b = STATES[item["state"]]
            if key == preview:
                r, g, b = r + 5, g + 5, b + 5
        else:
            r, g, b = (12, 12, 12) if pressed & (1 << i) else (2, 2, 3)
        index = 3 * PIXELS[i]
        buf[index], buf[index + 1], buf[index + 2] = g, r, b
    total = sum(buf)
    if total > RGB_LIMIT:
        for i, value in enumerate(buf):
            buf[i] = value * RGB_LIMIT // total
    return buf
