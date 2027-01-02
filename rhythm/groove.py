#!/usr/bin/env python3
"""Map retained lead attacks and the remixed rhythm section onto the playable highway.

Run as python -B groove.py --source ./source --songs ./songs --out ./build/songs.
The source contains attacks and sustained pitches verified against the final mix.
No game engine, recordings or external dependencies required.
"""
from pathlib import Path
from bisect import bisect_left as left, bisect_right as right
from statistics import median
from argparse import ArgumentParser
import json
LEVELS = ['easy', 'normal', 'hard', 'expert']


def read(f):
    return json.loads(Path(f).read_text(encoding='utf-8-sig'))


def save(f, data):
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


def near(seq, t):
    i = left(seq, t)
    return min(seq[max(0, i - 1):i + 1], key=lambda x: abs(x - t), default=-20.0)


def away(seq, t):
    return abs(near(seq, t) - t)


def pct(k, n):
    return round(100 * k / n) if n else 100


def free(d, t):
    return 0.6 < t < d['seconds'] - 0.8 and (not any((b['start'] - 0.4 < t < b['t'] + 0.45 for b in d['drops'])))


def measure(song, notes, hits):
    """Use the same coverage definition as tools/chart.py. Its inputs retain unrounded timestamps and strengths."""
    sounds = sorted((n[0] for n in notes + hits))
    active = [t for t in song['beats'] if free(song, t) and away(sounds, t) < 0.05]
    clear = [t for t, w, *_ in notes if w >= 0.5 and free(song, t)]
    slow = [t for t, w, p, r, a in notes if a >= 0.5 and w >= 0.35 and free(song, t)]
    out = {}
    for k, rows in song['charts'].items():
        times = sorted(set((n[0] for n in rows)))
        spans = [(a, a + length) for a, l, length, *_ in rows if length]

        def held(t, end):
            return any((a - 0.05 <= t <= b + end for a, b in spans))

        def cover(points, window):
            return pct(sum((away(times, t) <= window or held(t, 0.08) for t in points)), len(points))
        out[k] = dict(notes=len(rows), lines=len({a for a, b in spans}), onSound=pct(sum((away(sounds, t) <= 0.02 for t in times)), len(times)), beats=cover(active, 0.05), tune=cover(clear, 0.03), long=pct(sum((held(t, 0) for t in slow)), len(slow)))
    return out


def candidates(song, s):
    """Use the exact measured attack. Never borrow a nearby lead's pitch or duration."""
    beats = s['pulse']
    band = s['band']
    notes = s['lead']
    events = s['events']
    heads = {n[0]: n for n in notes}
    beatset = [t for t in song['beats'] if free(song, t)]
    grid = [*beats, *((a + b) * 0.5 for a, b in zip(beats, beats[1:]))]
    grid.sort()
    accent = sorted((e[0] for e in events if e[1] in ('kick', 'snare', 'tom', 'guitar', 'chord', 'bass', 'crash') and e[2] >= 0.35))
    at = {}
    priority = {'kick': 1, 'snare': 1.1, 'tom': 0.8, 'guitar': 1.05, 'chord': 1.05, 'bass': 0.85, 'hat': 0.44, 'crash': 1}
    for t, w, p, r, a in notes:
        at[round(t, 3)] = {'strength': 0.0, 'kind': 'lead'}
    for t, w in band:
        if w > 0.2:
            at.setdefault(round(t, 3), {'strength': w * 0.4, 'kind': 'band'})
    for t, k, w, p in events:
        t = round(t, 3)
        wt = priority.get(k, 0.6) * w
        if wt > at.get(t, {}).get('strength', 0):
            at[t] = {'strength': wt, 'kind': k}
    out = []
    for t, c in sorted(at.items()):
        if t < 0.49 or t > song['seconds'] - 0.65 or any((b['start'] - 0.405 < t < b['t'] + 0.465 for b in song['drops'])):
            continue
        n = heads.get(t)
        w = 0.0
        p = None
        ring = alone = 0.0
        if n:
            _, w, p, ring, alone = n
        step = near(beats, t)
        index = left(beats, step)
        c.update(t=t, p=p, w=w, ring=ring, alone=alone, beat=away(beatset, t) <= 0.0499, pulse=abs(step - t), pos=index % 16, phase=index % 4, off=away(grid, t), accent=away(accent, t), landmark=away(s['bars'], t))
        out.append(c)
    return out


def value(c, level, tempo):
    """Anchor Easy to the main pulse. Normal adds accented eighths in the slower arrangements."""
    p = c['pulse']
    q = c['off']
    metric = c['beat']
    accent = c['accent']
    w = min(1, c['w'])
    long = c['alone'] >= 0.5 and w >= 0.35
    physical = p < 0.045
    eighth = q < 0.037
    on = physical * max(0.4, 1 - 12 * p)
    attack = max(0, 1 - accent * 30)
    priority = max(c['strength'], 0.75 * attack)
    if level == 0:
        if not physical:
            return 0
        if tempo >= 146 and c['phase'] % 2:
            return 0
        if 123 < tempo < 146 and c['phase'] % 2 and (c['pos'] not in (7, 15)):
            return 0
        if 105 <= tempo <= 123 and c['pos'] in (3, 7, 11, 15):
            return 0
        return 0.9 + on * 0.75 + priority * 0.67 + 0.38 * w + 0.22 * long + (0.24 if c['phase'] == 0 else 0)
    extra = eighth and (w > 0.6 or priority > 0.55 or long)
    if 124 <= tempo < 146 and (not physical):
        extra = extra and (c['phase'] == 3 or c['phase'] == 0) and (w > 0.68 or priority > 0.68)
    if 104 < tempo < 124 and (not physical) and (c['phase'] == 1):
        extra = False
    if not (physical or metric or extra):
        return 0
    return 0.78 * on + 0.96 * physical + 2 * metric + 0.83 * priority + 0.6 * w + 0.24 * long + 0.12 * eighth


def choose(pool, level, tempo, gap):
    """Choose the highest-scoring non-overlapping set of attacks."""
    seq = []
    for c in pool:
        v = value(c, level, tempo)
        if v > 0:
            seq.append((c, v))
    times = [c['t'] for c, _ in seq]
    costs = [0.0]
    links = [None]
    for i, (c, v) in enumerate(seq):
        p = right(times, times[i] - gap + 1e-08)
        if v + costs[p] > costs[-1]:
            links.append(p)
            costs.append(v + costs[p])
        else:
            links.append(None)
            costs.append(costs[-1])
    q = []
    i = len(links) - 1
    while i:
        if links[i] is not None:
            q.append(dict(seq[i - 1][0], hold=0.0))
            i = links[i]
        else:
            i -= 1
    return q[::-1]


def sustain(song, seq, lvl):
    """Leave downbeats available. On Easy and Normal a sustained sound can replace a weak passing beat."""
    times = [c['t'] for c in seq]
    skip = set()
    release = -2
    for i, c in enumerate(seq):
        t = c['t']
        nxt = times[i + 1] if i + 1 < len(times) else song['seconds']
        if i in skip or t < release + (0.74 if lvl == 0 else 0.61) or c['w'] < 0.37 or (not c['p']):
            continue
        fence = min([song['seconds'] - 0.5] + [d['start'] - 0.405 for d in song['drops'] if d['start'] > t])
        room = min(fence - t, c['ring'], 2.25)
        length = min(room, nxt - t - 0.14)
        if length < 0.35 and i + 1 < len(seq) and (room >= nxt - t - 0.03) and (c['alone'] >= 0.42 or c['w'] >= 0.6):
            upcoming = seq[i + 1]
            if upcoming['phase'] != 0 and (upcoming['w'] < 0.8 or c['alone'] > 0.5 or c['w'] >= upcoming['w']):
                end = min(room, (times[i + 2] if i + 2 < len(seq) else song['seconds']) - t - 0.14)
                if end >= 0.35 and t + end + 0.06 >= nxt:
                    skip.add(i + 1)
                    length = end
        if length >= 0.35:
            c['hold'] = round(length, 3)
            release = t + c['hold']
    return [c for i, c in enumerate(seq) if i not in skip]


def phrases(song, s, pool, level, gap, part=0.805, goal=1.0):
    """Choose single notes and sustained lines together. Holding a lead leaves room to hear the rest of the arrangement."""
    times = [c['t'] for c in pool]
    clear = [t for t, w, *_ in s['lead'] if w >= 0.5 and free(song, t)]
    sung = [t for t, w, p, r, a in s['lead'] if a >= 0.5 and w >= 0.35 and free(song, t)]
    sounds = sorted((n[0] for n in s['lead'] + s['band'] + s['events']))
    beats = [b for b in song['beats'] if free(song, b) and away(sounds, b) < 0.05]
    tune = (1.45, 3.4)[level - 2]
    beat = (3.3, 4.45)[level - 2]
    # Hard leaves weak subdivisions out. On Expert the stronger reward for
    # melodic attacks must not turn a ringing phrase into a series of taps.
    tap_cost = (0.90, 0.54)[level - 2]
    sustain_reward = (1.7, 3.5)[level - 2]
    cost = [0.0] * (len(pool) + 1)
    choice = [None] * len(pool)
    for i in reversed(range(len(pool))):
        c = pool[i]
        t = c['t']
        cost[i] = cost[i + 1]
        w = min(1, c['w'])
        lift = max(0, 1 - c['accent'] * 28)
        b0 = left(beats, t - 0.05)
        c0 = left(clear, t - 0.03)
        s0 = left(sung, t - 0.05)
        expression = 0.43 * lift + 0.42 * c['strength'] + 0.65 * w + 0.19 * (c['off'] < 0.033) + 0.11 * (c['landmark'] < 0.04)
        main = (right(beats, t + 0.05) - b0) * beat + (right(clear, t + 0.03) - c0) * tune
        sub = right(sung, t + 0.021) - s0
        k = left(times, t + gap - 1e-08)
        tap = main + expression - tap_cost + 0.24 * sub
        if cost[k] + tap > cost[i]:
            cost[i] = cost[k] + tap
            choice[i] = (k, 0)
        if c['ring'] < 0.35 or c['w'] < 0.32 or c['p'] is None:
            continue
        stop = min(t + c['ring'], t + max(0.9, min(2.35, c['alone'])), song['seconds'] - 0.55)
        stop = min([stop] + [d['start'] - 0.41 for d in song['drops'] if t < d['start'] < stop + 0.41])
        for j in range(left(times, t + 0.474 - 1e-08), left(times, stop + 0.124) + 1):
            end = min(stop, times[j] - 0.124 if j < len(times) else stop)
            if end - t < 0.349999:
                continue
            length = round(end - t, 3)
            end = t + length
            accounted = right(clear, end + 0.079) - c0
            touched = right(beats, end + 0.079) - b0
            sustained = right(sung, end - 0.0001) - s0
            press = beat * goal * touched + tune * part * accounted + expression - 0.44 + 0.76 * sub + sustain_reward * sustained
            press += min(length, c['alone']) * 0.5 - 0.85 * max(0, length - c['alone'])
            if cost[j] + press > cost[i]:
                cost[i] = cost[j] + press
                choice[i] = (j, length)
    out = []
    j = 0
    while j < len(choice):
        if choice[j] is None:
            j += 1
        else:
            out.append(dict(pool[j], hold=choice[j][1]))
            j = choice[j][0]
    return out


def finger(seq, level):
    """Fit the local pitch contour onto five frets, penalizing large jumps while reserving held lanes."""
    times = [c['t'] for c in seq]
    wanted = []
    for i, c in enumerate(seq):
        if c['p'] is not None:
            a = [n['p'] for n in seq[left(times, c['t'] - 4):right(times, c['t'] + 4)] if n['p'] is not None]
            center = median(a)
            lo = min(a)
            hi = max(a)
            wants = 2 + 6.0 * (c['p'] - center) / max(5, hi - lo)
            wanted.append(max(0, min(4, wants)))
        else:
            wanted.append({'kick': 0, 'snare': 3, 'guitar': 2, 'bass': 1, 'chord': 3, 'crash': 4, 'hat': 3}.get(c['kind'], 2))
    states = {(0, (-1,) * 5): (0, None)}
    for i, c in enumerate(seq):
        t = c['t']
        p = seq[i - 1] if i else None
        dt = t - p['t'] if i else 9
        d = c['p'] - p['p'] if i and c['p'] and p['p'] else None
        update = {}
        weights = (0.62, 0.52, 0.46, 0.38)
        for (last, freeAt), (cost, path) in states.items():
            for lane in range(5):
                if freeAt[lane] > t + 1e-06:
                    continue
                delta = lane - last
                far = abs(delta)
                if level < 2 and dt < 1.0 and (far > 3 or (dt < 0.32 and far > 2)):
                    continue
                v = cost + weights[level] * (lane - wanted[i]) ** 2
                if i and dt < 1.6:
                    if d == 0:
                        v += 0 if far == 0 else 1.2
                    elif d is not None:
                        v += 0 if delta * d > 0 else 1.65 if far == 0 else 2.9
                    elif p['kind'] != c['kind'] and far == 0:
                        v += 0.7
                    v += max(0, far - 1) ** 2 * (0.14 + 0.43 * max(0, min(1, (0.36 - dt) / 0.225)))
                    if dt < 0.19 and (not delta):
                        v += 2.5
                block = list(freeAt)
                block[lane] = t + c['hold'] + 0.123
                key = (lane, tuple((x if x > (times[i + 1] if i + 1 < len(times) else 1000000.0) else -1 for x in block)))
                if key not in update or v < update[key][0]:
                    update[key] = (v, (lane, path))
        states = dict(sorted(update.items(), key=lambda item: item[1][0])[:16])
    out = []
    _, path = min(states.values(), key=lambda t: t[0])
    while path:
        l, path = path
        out.append(l)
    return out[::-1]


def finish(seq, level, allowed):
    """Add occasional downbeat chords. Short single-fret transitions can be tapped on Hard and Expert."""
    lanes = finger(seq, level)
    result = []
    end = [-1] * 5
    for i, (c, lane) in enumerate(zip(seq, lanes)):
        t = c['t']
        h = c['hold']
        rows = [[t, lane, h]]
        if level >= 2 and t in allowed and 0 < i < len(seq) - 1 and (c['landmark'] <= 0.042) and (c['accent'] < 0.033) and (max(end) + 0.214 < t) and (seq[i + 1]['t'] - t - h > 0.215):
            rows.append([t, lane + 2 if lane < 3 else lane - 2, h])
            rows.sort()
        if level >= 2 and len(rows) == 1 and i and (t - seq[i - 1]['t'] <= 0.19) and (lanes[i - 1] != lane) and (len(result) < 2 or result[-1][0] != result[-2][0]):
            rows[0].append(1)
        for n in rows:
            end[n[1]] = n[0] + n[2]
        result += rows
    return result


def generate(song, s, detail=None):
    """Keep the bar map and all eight transitions. Pin each three-beat count-in to the played gate accent."""
    song['bpm'] = s['bpm']
    beats = [t for t in s['pulse'] if 0 <= t < song['seconds']]
    period = 60.0 / s['bpm']
    for d in song['drops']:
        end = d['t']
        i = left(beats, near(beats, end))
        beats[i - 3:i + 1] = [end - period * k for k in (3, 2, 1, 0)]
    song['beats'] = [round(t, 3) for t in beats]
    assert all((b > a for a, b in zip(song['beats'], song['beats'][1:])))
    pool = candidates(song, s)
    tempo = s['bpm']
    # Minimum attack spacing in seconds and reward for holding the melody, for Hard and Expert.
    rates = {
        'ash-circuit': [(0.125, 0.875), (0.081, 1.059)],
        'furnace-saints': [(0.12, 0.906), (0.09, 0.95)],
        'crown-of-cinders': [(0.12, 0.785), (0.076, 0.86)],
        'neon-perihelion': [(0.12, 0.735), (0.087, 0.915)],
        'the-last-portcullis': [(0.112, 0.643), (0.077, 0.767)],
        'the-ninth-toll': [(0.12, 0.63), (0.078, 0.785)],
        'black-sail-sunrise': [(0.12, 0.729), (0.08, 0.81)],
        'the-wolves-of-may': [(0.12, 0.725), (0.078, 0.83)],
    }
    settings = [(0.39 if tempo <= 144 else 0.465, 0), (0.201 if tempo in (132, 144) else 0.218, 0), *rates[song['audio'][:-4]]]
    if detail:
        settings = detail
    song['charts'] = {}
    for l, key in enumerate(LEVELS):
        gap, under = settings[l]
        seq = sustain(song, choose(pool, l, tempo, gap), l) if l < 2 else phrases(song, s, pool, l, gap, under)
        song['charts'][key] = finish(seq, l, set(s['chordTimes']))
    band = sorted(s['band'] + [[t, w] for t, k, w, p in s['events']])
    report = measure(song, s['lead'], band)
    return {'report': report, 'tune': [[round(t, 3), round(w, 2), p, round(r, 2)] for t, w, p, r, a in s['lead']], 'band': [[round(t, 3), round(w, 2)] for t, w in band]}

if __name__ == '__main__':
    ap = ArgumentParser()
    ap.add_argument('--source', type=Path, default=Path('source'))
    ap.add_argument('--songs', type=Path, default=Path('songs'))
    ap.add_argument('--out', type=Path, default=Path('build/songs'))
    args = ap.parse_args()
    files = sorted(args.source.glob('*.json'))
    if not files:
        ap.error('Select the folder containing the eight arrangement data files with --source')
    if args.songs.resolve() == args.out.resolve():
        ap.error('Keep the source and output folders separate')
    for file in files:
        s = read(file)
        song = read(args.songs / file.name)
        checks = generate(song, s)
        save(args.out / file.name, song)
        save(args.out / 'checks' / file.name, checks)
        print(file.name, *[tuple((m[x] for x in ('notes', 'lines', 'beats', 'tune', 'long'))) for m in checks['report'].values()])
