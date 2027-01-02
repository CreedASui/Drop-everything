#!/bin/sh
# Builds the game and puts six pictures of every big ride in a world on one sheet, one ride a row. Shader errors are shown too.
#   sh tools/rides.sh out.jpg ash-circuit calderaRim [normal-speed=28]
out=$1; song=$2; world=$3; flags=${4:-normal-speed=28}; here=$(cd "$(dirname "$0")/.." && pwd); cd "$here" || exit 1; export CHROME=${CHROME:-/usr/bin/google-chrome}; node build.mjs --quick | tail -1; dir=$(mktemp -d)
sh tools/slot.sh node tests/browser/rides.mjs "$song" normal | grep " $world " | tee "$dir/rides.txt"
times=$(python3 - "$dir/rides.txt" <<'PY'
import re, sys
print(','.join(f'{float(a) + (float(b) - float(a)) * x:.2f}' for l in open(sys.argv[1]) for a, b in re.findall(r'[A-Z]{4,} ([\d.]+)-([\d.]+)', l) for x in (.04, .20, .36, .52, .68, .86)))
PY
)
sh tools/look.sh "$dir/big.jpg" "$song" "$times" "$flags" 640x360 6 | grep -v "^version\|calls"; python3 -c "
from PIL import Image
a=Image.open('$dir/big.jpg'); k=2040/a.width; a.resize((2040,int(a.height*k))).save('$out',quality=86); print('$out')"; rm -rf "$dir"
