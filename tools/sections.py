#!/usr/bin/env python3
"""Shows how a recording changes from bar to bar, to help pick the drops for a recipe.

    python3 tools/sections.py songs/glass-cathedral.mp3

Each line is one bar: when it starts, how loud the bass, middle and top are, how much the music changed there
compared with the two bars before, and a mark where it clearly steps up. Listen to those places before choosing.
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np

spec = importlib.util.spec_from_file_location('chart', Path(__file__).with_name('chart.py'))
chart = importlib.util.module_from_spec(spec)
spec.loader.exec_module(chart)
librosa = chart.librosa


def main(path):
    y, _ = librosa.load(path, sr=chart.SR, mono=True)
    beats, bpm = chart.find_beats(y)
    bars = beats[chart.find_bar_phase(y, beats)::4]
    s, f = np.abs(librosa.stft(y, n_fft=2048, hop_length=441)) ** 2, librosa.fft_frequencies(sr=chart.SR, n_fft=2048)
    bands = [(30, 150), (150, 500), (500, 2000), (2000, 9000)]
    rows = np.array([10 * np.log10(s[(f >= a) & (f < b)].sum(0) + 1e-7) for a, b in bands] + [200 * np.maximum(0, np.diff(np.log1p(s), axis=1, prepend=0)).mean(0)])
    lo, hi = np.percentile(rows, 5, axis=1)[:, None], np.percentile(rows, 95, axis=1)[:, None]
    rows = np.clip((rows - lo) / (hi - lo), 0, 1.2)
    at = lambda t: int(t * chart.SR / 441)
    mean = lambda a, b: rows[:, max(0, at(a)):max(1, at(b))].mean(1)
    print(f'{len(y) / chart.SR:.1f} s, {bpm:.1f} beats a minute, {len(bars)} bars')
    long = float(np.median(np.diff(bars)))
    for i, t in enumerate(bars):
        now, before, after = mean(t, t + long), mean(t - 2 * long, t), mean(t, t + 2 * long)
        change, up = float(np.sqrt(((after - before) ** 2).mean())), float((after - before).mean())
        bar = lambda v: '#' * int(round(10 * min(1, v))) + '.' * (10 - int(round(10 * min(1, v))))
        print(f'{i:3d} {t:7.2f}  bass {bar(now[0])}  mid {bar(now[2])}  top {bar(now[3])}  hits {bar(now[4])}  change {change:.2f} {"UP" if up > .08 and change > .14 else "down" if up < -.08 and change > .14 else ""}')


main(sys.argv[1])
