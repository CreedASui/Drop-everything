// A taste of each song while it's highlighted in the list. It starts on one of the song's drops and repeats without a gap.

// Which part to play: 32 beats from the second drop on, or fewer if the song ends before that.
export function taste(song, want = 32) {
  const t = (song.drops[1] || song.drops[0]).t, near = song.beats.reduce((a, b, i) => Math.abs(b - t) < Math.abs(song.beats[a] - t) ? i : a, 0), last = Math.min(song.beats.length - 1, near + want), from = Math.min(near, last - 4);
  return { offset: song.beats[from], seconds: song.beats[last] - song.beats[from], beats: last - from };
}

// make(song) returns something with show, hide and dispose. quiet(true) is called before a song plays, and quiet(false) when none does any more.
export function previews(make, quiet, wait = 450) {
  let asked = null, playing = null, timer;
  const stop = () => { const was = playing; playing = null; if (was) { was.hide(); setTimeout(() => was.dispose(), 400); } return !!was; };
  return {
    want(song) {
      if (song === asked) return; asked = song; clearTimeout(timer); const was = stop(); if (!song) { if (was) quiet(false); return; }
      timer = setTimeout(() => { quiet(true); playing = make(song); playing.show(); }, wait);
    },
  };
}
