#!/bin/sh
set -eu
cd "$(dirname "$0")"

board=seeeduino_xiao_rp2040
runtime=adafruit-circuitpython-$board-en_US-11.0.1.uf2
oled=https://raw.githubusercontent.com/adafruit/Adafruit_CircuitPython_SSD1305/1.4.6
framebuf=https://raw.githubusercontent.com/adafruit/Adafruit_CircuitPython_framebuf/1.6.12

mkdir -p build/CIRCUITPY/lib
curl -fsSL "https://downloads.circuitpython.org/bin/$board/en_US/$runtime" -o "build/$runtime"
echo "126fbd34245af5140fa18cc44cf48833d99cdfd901b98bfc32c1415fe97660cb  build/$runtime" | shasum -a 256 -c -
curl -fsSL https://raw.githubusercontent.com/adafruit/circuitpython/11.0.1/LICENSE -o build/CircuitPython-LICENSE.txt
curl -fsSL "$oled/adafruit_ssd1305.py" -o build/CIRCUITPY/lib/adafruit_ssd1305.py
echo "2e9427ee80a2cf8f15b239746ba279a4ef2d53ab6e1c974f102d8b9271984e36  build/CIRCUITPY/lib/adafruit_ssd1305.py" | shasum -a 256 -c -
curl -fsSL "$framebuf/adafruit_framebuf.py" -o build/CIRCUITPY/lib/adafruit_framebuf.py
curl -fsSL "$framebuf/examples/font5x8.bin" -o build/CIRCUITPY/font5x8.bin
curl -fsSL "$framebuf/examples/font5x8.bin.license" -o build/CIRCUITPY/font5x8.bin.license
curl -fsSL "$oled/LICENSE" -o build/CIRCUITPY/lib/ssd1305-LICENSE.txt
curl -fsSL "$framebuf/LICENSE" -o build/CIRCUITPY/lib/framebuf-LICENSE.txt
mkdir -p ../production/CIRCUITPY/lib
cp "build/$runtime" ../production/firmware.uf2
cp build/CircuitPython-LICENSE.txt ../production/
cp boot.py code.py deck.py build/CIRCUITPY/font5x8.bin* ../production/CIRCUITPY/
for file in adafruit_ssd1305.py ssd1305-LICENSE.txt adafruit_framebuf.py framebuf-LICENSE.txt; do
    cp "build/CIRCUITPY/lib/$file" ../production/CIRCUITPY/lib/
done
echo "Rev B is ready in production/"
