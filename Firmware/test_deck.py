import importlib.util
import itertools
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

import deck


def load_firmware():
    names = ("adafruit_ssd1306", "analogio", "board", "digitalio", "neopixel_write",
             "rotaryio", "usb_cdc", "usb_hid")
    spec = importlib.util.spec_from_file_location("panel", Path(__file__).with_name("code.py"))
    panel = importlib.util.module_from_spec(spec)
    with patch.dict(sys.modules, {name: Mock() for name in names}):
        spec.loader.exec_module(panel)
    return panel


def snapshot(state="running"):
    sessions = [dict(slot="A" + str(i), id="key-" + str(i), state=state,
                     project="work", provider="Claude Code") for i in range(1, 7)]
    data = dict(sessions=sessions, preview="A3", profile="All")
    return (json.dumps(data) + "\n").encode()


class BoardTests(unittest.TestCase):
    def setUp(self):
        self.panel = load_firmware()
        self.port = Mock(connected=True)
        self.host = self.panel.Host(self.port)
        self.port.read.return_value = snapshot()
        self.host.update(0)
        self.port.read.return_value = b""
        self.keyboard, self.mouse, self.media = [
            Mock(usage_page=page, usage=usage) for page, usage in [(1, 6), (1, 2), (12, 1)]
        ]
        self.panel.usb_hid.devices = (self.keyboard, self.mouse, self.media)
        self.controls = self.panel.Controls(self.host)

    def test_expander_bits_and_bounce(self):
        self.assertEqual(deck.key_mask(0x7f, 0x7f), 0)
        for i, bit in enumerate([8, 9, 10, 11, 12, 13, 0, 1, 2, 3, 4, 5, 14, 6]):
            value = 0xffff ^ (1 << bit)
            self.assertEqual(deck.key_mask(value & 255, value >> 8), 1 << i)
        buttons = deck.Buttons()
        events = []
        for t, mask in [(0, 0), (.002, 1), (.006, 0), (.009, 1), (.017, 1),
                        (.030, 1), (.04, 0), (.065, 0)]:
            events.extend(buttons.update(mask, t))
        self.assertEqual(events, [("A1", True), ("A1", False)])

    def test_led_wiring_and_limit(self):
        # Walk the PCB from D1 to D12. Row direction alternates at each edge.
        strip = ("NEW", "A2", "A1", "A3", "A4", "STOP",
                 "REVIEW", "A6", "A5", "VOICE", "FOCUS", "PROFILE")
        for i, key in enumerate(strip):
            data = deck.pixels({key: {"state": "running"}}, None, 1 << deck.KEYS.index(key))
            expected = bytes([12, 0, 45]) if key.startswith("A") else bytes([12, 12, 12])
            self.assertEqual(data[3 * i:3 * i + 3], expected, key)
        for state in deck.STATES:
            sessions, current, _ = deck.frame(snapshot(state))
            buf = deck.pixels(sessions, current, 0xffff)
            self.assertEqual(len(buf), 36)
            self.assertLessEqual(sum(buf), 384)
            if state == "stale":
                for i, key in enumerate(strip):
                    if key.startswith("A"):
                        self.assertEqual(buf[3 * i:3 * i + 3], bytes(3))

    def test_strip_check_walks_each_pixel_and_finishes_dark(self):
        frames = []
        self.panel.neopixel_write.neopixel_write.side_effect = lambda pin, buf: frames.append(bytes(buf))
        self.panel.time = Mock()
        self.panel.check_strip(Mock())
        self.assertEqual(len(frames), 13)
        for i, frame in enumerate(frames[:-1]):
            self.assertEqual(sum(frame), 8)
            self.assertEqual(frame.index(8), i * 3)
        self.assertEqual(frames[-1], bytes(36))

    def test_serial_fragmentation_timeout_and_reconnect(self):
        self.port.write.assert_called_once_with(b"DECK 2\n")
        self.port.read.return_value = b'{}\nnull\n' + b"x" * 1500 + b"\n"
        self.host.update(3.1)
        self.assertFalse(self.host.sessions)
        for piece in (snapshot()[:50], snapshot()[50:]):
            self.port.read.return_value = piece
            self.host.update(3.2)
        self.assertEqual(self.host.preview, "A3")
        self.port.connected = False
        self.host.update(3.3)
        self.assertFalse(self.host.sessions)

    def test_all_session_keys_and_dials(self):
        for i in range(1, 7):
            self.controls.button("A" + str(i), True, 0)
            self.port.write.assert_called_with(f"PRESS A{i} key-{i}\n".encode())
        self.controls.turn(0, -1)
        self.port.write.assert_called_with(b"PREV\n")
        self.controls.button("BROWSE", True, 0)
        self.port.write.assert_called_with(b"PRESS A3 key-3\n")
        self.host.sessions["A3"]["state"] = "stale"
        self.port.write.reset_mock()
        self.controls.button("BROWSE", True, 0)
        self.port.write.assert_not_called()
        for key in ("PROFILE", "FOCUS"):
            self.controls.button(key, True, 0)
            self.port.write.assert_called_with((key + "\n").encode())
        self.controls.button("REVIEW", True, 0)
        self.assertEqual(self.controls.screen(0)[0], "6 sessions")
        self.controls.turn(1, 1)
        self.mouse.send_report.assert_called_once_with(b"\0\0\0\xff")
        self.controls.button("SCROLL", True, 0)
        self.controls.turn(1, -1)
        self.assertEqual(self.keyboard.send_report.call_args_list[0].args[0][2], 0x4b)

    def test_shortcuts_release_and_stop_requires_a_hold(self):
        key = self.keyboard.send_report
        self.controls.button("STOP", True, 0)
        self.controls.held(.5)
        self.controls.button("STOP", False, .55)
        self.controls.held(1)
        key.assert_not_called()
        self.controls.button("STOP", True, 2)
        self.controls.held(3)
        self.controls.held(4)
        self.assertEqual(key.call_count, 2)
        self.assertEqual(key.call_args_list[0].args[0][:3], b"\x01\0\x06")
        self.controls.button("NEW", True, 5)
        self.assertEqual(key.call_args_list[-2].args[0][:3], b"\x08\0\x11")
        self.controls.button("VOICE", True, 6)
        self.assertEqual(key.call_args.args[0][2], 0x6d)
        self.controls.button("VOICE", False, 7)
        key.assert_called_with(bytes(8))

    def test_faders_start_silently_and_have_hysteresis(self):
        fader = deck.Fader()
        self.assertEqual(fader.update(0), 0)
        self.assertFalse(any(fader.update(n) for n in (1700, 2300) * 30))
        self.assertEqual(sum(fader.update(65535) for _ in range(48)), 16)
        self.assertEqual(sum(fader.update(0) for _ in range(48)), -16)
        for i, step, usage in [(0, 1, 233), (0, -1, 234), (1, 1, 111), (1, -1, 112)]:
            self.controls.slide(i, step, 0)
            calls = self.media.send_report.call_args_list
            self.assertEqual(calls[-2].args[0], bytes([usage, 0]))
            self.assertEqual(calls[-1].args[0], bytes(2))

    def test_run_loop_with_switch_press_and_usb_loss(self):
        fw = self.panel
        bus = fw.board.I2C.return_value
        fw.usb_cdc.data = self.port
        fw.analogio.AnalogIn.return_value.value = 30000
        fw.rotaryio.IncrementalEncoder.return_value.position = 0
        fw.time = Mock(monotonic=Mock(side_effect=iter(i / 100 for i in range(60))))
        self.port.read.side_effect = itertools.chain([snapshot()], itertools.repeat(b""))

        def read(address, register, target):
            n = bus.writeto_then_readfrom.call_count
            self.assertEqual((address, register), (32, b"\x12"))
            target[:] = b"\x7f\x7e" if 6 <= n <= 14 else b"\x7f\x7f"
            if n == 25:
                self.port.connected = False
        bus.writeto_then_readfrom.side_effect = read
        with self.assertRaises(StopIteration):
            fw.run()
        self.port.write.assert_any_call(b"PRESS A1 key-1\n")
        bus.writeto.assert_any_call(32, b"\x00\x7f\x7f")
        bus.writeto.assert_any_call(32, b"\x0c\x7f\x7f")
        fw.adafruit_ssd1306.SSD1306_I2C.assert_called_once_with(128, 32, bus, addr=60)
        writes = fw.neopixel_write.neopixel_write.call_args_list
        self.assertTrue(any(sum(call.args[1]) for call in writes))
        self.assertEqual(writes[-1].args[1], bytes(36))


if __name__ == "__main__":
    unittest.main()
