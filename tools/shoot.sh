#!/bin/sh
# Renders each screenshot scene in headless Chrome at 1280x800 and saves a JPEG under screenshots/.
# Needs the dev server (node serve.ts --port 8091). Usage: tools/shoot.sh [outdir]
OUT=${1:-screenshots}
mkdir -p "$OUT"
for pair in "1-build:build" "2-quake:air" "3-almanac:almanac" "4-chronicle:end"; do
  name=${pair%%:*}; shot=${pair##*:}
  google-chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1280,800 \
    --virtual-time-budget=20000 --screenshot="$OUT/$name.png" "http://localhost:8091/?shot=$shot&seed=7" 2>/dev/null
  python3 -c "from PIL import Image; im=Image.open('$OUT/$name.png').convert('RGB'); im.save('$OUT/$name.jpg', quality=86, optimize=True)"
  rm -f "$OUT/$name.png"
done
ls -la "$OUT"
