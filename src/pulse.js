// Some songs count so fast that nobody would tap every beat, and lights on every one would flicker. Everything that follows the
// beat then follows every second one: the lights, the columns along the road, and the count before a gate. Gates stay on a beat.
export function tapped(song, fastest = 160) {
  if (song.bpm <= fastest) return song;
  const all = song.beats, gates = song.drops.map(d => all.reduce((a, t, i) => Math.abs(t - d.t) < Math.abs(all[a] - d.t) ? i : a, 0)), keep = []; let at = gates[0] % 2;
  for (const gate of [...gates, all.length]) {
    const odd = (gate - at) % 2, middle = at + Math.floor((gate - at) / 4) * 2;      // one longer step in the middle, where a gate would fall between two beats
    for (let i = at; i < gate; i += odd && gate !== all.length && i === middle ? 3 : 2) keep.push(all[i]);
    at = gate;
  }
  return { ...song, bpm: song.bpm / 2, beats: keep };
}
