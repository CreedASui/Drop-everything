#!/usr/bin/env python3
"""Move gates in one of the After the Bell songs or add one, and choose the notes around them again.

    python3 -B tools/gates.py neon-perihelion 121.6=119.995
    python3 -B tools/gates.py furnace-saints +172.217=oreLift,1,2.831

The time on the left finds the gate, the one on the right is where the band slams in. The build-up keeps its length, and the world
changes with the gate. A plus adds a gate, with the world behind it, its palette, and how long the build-up is. The notes come from rhythm/groove.py, which knows every attack in the mix and keeps both hands free around a
gate. Without changes it writes the same song again. The two Suno songs have their gates in songs/recipes, see tools/chart.py.
"""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'rhythm'))
import groove


def move(name, changes, more=()):
    file = root / 'songs' / f'{name}.json'
    song, source = groove.read(file), groove.read(root / 'rhythm' / 'source' / f'{name}.json')
    recipe = root / 'songs' / 'recipes' / f'{name}.json'
    before, text = {k: len(v) for k, v in song['charts'].items()}, recipe.read_text()
    for old, new in changes:
        i = min(range(len(song['drops'])), key=lambda i: abs(song['drops'][i]['t'] - old))
        gate = song['drops'][i]
        assert abs(gate['t'] - old) < .1, f'no gate at {old}'
        print(f"gate {i + 1}: {gate['t']} -> {new}")
        planned = json.loads(text)['drops'][i]
        text = text.replace(str(planned), str(new), 1)
        song['drops'][i] = dict(start=round(new - (gate['t'] - gate['start']), 3), t=new)
        song['stops'][i + 1]['t'] = new
    for at, world, palette, build in more:
        i = sum(d['t'] < at for d in song['drops'])
        print(f'new gate {i + 1} at {at}, into {world}')
        song['drops'].insert(i, dict(start=round(at - build, 3), t=at))
        song['stops'].insert(i + 1, dict(t=at, world=world, palette=palette))
        recipe_now = json.loads(text)
        recipe_now['drops'].insert(i, at)
        recipe_now['worlds'].insert(i + 1, [world, palette])
        text = json.dumps(recipe_now, indent=2, ensure_ascii=False) + '\n'
    checks = groove.generate(song, source)
    groove.save(file, song)
    groove.save(root / 'songs' / 'checks' / f'{name}.json', checks)
    recipe.write_text(text)
    for level, notes in song['charts'].items():
        r = checks['report'][level]
        print(f"{level:<7}{before[level]:4d} -> {len(notes):4d} notes | on a real sound {r['onSound']}% | beats {r['beats']}% | clear notes of the tune {r['tune']}%")


if __name__ == '__main__':
    added = [(float(t), w, int(p), float(b)) for t, (w, p, b) in ((a[1:].split('=')[0], a.split('=')[1].split(',')) for a in sys.argv[2:] if a[0] == '+')]
    move(sys.argv[1], [tuple(float(v) for v in a.split('=')) for a in sys.argv[2:] if a[0] != '+'], added)
