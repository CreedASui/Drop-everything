#!/bin/sh
# Every check a song's worlds have to pass. Takes a few minutes. Builds first. WORLDS=hellStage,dragonPass in front checks those maps in that song.
#   sh tools/check-worlds.sh ash-circuit
song=$1; here=$(cd "$(dirname "$0")/.." && pwd); cd "$here" || exit 1; export CHROME=${CHROME:-/usr/bin/google-chrome}; node build.mjs --quick | tail -1; quiet() { grep -v "agent-proxy\|GPU stall\|AudioContext"; }
eval "$(python3 - "$song" <<'PY'
import json, os, sys
s = json.load(open(f'songs/{sys.argv[1]}.json')); ends = [x['t'] for x in s['stops'][1:]] + [s['seconds']]; clear, flash = [], []
for x, e in zip(s['stops'], ends): L = e - x['t']; clear += [x['t'] + L * .42, x['t'] + L * .74]; flash += [x['t'] + .1, x['t'] + L * .6]
print(f"title='{s['title']}' clear={','.join(f'{t:.1f}' for t in clear)} flash={','.join(f'{max(0,t):.1f}' for t in flash)} worlds='{' '.join(dict.fromkeys(os.environ['WORLDS'].split(',') if os.environ.get('WORLDS') else (x['world'] for x in s['stops'])))}'")
PY
)"
echo "== colors"; sh tools/slot.sh node tests/browser/sane.mjs -song=$song 2>&1 | quiet | grep -v "^ok  "
echo "== notes stand out"; sh tools/slot.sh node tests/browser/clear.mjs $clear hard-song=$song 2>&1 | quiet
echo "== flashing (must stay under 25%)"; sh tools/slot.sh node tests/browser/flashes.mjs $flash hard-song=$song 2>&1 | quiet
echo "== cost (at most 60 objects and 600,000 triangles)"; for w in $worlds; do sh tools/slot.sh node tests/browser/cost.mjs $w song=$song 2>&1 | quiet | head -1; done
echo "== nothing prepared during the song"; sh tools/slot.sh node tests/browser/ready.mjs "$title" 2>&1 | quiet; echo "== npm test"; npm test 2>&1 | grep -E "^not ok|^# (pass|fail)"; echo "== checks done"
