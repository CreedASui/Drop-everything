#!/usr/bin/env python3
"""Turn a finished recording into a playable chart.

    python3 tools/chart.py songs/recipes/sol-de-janeiro.json

Needs Python with librosa and ffmpeg. Nothing here ships with the game.

The recipe holds the musical decisions a person should make: where the drops
are, and which world each one opens. Everything else comes from the audio. If
the song has a matching backing track, the melody is isolated by subtracting
it, so the notes follow the tune instead of the drums.
"""
import json
import sys
from pathlib import Path

import librosa
import numpy as np
from scipy.signal import savgol_filter

SR, HOP = 22050, 128
LEVELS = {  # shortest gap between notes, how picky to be, longest silence, space between held notes
    'easy': dict(gap=.44, floor=.42, fill=2.0, apart=5),
    'normal': dict(gap=.25, floor=.26, fill=1.2, apart=4),
    'hard': dict(gap=.125, floor=.10, fill=.62, apart=5),
    'expert': dict(gap=.085, floor=.04, fill=.5, apart=5),
}
REST_BEFORE, REST_AFTER = .40, .50


def frame(t):
    return int(round(t * SR / HOP))


def unit(x, lo=5, hi=97):
    a, b = np.percentile(x, [lo, hi])
    return np.clip((x - a) / max(b - a, 1e-9), 0, 1)


def flux(y, lo=30, hi=10000):
    """How sharply new energy arrives, every 6 ms."""
    s = np.abs(librosa.stft(y, n_fft=1024, hop_length=HOP))
    f = librosa.fft_frequencies(sr=SR, n_fft=1024)
    s = np.log1p(20 * s[(f >= lo) & (f < hi)])
    up = np.maximum(0, s[:, 3:] - np.maximum.reduce([s[:, :-3], np.roll(s[:, :-3], 1, 0), np.roll(s[:, :-3], -1, 0)]))
    return np.pad(up.mean(0), (2, 1))


def snap(t, curve, reach=.06):
    """Move a time to the sharpest attack nearby."""
    i, r = frame(t), frame(reach)
    a = max(0, i - r)
    w = curve[a:i + r + 1]
    return (a + int(np.argmax(w))) * HOP / SR if len(w) else t


def find_beats(y):
    o = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP, n_fft=1024, aggregate=np.median)
    _, b = librosa.beat.beat_track(onset_envelope=o, sr=SR, hop_length=HOP, units='time', tightness=300)
    sharp = flux(y)
    step = np.median(np.diff(b))
    snapped = np.array([snap(t, sharp, .045) for t in b])
    even = savgol_filter(snapped, 13, 2)
    while even[0] - step > .05:
        even = np.r_[even[0] - step, even]
    end = len(y) / SR
    while even[-1] + step < end:
        even = np.r_[even, even[-1] + step]
    return even, 60 / step


def find_bar_phase(y, beats):
    ch = librosa.feature.chroma_cqt(y=y, sr=SR, hop_length=512)
    at = librosa.times_like(ch, sr=SR, hop_length=512)
    v = [ch[:, (at >= a) & (at < b)].mean(1) for a, b in zip(beats, beats[1:])]
    v = [x / (np.linalg.norm(x) + 1e-9) for x in v]
    move = np.array([0] + [1 - v[i] @ v[i - 1] for i in range(1, len(v))])
    return int(np.argmax([move[p::4].mean() for p in range(4)]))


def ring(t, pitch, midi, loud):
    """How long a note keeps sounding at its own pitch, through vibrato and soft re-attacks."""
    if not np.isfinite(pitch):
        return 0
    top = loud[frame(t):frame(t + .25)]
    if not len(top):
        return 0
    i, lost = int((t + .05) * SR / 256), 0
    while i < len(midi) and lost < 7:
        same = np.isfinite(midi[i]) and abs(midi[i] - pitch) < .8
        strong = loud[min(len(loud) - 1, i * 2)] > .2 * top.max()
        lost = 0 if same and strong else lost + 1
        i += 1
    return max(0, (i - lost) * 256 / SR - t)


def melody(lead):
    """Notes of the isolated tune: start, pitch, length and weight."""
    f0, voiced, _ = librosa.pyin(lead, fmin=65, fmax=1050, sr=SR, frame_length=2048, hop_length=256)
    midi = librosa.hz_to_midi(np.where(voiced, f0, np.nan))
    sharp = flux(lead)
    sharp = sharp / np.percentile(sharp, 99)
    peaks = librosa.util.peak_pick(sharp, pre_max=9, post_max=9, pre_avg=40, post_avg=40, delta=.09, wait=12)
    marks = [(p * HOP / SR, float(sharp[p])) for p in peaks]
    # A slurred note changes pitch with no attack. Catch those as well.
    for i in range(6, len(midi) - 8):
        a, b = midi[i - 6:i - 1], midi[i + 1:i + 7]
        if np.isfinite(a).sum() > 3 and np.isfinite(b).sum() > 4:
            jump = abs(np.nanmedian(b) - np.nanmedian(a))
            t = i * 256 / SR
            if jump > .75 and np.nanstd(b) < .35 and all(abs(t - m[0]) > .085 for m in marks):
                marks.append((t, .30))
    marks.sort()
    loud = librosa.feature.rms(y=lead, frame_length=1024, hop_length=HOP)[0]
    notes = []
    for k, (t, w) in enumerate(marks):
        nxt = marks[k + 1][0] if k + 1 < len(marks) else len(lead) / SR
        p = midi[int((t + .03) * SR / 256):int((min(nxt, t + .22)) * SR / 256) + 1]
        pitch = float(np.nanmedian(p)) if np.isfinite(p).any() else np.nan
        length = ring(t, pitch, midi, loud)
        notes.append([t, pitch, length, w * (1 if np.isfinite(pitch) else .55)])
    return notes


def choose(level, tune, backing_hits, beats, drops, seconds):
    """Pick the strongest notes that leave enough time between them."""
    conf = LEVELS[level]
    pos = lambda t: np.interp(t, beats, np.arange(len(beats)))

    def on_grid(t):
        p = pos(t)
        return max(np.exp(-.5 * ((p * d - round(p * d)) / d / .05) ** 2) * v for d, v in [(1, .5), (2, .34), (4, .16)])

    blocked = lambda t: any(d['start'] - REST_BEFORE < t < d['t'] + REST_AFTER for d in drops)
    pool = [[t, p, ln, .62 * min(w, 1.2) + on_grid(t) + .12 * min(ln, 1)] for t, p, ln, w in tune
            if .6 < t < seconds - .8 and not blocked(t)]
    pool = [n for n in pool if n[3] >= conf['floor'] + .12]
    # Long notes first. They need clear space, or the player never gets to hold one.
    picked = []
    for n in sorted(pool, key=lambda n: -n[2] * (.4 + n[3])):
        if n[2] >= .62 and all(abs(n[0] - m[0]) >= conf['apart'] for m in picked):
            picked.append(n)
    held = [(n[0], n[0] + min(n[2], 2.2)) for n in picked]
    for n in sorted(pool, key=lambda n: -n[3]):
        if any(a < n[0] < b + .1 for a, b in held):
            continue
        if all(abs(n[0] - m[0]) >= conf['gap'] for m in picked):
            picked.append(n)
    picked.sort()
    # Where the tune rests, play along with the band.
    ends = [0.9] + [n[0] + min(n[2], 1.1) for n in picked]
    starts = [n[0] for n in picked] + [seconds - 1]
    for a, b in zip(ends, starts):
        if b - a < conf['fill']:
            continue
        inside = [h for h in backing_hits if a + conf['gap'] < h[0] < b - conf['gap'] and not blocked(h[0])]
        mine = []
        for t, w in sorted(inside, key=lambda h: -(h[1] + on_grid(h[0]))):
            if w + on_grid(t) > conf['floor'] + .25 and all(abs(t - m[0]) >= max(conf['gap'], .25) for m in mine):
                mine.append([t, None, 0, w])
        picked += mine
    picked.sort(key=lambda n: n[0])
    return picked


def finger(picked):
    """Give every note a lane. Higher pitch goes right, and hands keep moving."""
    times = np.array([n[0] for n in picked])
    pitch = np.array([np.nan if n[1] is None else n[1] for n in picked], float)
    want = np.full(len(picked), np.nan)
    for i, t in enumerate(times):
        if np.isfinite(pitch[i]):
            near = pitch[(np.abs(times - t) < 4.5) & np.isfinite(pitch)]
            want[i] = 4.9 * ((near < pitch[i]).mean() + .5 * (near == pitch[i]).mean()) - .45
    beat = [0, 2, 4, 1, 3]
    n_fill = 0
    for i in range(len(want)):
        if not np.isfinite(want[i]):
            want[i] = beat[n_fill % 5]
            n_fill += 1
    lanes = np.arange(5)
    cost, back = (lanes - want[0]) ** 2, []
    for i in range(1, len(picked)):
        gap = times[i] - times[i - 1]
        step = np.abs(lanes[:, None] - lanes[None, :]).astype(float)
        fast = np.clip((.42 - gap) / .3, 0, 1)
        move = .5 * np.maximum(step - 1, 0) ** 2 * (.3 + fast)
        same = np.isfinite(pitch[i]) and np.isfinite(pitch[i - 1]) and abs(pitch[i] - pitch[i - 1]) < .6
        move += (step == 0) * (.05 if same and gap > .2 else .9 + 2.5 * fast)
        total = cost[:, None] + move
        back.append(total.argmin(0))
        cost = total.min(0) + (lanes - want[i]) ** 2
    path = [int(cost.argmin())]
    for b in reversed(back):
        path.append(int(b[path[-1]]))
    return path[::-1]


def chart(level, tune, hits, beats, bars, drops, seconds):
    picked = choose(level, tune, hits, beats, drops, seconds)
    lanes = finger(picked)
    beat = np.median(np.diff(beats))
    out = []
    for i, (n, lane) in enumerate(zip(picked, lanes)):
        nxt = picked[i + 1][0] if i + 1 < len(picked) else seconds - .5
        stop = min([nxt - .13] + [d['start'] - REST_BEFORE for d in drops if d['start'] > n[0]] + [seconds - .5])
        hold = min(n[2], stop - n[0])
        out.append([round(n[0], 3), lane, round(hold, 3) if hold >= max(.42, .8 * beat) else 0])
    if level != 'easy':
        # Two hands on the biggest downbeats.
        every = 2 if level == 'normal' else 1
        for k, b in enumerate(bars):
            if k % every:
                continue
            i = min(range(len(out)), key=lambda j: abs(out[j][0] - b))
            t, lane, hold = out[i]
            gaps = [abs(out[j][0] - t) for j in (i - 1, i + 1) if 0 <= j < len(out)]
            if abs(t - b) < .05 and min(gaps) > .24 and not hold and isinstance(lane, int):
                out.append([t, (lane + 2) % 5, 0])
                out.sort()
    if level in ('hard', 'expert'):
        # Fast single notes in a run. On a guitar these can be played with the fret alone.
        at = {}
        for n in out:
            at.setdefault(n[0], []).append(n)
        times = sorted(at)
        for a, b in zip(times, times[1:]):
            if b - a <= .17 and len(at[a]) == len(at[b]) == 1 and at[a][0][1] != at[b][0][1]:
                at[b][0].append(1)
    return out


def curves(y):
    s = np.abs(librosa.stft(y, n_fft=2048, hop_length=SR // 25))
    f = librosa.fft_frequencies(sr=SR, n_fft=2048)
    band = lambda a, b: np.sqrt((s[(f >= a) & (f < b)] ** 2).sum(0))
    return dict(rate=25, **{k: [round(float(v), 2) for v in unit(band(a, b))]
                            for k, a, b in [('bass', 30, 160), ('mid', 300, 2000), ('high', 4000, 10000), ('loud', 30, 10000)]})


def build(recipe_path):
    recipe = json.loads(Path(recipe_path).read_text())
    root = Path(recipe_path).resolve().parents[2]
    y, _ = librosa.load(root / recipe['audio'], sr=SR, mono=True)
    seconds = round(len(y) / SR, 3)
    if recipe.get('backing'):
        b, _ = librosa.load(root / recipe['backing'], sr=SR, mono=True)
        n = min(len(y), len(b))
        gain = (y[:n] @ b[:n]) / (b[:n] @ b[:n])
        band, lead = gain * b[:n], y[:n] - gain * b[:n]
    else:
        lead, band = librosa.effects.hpss(y)
    beats, bpm = find_beats(y)
    bars = beats[find_bar_phase(y, beats)::4]
    sharp = flux(y)
    drops = []
    for near in recipe['drops']:
        i = int(np.argmin(np.abs(bars - near)))
        bar = float(bars[i])
        t = snap(bar, sharp, .055)  # let go when the music really hits, not on the averaged grid
        drops.append(dict(start=round(t - 4 * 60 / bpm * recipe.get('build_bars', 1), 3), t=round(t, 3)))
        print(f"drop near {near}: bar at {bar:.3f}, music hits at {t:.3f}")
    hit = flux(band)
    hit = hit / np.percentile(hit, 99)
    hits = [(p * HOP / SR, min(1., float(hit[p]))) for p in
            librosa.util.peak_pick(hit, pre_max=9, post_max=9, pre_avg=40, post_avg=40, delta=.08, wait=14)]
    thump = flux(y, 30, 170)
    thump = thump / np.percentile(thump, 99)
    kicks = [round(p * HOP / SR, 3) for p in librosa.util.peak_pick(thump, pre_max=12, post_max=12, pre_avg=60, post_avg=60, delta=.22, wait=24)]
    tune = melody(lead)
    levels = {k: chart(k, tune, hits, beats, bars, drops, seconds) for k in LEVELS}
    for k, v in levels.items():
        print(f"{k:<7}{len(v):4d} notes  {len(v) / seconds:.2f} a second  {sum(1 for n in v if n[2])} holds")
    song = dict(title=recipe['title'], credit=recipe['credit'], audio=Path(recipe['audio']).name, seconds=seconds, bpm=round(bpm, 2),
                beats=[round(float(t), 3) for t in beats], bars=[round(float(t), 3) for t in bars], kicks=kicks,
                drops=drops, stops=[dict(t=0 if i == 0 else drops[i - 1]['t'], world=w, palette=p) for i, (w, p) in enumerate(recipe['worlds'])],
                env=curves(y), charts=levels)
    out = root / 'songs' / (Path(recipe_path).stem + '.json')
    out.write_text(json.dumps(song, separators=(',', ':')))
    print('wrote', out.name, out.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    build(sys.argv[1])
