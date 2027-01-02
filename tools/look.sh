#!/bin/sh
# Builds the game, takes pictures of a song, and puts them on one sheet. Shader errors are shown too.
#   sh tools/look.sh out.jpg ash-circuit 5,20,40.5 [hard] [960x540] [columns]
# The level can be easy, normal, hard or expert, with more flags after it: hard-calm, hard-only=3,4, hard-speed=22.
out=$1; song=$2; times=$3; flags=${4:-hard}; size=${5:-960x540}; cols=${6:-2}; dir=$(mktemp -d); here=$(cd "$(dirname "$0")/.." && pwd); cd "$here" || exit 1
export CHROME=${CHROME:-/usr/bin/google-chrome}; node build.mjs --quick > "$dir/build.log" 2>&1 || { head -12 "$dir/build.log"; exit 1; }; tail -1 "$dir/build.log"; rm "$dir/build.log"
timeout 600 sh tools/slot.sh timeout 240 node tests/browser/look.mjs "$dir" "$size" "$times" "$flags-song=$song" 2>&1 | grep -v "agent-proxy\|AudioContext\|KHR_parallel\|GL_CLOSE_PATH" | grep -A14 "ERROR\|calls\|PAGE" | grep -v "^ *[0-9]*: *$" | cut -c1-360 | head -70
python3 - "$dir" "$out" "$cols" <<'PY'
import sys, glob, os
from PIL import Image
d, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]); fs = sorted(glob.glob(d + '/*.jpg'), key=lambda f: float(os.path.basename(f)[:-4])); ims = [Image.open(f).convert('RGB') for f in fs]
if not ims: sys.exit('no pictures')
w, h = ims[0].size; cols = min(cols, len(ims)); s = Image.new('RGB', (w * cols, h * -(-len(ims) // cols))); [s.paste(im, (i % cols * w, i // cols * h)) for i, im in enumerate(ims)]; s.save(out, quality=86); print('sheet', out, s.size, 'left to right, top to bottom:', ', '.join(str(float(os.path.basename(f)[:-4])) for f in fs))
PY
rm -rf "$dir"
