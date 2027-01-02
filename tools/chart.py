#!/usr/bin/env python3
"""Turn a finished recording into a playable chart.

    python3 tools/chart.py songs/recipes/sol-de-janeiro.json

Needs Python with librosa, scipy, soundfile, onnxruntime and basic-pitch, plus ffmpeg. Nothing here ships with the game.

The recipe holds the musical decisions a person should make: where the drops are, which world each one opens, and
if needed other numbers for a level (see LEVELS), like `"levels": {"hard": {"floor": 0.2}}` for a soft song.
A drop goes where the band slams in, also when that is between two bars. `"bars": {"times": [...], "beats": 8}` says where
the bars of a soft beginning are, when it has a slower or freer tempo than the rest (see `own_start`).
Everything else comes from the recording:

1. The tune is isolated by subtracting the matching backing track from the full song.
2. Two detectors look for the start of every note in it. One listens for the bite of the bow or the pick. The other is
   Basic Pitch, a small open model from Spotify that recognizes pitches, so it also hears slurred notes with no bite.
3. Each note gets its pitch and the time it keeps ringing. Long notes become held lines of that length.
4. Where the tune rests, the chart follows the drums and bass.
5. Each difficulty picks the best set of notes it has room for. Expert takes all of them.
6. Higher notes go to the right, repeated notes stay in their lane, and runs move one lane at a time.

At the end it measures itself: how many notes sit on a real sound, and how much of the song has a note.
"""
import json
import logging
import os
import sys
import tempfile
import warnings
from pathlib import Path

os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
warnings.filterwarnings('ignore')
logging.disable(logging.CRITICAL)

import librosa
import numpy as np
import soundfile
from scipy.ndimage import maximum_filter1d, median_filter
from scipy.signal import savgol_filter

SR, HOP = 22050, 128          # one step is 5.8 ms
LANES = 5
LOW, HIGH = 52, 100           # the range the tune is looked for in, as MIDI notes
# gap: shortest time between two notes.  floor: how clear a sound must be to count.  hold: shortest held line.
# keep: how strongly a long note beats playing through it.  off: how welcome notes between the beats are (eighths, sixteenths).
# run: shortest time inside a very fast run, where four or more quick notes follow each other.
# over: how long a note must ring under faster ones to be held underneath them.
LEVELS = {
    'easy': dict(gap=.48, floor=.55, hold=.60, keep=3.4, off=(.30, .02), chords=0),
    'normal': dict(gap=.25, floor=.34, hold=.44, keep=3.2, off=(.80, .10), chords=2),
    'hard': dict(gap=.125, floor=.30, hold=.36, keep=3.6, off=(.95, .55), chords=1, over=.60),
    'expert': dict(gap=.080, run=.056, floor=.12, hold=.36, keep=4.2, off=(1.0, .95), chords=1, over=.42),
}
REST_BEFORE, REST_AFTER = .40, .45


def step(t):
    return int(round(t * SR / HOP))


def flux(y, lo, hi, n=1024, lag=3):
    """How sharply new energy arrives between two frequencies."""
    s = np.abs(librosa.stft(y, n_fft=n, hop_length=HOP))
    f = librosa.fft_frequencies(sr=SR, n_fft=n)
    s = np.log1p(30 * s[(f >= lo) & (f < hi)])
    before = np.maximum.reduce([s[:, :-lag], np.roll(s[:, :-lag], 1, 0), np.roll(s[:, :-lag], -1, 0)])
    x = np.pad(np.maximum(0, s[:, lag:] - before).mean(0), (lag - 1, 1))
    return x / max(np.percentile(x, 98.5), 1e-9)


def peaks(x, over, apart=7, look=7, around=45):
    """Peaks that stand out from what's around them."""
    found = []
    for i in np.flatnonzero((x == maximum_filter1d(x, 2 * look + 1)) & (x > median_filter(x, 2 * around + 1) + over)):
        if not found or i - found[-1] >= apart:
            found.append(i)
        elif x[i] > x[found[-1]]:
            found[-1] = i
    return np.array(found)


def snap(t, curve, reach):
    i, r = step(t), step(reach)
    a = max(0, i - r)
    w = curve[a:i + r + 1]
    return (a + int(np.argmax(w))) * HOP / SR if len(w) else t


# ------------------------------------------------------------------ beat and bar

def find_beats(y):
    o = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP, n_fft=1024, aggregate=np.median)
    _, b = librosa.beat.beat_track(onset_envelope=o, sr=SR, hop_length=HOP, units='time', tightness=300)
    sharp, gap = flux(y, 30, 10000), np.median(np.diff(b))
    even = savgol_filter(np.array([snap(t, sharp, .045) for t in b]), 13, 2)
    while even[0] - gap > .05:
        even = np.r_[even[0] - gap, even]
    while even[-1] + gap < len(y) / SR:
        even = np.r_[even, even[-1] + gap]
    return even, 60 / gap


def find_bar_phase(y, beats):
    ch = librosa.feature.chroma_cqt(y=y, sr=SR, hop_length=512)
    at = librosa.times_like(ch, sr=SR, hop_length=512)
    v = [ch[:, (at >= a) & (at < b)].mean(1) for a, b in zip(beats, beats[1:])]
    v = [x / (np.linalg.norm(x) + 1e-9) for x in v]
    move = np.array([0] + [1 - v[i] @ v[i - 1] for i in range(1, len(v))])
    return int(np.argmax([move[p::4].mean() for p in range(4)]))


def own_start(beats, bars, times, each):
    """A soft beginning can have its own tempo, which the beat tracker glides over. `times` are its bars, with `each` beats in every one.
    The tracked beats take over at their first bar after that."""
    gap = float(np.median(np.diff(times))) / each
    join = next(float(b) for b in bars if b > times[-1] + 2.5 * gap)
    steps = [each] * (len(times) - 1) + [max(1, round((join - times[-1]) / gap))]
    first, lead = np.concatenate([np.linspace(a, b, n, endpoint=False) for a, b, n in zip(times, [*times[1:], join], steps)]), 0
    while first[0] - gap > .05:
        first, lead = np.r_[first[0] - gap, first], lead + 1
    return np.r_[first, beats[beats > join - .01]], np.r_[first[lead % 4::4], bars[bars > join - .01]]


# ------------------------------------------------------------------ the tune

class Ear:
    """What Basic Pitch hears: how likely each pitch is to start, and to be sounding, over time."""

    def __init__(self, y):
        import basic_pitch
        from basic_pitch.inference import Model, predict
        from basic_pitch.note_creation import model_frames_to_time
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            soundfile.write(f.name, y / max(np.abs(y).max(), 1e-9) * .9, SR)
            sys.stdout.flush()
            mute, real = open(os.devnull, 'w'), sys.stdout
            sys.stdout = mute
            try:
                out, _, _ = predict(f.name, Model(str(Path(basic_pitch.__file__).parent / 'saved_models/icassp_2022/nmp.onnx')))
            finally:
                sys.stdout = real
        self.starts, self.sounds = (out[k][:, LOW - 21:HIGH - 21] for k in ('onset', 'note'))
        self.when = model_frames_to_time(len(self.starts)) - .006      # its starts come out 6 ms late on average
        self.rate = 1 / np.median(np.diff(self.when))

    def at(self, t):
        return int(np.clip(np.searchsorted(self.when, t), 0, len(self.when) - 1))


def tune(lead):
    """Every note of the tune: time, clearness, pitch, and how long it rings."""
    bite, ear = flux(lead, 180, 9000), Ear(lead)
    soft = np.interp(np.arange(len(bite)) * HOP / SR, ear.when, ear.starts.max(1))
    notes = []
    for i in peaks(bite, .07):
        sure = soft[max(0, i - 6):i + 7].max()
        if bite[i] > .30 or sure > .25:
            notes.append([i * HOP / SR, min(1.2, .75 * bite[i] + .45 * sure)])
    bites = np.array([n[0] for n in notes])
    for i in peaks(soft, .16, 10, 8):                                  # slurred notes change pitch without a bite
        t = i * HOP / SR
        if soft[i] > .30 and np.min(np.abs(bites - t)) > .045:
            notes.append([t, .25 + .5 * soft[i]])
    notes.sort()

    # A few likely pitches for each note, then the smoothest line through them.
    likely = []
    for k, (t, _) in enumerate(notes):
        end = min(t + .09, notes[k + 1][0] if k + 1 < len(notes) else t + .09)
        a, b = ear.at(t + .012), max(ear.at(t + .012) + 1, ear.at(end))
        score = ear.sounds[a:b].mean(0) + .8 * ear.starts[max(0, ear.at(t) - 2):ear.at(t) + 4].max(0)
        best = np.argsort(-score)[:4]
        likely.append([(int(p), float(score[p])) for p in best if score[p] > .22])
    line = [None] * len(notes)
    runs, run = [], []
    for k, c in enumerate(likely):
        if c and (not run or notes[k][0] - notes[run[-1]][0] < 2):
            run.append(k)
        elif c:
            runs.append(run)
            run = [k]
    for run in runs + [run]:
        if not run:
            continue
        cost, back = [-s for _, s in likely[run[0]]], []
        for a, b in zip(run, run[1:]):
            table = [[cost[i] + .045 * min(14, abs(p - q)) for i, (p, _) in enumerate(likely[a])] for q, _ in likely[b]]
            back.append([int(np.argmin(r)) for r in table])
            cost = [min(r) - s for r, (_, s) in zip(table, likely[b])]
        i = int(np.argmin(cost))
        for k, r in zip(reversed(run), [None] + back[::-1]):
            i = i if r is None else r[i]
            line[k] = likely[k][i][0]

    out = []
    for k, (t, w) in enumerate(notes):
        p, ring = line[k], 0
        if p is not None:
            around = ear.sounds[:, max(0, p - 1):p + 2].max(1)
            a = ear.at(t + .03)
            level = max(.16, .36 * np.median(around[a:a + 12]))
            i, quiet = a, 0
            while i < len(around) and quiet < 6:
                quiet = 0 if around[i] > level else quiet + 1
                i += 1
            ring = max(0., float(ear.when[min(i - quiet, len(ear.when) - 1)] - t))
        out.append(dict(t=t, w=w, pitch=None if p is None else p + LOW, ring=ring, kind='tune'))
    for k, n in enumerate(out):         # `alone`: how long it rings before the same pitch is played again
        again = [m['t'] - n['t'] for m in out[k + 1:k + 60] if n['pitch'] and m['pitch'] and abs(m['pitch'] - n['pitch']) <= 1 and m['w'] >= .3 and m['t'] - n['t'] > .07]
        n['alone'] = min([n['ring']] + again)
    return out


def band_hits(band):
    """Drums and bass, for where the tune rests."""
    whole, parts = flux(band, 30, 11000), [flux(band, 30, 150, 2048), flux(band, 200, 3000), flux(band, 4500, 11000)]
    return [dict(t=i * HOP / SR, w=min(1.1, .9 * float(whole[i])), pitch=None, ring=0, kind='low mid high'.split()[int(np.argmax([p[max(0, i - 3):i + 4].max() for p in parts]))]) for i in peaks(whole, .09, 14, 9)]


# ------------------------------------------------------------------ picking notes

def choose(conf, notes, hits, beats, drops, seconds):
    """The best set of taps and held lines that fits, found exactly rather than greedily."""
    where = lambda t: np.interp(t, beats, np.arange(len(beats)))

    def place(t):           # 1 on the beat, less between beats
        p = where(t)
        near = lambda d: abs(p * d - round(p * d)) / d * np.median(np.diff(beats)) < .045
        return 1. if near(1) else conf['off'][0] if near(2) else conf['off'][1]

    free = lambda t: .5 < t < seconds - .7 and not any(d['start'] - REST_BEFORE < t < d['t'] + REST_AFTER for d in drops)
    strong = [n for n in notes if n['w'] >= conf['floor'] and free(n['t'])]
    busy = sorted((n['t'] - .05, n['t'] + max(.11, n['ring'])) for n in notes if n['w'] >= max(.2, conf['floor'] * .8))
    fill = [h for h in hits if h['w'] >= max(.22, conf['floor'] * .8) and free(h['t']) and not any(a < h['t'] < b for a, b in busy)]
    pool = sorted(strong + fill, key=lambda n: n['t'])
    times = np.array([n['t'] for n in pool])
    # Four or more quick notes in a row are a real run. Fewer are one note heard twice, so those keep the usual distance.
    room, quick = np.full(len(pool), conf['gap']), [i for i, n in enumerate(pool) if n['kind'] == 'tune' and n['w'] >= .30]
    for i in range(len(quick)):
        j = i
        while j + 1 < len(quick) and times[quick[j + 1]] - times[quick[j]] < .098:
            j += 1
        if j - i >= 3:
            for k in quick[i + 1:j + 1]:
                room[k] = min(room[k], conf.get('run', conf['gap']))
    best, pick = [0.] * (len(pool) + 1), [None] * (len(pool) + 1)
    options = [[] for _ in range(len(pool) + 1)]          # held lines, listed by the first note after them
    for i, n in enumerate(pool):
        value = place(n['t']) * (.55 + .6 * min(1, n['w'])) * (1 if n['kind'] == 'tune' else .8)
        options[i + 1].append((value, i, 0))              # a tap
        if n['ring'] >= conf['hold']:
            stop = min([n['t'] + min(n['ring'], 5)] + [d['start'] - REST_BEFORE for d in drops if d['start'] > n['t']] + [seconds - .6])
            # Let the line run to the end of the sound, or only as far as the next clear note.
            for end in {stop, *[x['t'] - .11 for x in pool[i + 1:i + 40] if n['t'] + conf['hold'] + .11 <= x['t'] < stop and x['w'] >= .5]}:
                if end - n['t'] >= conf['hold']:
                    j = int(np.searchsorted(times, end + .10 - 1e-9))
                    options[max(i + 1, j)].append((value + conf['keep'] * (end - n['t']), i, end - n['t']))
    for k in range(1, len(pool) + 1):
        best[k], pick[k] = best[k - 1], None
        for value, i, long in options[k]:
            j = int(np.searchsorted(times, times[i] - room[i] + 1e-6))       # everything that leaves enough room before this one
            # A line before this note already ends early enough, because its own option was listed after it.
            if value + best[min(j, i)] > best[k]:
                best[k], pick[k] = value + best[min(j, i)], (i, long, min(j, i))
    out, k = [], len(pool)
    while k > 0:
        if pick[k] is None:
            k -= 1
            continue
        i, long, before = pick[k]
        out.append({**pool[i], 'hold': round(float(long), 3)})
        k = before
    return out[::-1]


def finger(picked, banned=0):
    """Give every note a lane. Higher goes right, the same pitch stays put, and runs move one lane at a time."""
    n = len(picked)
    t = np.array([p['t'] for p in picked])
    pitch = np.array([np.nan if p['pitch'] is None else p['pitch'] for p in picked], float)
    want = np.zeros(n)
    banned = np.zeros((n, LANES)) if isinstance(banned, int) else banned
    drums = dict(low=0, mid=2, high=3)
    for i in range(n):
        if np.isfinite(pitch[i]):
            near = pitch[(np.abs(t - t[i]) < 3.2) & np.isfinite(pitch)]
            mid, wide = np.median(near), max(7, np.percentile(near, 92) - np.percentile(near, 8))
            want[i] = np.clip(2 + (pitch[i] - mid) / wide * 4.4, -.3, 4.3)
        else:
            want[i] = drums.get(picked[i]['kind'], 2)
    lanes = np.arange(LANES)
    jump = lanes[None, :] - lanes[:, None]                 # from the lane in the row to the lane in the column
    far = np.abs(jump)
    cost, back = .5 * (lanes - want[0]) ** 2 + banned[0], []
    for i in range(1, n):
        gap = t[i] - t[i - 1] - (0 if picked[i - 1].get('under') else picked[i - 1]['hold'])
        quick = np.clip((.30 - gap) / .2, 0, 1)
        move = .22 * np.maximum(far - 1, 0) ** 2 * (.35 + 1.6 * quick)
        if np.isfinite(pitch[i]) and np.isfinite(pitch[i - 1]):
            d = pitch[i] - pitch[i - 1]
            if abs(d) < .5:
                move = move + np.where(far == 0, 0, 1.5)
            else:
                move = move + np.where(jump * np.sign(d) > 0, 0, np.where(far == 0, 1.3, 2.4))
                if abs(d) > 4:
                    move = move + np.where(jump * np.sign(d) == 1, .25, 0)
        elif picked[i]['kind'] != picked[i - 1]['kind']:
            move = move + np.where(far == 0, .8, 0)
        if gap < .125:
            move = move + np.where(far == 0, 60, 0)        # nobody can hit one button that fast
        total = cost[:, None] + move
        back.append(total.argmin(0))
        cost = total.min(0) + .30 * (lanes - want[i]) ** 2 + banned[i]
    path = [int(cost.argmin())]
    for b in reversed(back):
        path.append(int(b[path[-1]]))
    return path[::-1]


def hold_under(picked, conf, drops, seconds):
    """Long notes that keep ringing while faster ones move on become lines held underneath them, one at a time."""
    lanes, n = finger(picked), len(picked)
    if not conf.get('over'):
        return lanes
    t = np.array([p['t'] for p in picked])
    taken = [(p['t'] - .15, p['t'] + p['hold'] + .15) for p in picked if p['hold']]
    spans = []
    for i, p in enumerate(picked):
        if p['hold'] or p['w'] < .32 or p.get('alone', 0) < conf['over']:
            continue
        end = min([t[i] + min(p['alone'], 5)] + [d['start'] - REST_BEFORE for d in drops if d['start'] > t[i]] + [seconds - .6] + [a for a, _ in taken if a > t[i]])
        if end - t[i] >= conf['over'] and not any(a < t[i] < b for a, b in taken):
            spans.append((end, t[i], i))
    spans.sort()
    best, pick = [0.], []
    for k, (end, begin, i) in enumerate(spans):            # the set of lines that covers the most, with no two at once
        j = sum(1 for e in spans[:k] if e[0] + .14 <= begin)
        value = best[j] + (end - begin) * (.5 + picked[i]['w'])
        pick.append((value > best[k], j))
        best.append(max(best[k], value))
    chosen, k = [], len(spans)
    while k:
        use, j = pick[k - 1]
        if use:
            chosen.append(spans[k - 1])
        k = j if use else k - 1
    banned = np.zeros((n, LANES))
    for end, begin, i in sorted(chosen, key=lambda c: c[1]):
        banned[i] += 1e4
        banned[i, lanes[i]] = 0                            # the line keeps its lane
        banned[(t > begin) & (t < end + .13), lanes[i]] += 1e4      # and nothing else uses it meanwhile
        lanes = finger(picked, banned)
        picked[i]['hold'] = round(float(end - begin), 3)
        picked[i]['under'] = True
    return lanes


def chart(level, notes, hits, beats, bars, drops, seconds, own=None):
    conf = {**LEVELS[level], **(own or {})}
    picked = choose(conf, notes, hits, beats, drops, seconds)
    lanes = hold_under(picked, conf, drops, seconds)
    out = [[round(p['t'], 3), lane, p['hold']] for p, lane in zip(picked, lanes)]
    if conf['chords']:
        # Two notes at once on the strongest downbeats. Everywhere else, one note per sound.
        for b in bars[::conf['chords']]:
            i = min(range(len(out)), key=lambda j: abs(out[j][0] - b))
            t, lane, hold = out[i][:3]
            before, after = min([t - n[0] - n[2] for n in out[max(0, i - 12):i]] or [9]), min([n[0] - t - hold for n in out[i + 1:i + 2]] or [9])
            if abs(t - b) < .05 and not picked[i].get('under') and min(before, after) > .2 and picked[i]['w'] > .5:
                out[i].append([t, lane + 2 if lane < 3 else lane - 2, hold])
        out = [x for n in out for x in ([n[:3], n[3]] if len(n) > 3 else [n])]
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


# ------------------------------------------------------------------ the rest of the song file

def curves(y):
    s = np.abs(librosa.stft(y, n_fft=2048, hop_length=SR // 25))
    f = librosa.fft_frequencies(sr=SR, n_fft=2048)

    def unit(lo, hi):
        x = np.sqrt((s[(f >= lo) & (f < hi)] ** 2).sum(0))
        a, b = np.percentile(x, [5, 97])
        return [round(float(v), 2) for v in np.clip((x - a) / max(b - a, 1e-9), 0, 1)]
    return dict(rate=25, **{k: unit(a, b) for k, a, b in [('bass', 30, 160), ('mid', 300, 2000), ('high', 4000, 10000), ('loud', 30, 10000)]})


def measure(song, notes, band):
    """Check the finished charts against the recording."""
    drops = song['drops']
    free = lambda t: 0.6 < t < song['seconds'] - .8 and not any(d['start'] - REST_BEFORE < t < d['t'] + REST_AFTER for d in drops)
    sounds = np.array(sorted([n['t'] for n in notes] + [h['t'] for h in band]))
    clear = [n for n in notes if n['w'] >= .5 and free(n['t'])]
    report = {}
    for level, c in song['charts'].items():
        times, held = np.array(sorted({n[0] for n in c})), [(n[0], n[0] + n[2]) for n in c if n[2]]
        has = lambda t, near: np.min(np.abs(times - t)) <= near or any(a - .05 <= t <= b + .08 for a, b in held)
        beats = [b for b in song['beats'] if free(b) and np.min(np.abs(sounds - b)) < .05]
        slow = [n for n in notes if n['alone'] >= .5 and n['w'] >= .35 and free(n['t'])]
        report[level] = dict(notes=len(c), lines=len({n[0] for n in c if n[2]}), onSound=round(100 * float(np.mean([np.min(np.abs(sounds - t)) <= .02 for t in times]))),
                             beats=round(100 * float(np.mean([has(b, .05) for b in beats]))), tune=round(100 * float(np.mean([has(n['t'], .03) for n in clear]))),
                             long=round(100 * float(np.mean([any(a - .05 <= n['t'] <= b for a, b in held) for n in slow]))) if slow else 100)
    return report


def build(path):
    recipe = json.loads(Path(path).read_text())
    root = Path(path).resolve().parents[2]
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
    if recipe.get('bars'):
        beats, bars = own_start(beats, bars, recipe['bars']['times'], recipe['bars']['beats'])
    sharp, drops, usual = flux(y, 30, 10000), [], 4 * 60 / bpm
    for near in recipe['drops']:
        bar = float(bars[int(np.argmin(np.abs(bars - near)))])
        t = snap(bar if abs(bar - near) < .1 else near, sharp, .055)  # let go when the music really hits, not on the averaged grid
        own = t - float(beats[beats < t - .2][-4])                    # the last four beats before it, where the tempo is another
        drops.append(dict(start=round(t - (own if abs(own / usual - 1) > .08 else usual) * recipe.get('build_bars', 1), 3), t=round(t, 3)))
        print(f"drop near {near}: bar at {bar:.3f}, music hits at {t:.3f}, build-up from {drops[-1]['start']:.3f}")
    thump = flux(y, 30, 170)
    kicks = [round(p * HOP / SR, 3) for p in peaks(thump, .22, 24, 12, 60)]
    notes, hits = tune(lead), band_hits(band)
    levels = {k: chart(k, notes, hits, beats, bars, drops, seconds, recipe.get('levels', {}).get(k)) for k in LEVELS}      # a soft song can lower what counts as clear
    song = dict(title=recipe['title'], credit=recipe['credit'], audio=Path(recipe['audio']).name, flip=recipe.get('flip', 'hex'), seconds=seconds, bpm=round(bpm, 2),
                beats=[round(float(t), 3) for t in beats], bars=[round(float(t), 3) for t in bars], kicks=kicks,
                drops=drops, stops=[dict(t=0 if i == 0 else drops[i - 1]['t'], world=w, palette=p) for i, (w, p) in enumerate(recipe['worlds'])],
                env=curves(y), charts=levels)
    report = measure(song, notes, hits)
    print(f"{len(notes)} notes found in the tune, {len(hits)} hits in the band")
    for k, r in report.items():
        print(f"{k:<7}{r['notes']:4d} notes ({r['notes'] / seconds:.1f} a second), {r['lines']:3d} held lines | on a real sound {r['onSound']}% | beats {r['beats']}% | clear notes of the tune {r['tune']}% | long notes held {r['long']}%")
    out = root / 'songs' / (Path(path).stem + '.json')
    out.write_text(json.dumps(song, separators=(',', ':')))
    (root / 'songs' / 'checks').mkdir(exist_ok=True)
    (root / 'songs' / 'checks' / out.name).write_text(json.dumps(dict(report=report, tune=[[round(n['t'], 3), round(n['w'], 2), n['pitch'], round(n['ring'], 2)] for n in notes], band=[[round(h['t'], 3), round(h['w'], 2)] for h in hits]), separators=(',', ':')))
    print('wrote', out.name, out.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    build(sys.argv[1])
