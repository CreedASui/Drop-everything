"""Gives a song the worlds, palettes and flip its plan asks for, in its chart and in its recipe. Worlds that aren't named keep what they had.
    python3 tools/use-worlds.py ash-circuit pumiceBank lavaFlume --flip tread
The plan is docs/worlds/<song>.cues.json. Everything else in the chart stays exactly as it is."""
import json, sys
song, *keys = sys.argv[1:]; flip = keys[keys.index('--flip') + 1] if '--flip' in keys else None; keys = keys[:keys.index('--flip')] if flip else keys
plan = json.load(open(f'docs/worlds/{song}.cues.json'))['stops']; chart, recipe = f'songs/{song}.json', f'songs/recipes/{song}.json'
raw, raw2 = open(chart).read(), open(recipe).read(); c, r = json.loads(raw), json.loads(raw2)
for i, p in enumerate(plan):
    if p['plannedKey'] in keys: c['stops'][i]['world'], c['stops'][i]['palette'] = p['plannedKey'], p['plannedPalette']; r['worlds'][i] = [p['plannedKey'], p['plannedPalette']]
if flip: c['flip'] = r['flip'] = flip
open(chart, 'w').write(json.dumps(c, separators=(',', ':')) + ('\n' if raw.endswith('\n') else '')); open(recipe, 'w').write(json.dumps(r, indent=2) + ('\n' if raw2.endswith('\n') else ''))
print('flip', c['flip'], [(s['t'], s['world'], s['palette']) for s in c['stops']])
