#!/bin/sh
set -eu
cd "$(dirname "$0")"

board=seeeduino_xiao_rp2040
runtime=adafruit-circuitpython-$board-en_US-11.0.1.uf2
oled=https://raw.githubusercontent.com/adafruit/Adafruit_CircuitPython_SSD1306/2.12.24
framebuf=https://raw.githubusercontent.com/adafruit/Adafruit_CircuitPython_framebuf/1.6.12

case "${1:-rev-b}" in
    rev-b) source_dir=. ;;
    bench) source_dir=bench ;;
    *) echo "Use rev-b or bench" >&2; exit 1 ;;
esac

mkdir -p build/CIRCUITPY/lib
curl -fsSL "https://downloads.circuitpython.org/bin/$board/en_US/$runtime" -o "build/$runtime"
echo "126fbd34245af5140fa18cc44cf48833d99cdfd901b98bfc32c1415fe97660cb  build/$runtime" | shasum -a 256 -c -
curl -fsSL https://raw.githubusercontent.com/adafruit/circuitpython/11.0.1/LICENSE -o build/CircuitPython-LICENSE.txt
curl -fsSL "$oled/adafruit_ssd1306.py" -o build/CIRCUITPY/lib/adafruit_ssd1306.py
curl -fsSL "$framebuf/adafruit_framebuf.py" -o build/CIRCUITPY/lib/adafruit_framebuf.py
curl -fsSL "$framebuf/examples/font5x8.bin" -o build/CIRCUITPY/font5x8.bin
curl -fsSL "$framebuf/examples/font5x8.bin.license" -o build/CIRCUITPY/font5x8.bin.license
curl -fsSL "$oled/LICENSE" -o build/CIRCUITPY/lib/ssd1306-LICENSE.txt
curl -fsSL "$framebuf/LICENSE" -o build/CIRCUITPY/lib/framebuf-LICENSE.txt
cp boot.py "$source_dir/code.py" build/CIRCUITPY/
if [ "$source_dir" = . ]; then
    cp deck.py build/CIRCUITPY/
    mkdir -p ../production/CIRCUITPY/lib
    cp "build/$runtime" ../production/firmware.uf2
    cp build/CircuitPython-LICENSE.txt ../production/
    cp build/CIRCUITPY/*.py build/CIRCUITPY/font5x8.bin* ../production/CIRCUITPY/
    cp build/CIRCUITPY/lib/*.py build/CIRCUITPY/lib/*.txt ../production/CIRCUITPY/lib/
    echo "Rev B is ready in production/"
else
    echo "One-key prototype files are ready in Firmware/build/"
fi
