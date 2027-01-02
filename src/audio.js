// Sound. The song is never changed, only filtered: thinned out through a
// build-up, slammed back on the drop, and muffled while the world is gray.
// A note that is hit makes no sound of its own, and one that is missed does. The only added sounds are noise and low tones. No new music.

export class Sound {
  constructor() {
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const node = (make, set) => { const n = C[make](); for (const [k, v] of Object.entries(set)) { if (n[k]?.setValueAtTime) n[k].value = v; else n[k] = v; } return n; };
    this.thin = node('createBiquadFilter', { type: 'highpass', frequency: 12, Q: .8 }); this.thin2 = node('createBiquadFilter', { type: 'highpass', frequency: 12, Q: .6 });
    this.dull = node('createBiquadFilter', { type: 'lowpass', frequency: 20000, Q: .5 }); this.song = node('createGain', { gain: .8 }); this.extra = node('createGain', { gain: .9 }); this.level = node('createGain', { gain: 1 }); this.master = node('createGain', { gain: 1 });
    const guard = node('createDynamicsCompressor', { threshold: -2, knee: 1, ratio: 18, attack: .002, release: .12 });
    // The whammy bar sends the song through a short delay whose length swings back and forth, which bends its pitch. The beat stays where it is.
    this.dry = node('createGain', { gain: 1 }); this.wet = node('createGain', { gain: 0 }); this.bend = C.createDelay(.05); this.bend.delayTime.value = .010; const lfo = C.createOscillator(), depth = this.depth = node('createGain', { gain: 0 }); lfo.frequency.value = 6.2; lfo.connect(depth).connect(this.bend.delayTime); lfo.start();
    // Chaos makes the bottom of the music bigger and lets its top glitter: the bass gets louder and growls a little, and the highest sounds come back a
    // moment later, now from the left and now from the right. All of it together is turned down, so the song doesn't get much louder. Nothing changes its pitch.
    this.low = node('createBiquadFilter', { type: 'lowshelf', frequency: 105, gain: 0 }); this.trim = node('createGain', { gain: 1 }); this.room = node('createGain', { gain: 1 }); this.shine = node('createGain', { gain: 0 }); const top = node('createBiquadFilter', { type: 'highpass', frequency: 5200, Q: .6 }); this.song.connect(top);
    for (const [late, side, beat] of [[.031, -.9, 5.3], [.047, .9, 6.7]]) { const d = C.createDelay(.1), g = node('createGain', { gain: .5 }), p = C.createStereoPanner(), o = C.createOscillator(), a = node('createGain', { gain: .5 }); d.delayTime.value = late; p.pan.value = side; o.frequency.value = beat; o.connect(a).connect(g.gain); o.start(); top.connect(d).connect(g).connect(p).connect(this.shine); } this.shine.connect(this.trim);
    const deep = node('createBiquadFilter', { type: 'lowpass', frequency: 130, Q: .7 }), rough = C.createWaveShaper(), body = node('createBiquadFilter', { type: 'bandpass', frequency: 170, Q: .6 }); rough.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 5)); this.growl = node('createGain', { gain: 0 }); this.song.connect(deep).connect(rough).connect(body).connect(this.growl).connect(this.trim);
    this.dull.connect(this.dry).connect(this.song); this.dull.connect(this.bend).connect(this.wet).connect(this.song); this.thin.connect(this.thin2).connect(this.dull); this.song.connect(this.low).connect(this.trim).connect(this.room).connect(this.level).connect(this.master); this.extra.connect(this.master); this.master.connect(guard).connect(C.destination);
    const n = this.noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = n.getChannelData(0); let s = 9; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
    this.cut = 20000;
  }

  // Fetch one of the game's recordings and unpack it. The last song stays unpacked, so picking the one that was just heard in the list takes no time.
  fetch(name) {
    if (this.kept?.name === name) return this.kept.what; const what = this.unpack(name); if (name !== 'low-orbit') { this.kept = { name, what }; what.catch(() => { if (this.kept?.what === what) this.kept = null; }); } return what;
  }
  async unpack(name) {
    await window.DROP.file(`songs/${name}.js`); const text = atob(window.SONGS[name]), bytes = new Uint8Array(text.length); delete window.SONGS[name];
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i); return this.ctx.decodeAudioData(bytes.buffer);
  }

  // What is coming out of the speakers, and when.
  read() {
    const C = this.ctx, wall = performance.now(), stamp = C.getOutputTimestamp?.();
    if (stamp && stamp.performanceTime > 0 && Math.abs(wall - stamp.performanceTime) < 400 && stamp.contextTime > 0) return { context: stamp.contextTime, performance: stamp.performanceTime };
    return { context: C.currentTime - (C.outputLatency || C.baseLatency || 0), performance: wall };
  }

  // Play from any point in the song. Returns the sound card's time for the start of the song.
  play(wait, from = 0) {
    this.stop(); const C = this.ctx, src = this.src = C.createBufferSource(), at = C.currentTime + wait, g = this.song.gain; src.buffer = this.buffer; src.connect(this.thin); src.start(at, from); this.ease(this.thin.frequency, 12, .01); this.ease(this.thin2.frequency, 12, .01);
    g.cancelScheduledValues(0); if (from) { g.setValueAtTime(0, C.currentTime); g.setValueAtTime(0, at); g.linearRampToValueAtTime(.8, at + .5); } else g.setValueAtTime(.8, C.currentTime); return at - from;
  }
  stop() { try { this.src?.stop(); } catch { } this.src?.disconnect(); this.src = null; this.hush(); }
  ease(param, to, seconds) { const t = this.ctx.currentTime; param.cancelScheduledValues(t); param.setTargetAtTime(to, t, seconds); }

  hiss(from, to, seconds, loud, type = 'bandpass', Q = .8) {
    const C = this.ctx, t = C.currentTime, src = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); src.buffer = this.noise; src.loop = true; f.type = type; f.Q.value = Q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + seconds); src.connect(f).connect(g).connect(this.extra); src.start(t, Math.random() * 1.9); return { src, g, t, loud };
  }

  // Hold: the bass drains out and a rush of air rises until the drop.
  build(seconds) {
    if (seconds < .05 || this.rise) return; const t = this.ctx.currentTime;
    for (const [f, top] of [[this.thin.frequency, 950], [this.thin2.frequency, 620]]) { f.cancelScheduledValues(t); f.setValueAtTime(Math.max(30, f.value), t); f.exponentialRampToValueAtTime(top, t + seconds); }
    const r = this.rise = this.hiss(260, 7200, seconds, .2); r.g.gain.setValueAtTime(.0001, t); r.g.gain.exponentialRampToValueAtTime(.17, t + seconds);
  }
  hush() { const r = this.rise; if (!r) return; this.rise = null; this.ease(r.g.gain, 0, .012); r.src.stop(this.ctx.currentTime + .1); }
  slip() { this.hush(); this.ease(this.thin.frequency, 12, .05); this.ease(this.thin2.frequency, 12, .05); }

  drop(good) {
    this.hush(); const C = this.ctx, t = C.currentTime; for (const f of [this.thin.frequency, this.thin2.frequency]) { f.cancelScheduledValues(t); f.setTargetAtTime(12, t, .004); }
    if (!good) return;
    const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(36, t + .32); g.gain.setValueAtTime(.72, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.05); o.connect(g).connect(this.extra); o.start(t); o.stop(t + 1.1);
    const c = this.hiss(9000, 2600, 1.5, .2, 'highpass', .3); c.g.gain.setValueAtTime(.2, t); c.g.gain.exponentialRampToValueAtTime(.0008, t + 1.5); c.src.stop(t + 1.55);
  }

  // At most a quarter of a half step up and down. More than that makes the whole band sound seasick.
  wobble(amount) { if (Math.abs(amount - (this.wobbled || 0)) < .03 && amount) return; if (amount === this.wobbled) return; this.wobbled = amount; this.ease(this.depth.gain, .00038 * amount, .03); this.ease(this.wet.gain, amount > .05 ? 1 : 0, .02); this.ease(this.dry.gain, amount > .05 ? 0 : 1, .02); }

  // 0 is a gray, muffled world. 1 is wide open.
  open(amount) { const to = 900 * 22.3 ** (Math.min(1, amount / .7) ** 1.3); if (Math.abs(to - this.cut) / this.cut > .02) { this.cut = to; this.ease(this.dull.frequency, Math.min(20000, to), .07); } }
  dip() { const f = this.dull.frequency, t = this.ctx.currentTime; f.cancelScheduledValues(t); f.setTargetAtTime(Math.min(this.cut, 1700), t, .012); f.setTargetAtTime(this.cut, t + .11, .07); }
  // A note was missed, or a key was pressed where there is none: two dull strings that don't fit together, and a scratch, while the music ducks away
  // for a moment. A note that was hit makes no sound of its own, because the song already plays it. In a run of misses every one is quieter.
  fail(loud = 1) {
    this.dip(); const C = this.ctx, t = C.currentTime, since = t - (this.failed ?? -9); if (since < .11) return; this.failed = t; this.fails = since < .9 ? Math.min(6, (this.fails || 0) + 1) : 0; loud *= 1 - .1 * this.fails;
    const f = C.createBiquadFilter(), g = C.createGain(), low = [98, 104, 110][Math.floor(Math.random() * 3)]; f.type = 'lowpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(260, t + .11);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.30 * loud, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + .17); f.connect(g).connect(this.extra);
    for (const k of [1, 1.414, 2.06]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(low * k, t); o.frequency.exponentialRampToValueAtTime(low * k * .88, t + .16); o.connect(f); o.start(t); o.stop(t + .18); }
    const s = this.hiss(2100, 620, .05, 0, 'bandpass', 1.3); s.g.gain.setValueAtTime(.26 * loud, t); s.g.gain.exponentialRampToValueAtTime(.0005, t + .055); s.src.stop(t + .07);
  }
  // Chaos is on, or not.
  wild(on) { if (on === !!this.wilder) return; this.wilder = on; const s = on ? .18 : .05; this.ease(this.low.gain, on ? 4 : 0, s); this.ease(this.growl.gain, on ? .17 : 0, s); this.ease(this.shine.gain, on ? 1.05 : 0, s); this.ease(this.trim.gain, on ? .76 : 1, s); }
  // The music steps back for a moment, so that something big can be heard without getting too loud.
  step(back, seconds) { const g = this.room.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(back, t, .005); g.setTargetAtTime(1, t + .10, seconds / 3); }
  // A low tone that falls from one pitch to another, `wait` seconds from now.
  thud(from, to, seconds, loud, wait = 0, type = 'sine') { const C = this.ctx, t = C.currentTime + wait, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds * .5); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds); o.connect(g).connect(this.extra); o.start(t); o.stop(t + seconds + .02); }
  // Gravity goes: air rushes up, the floor drops away, and sparks crackle.
  launch() {
    const t = this.ctx.currentTime, up = this.hiss(240, 7600, .85, 0, 'bandpass', .7); up.g.gain.setValueAtTime(.02, t); up.g.gain.exponentialRampToValueAtTime(.34, t + .5); up.g.gain.exponentialRampToValueAtTime(.0006, t + 1.0); up.src.stop(t + 1.02);
    this.step(.50, .7); this.thud(165, 30, 1.35, .66); this.thud(330, 62, .5, .14, 0, 'triangle'); this.sparks(7, .42, .15);
  }
  sparks(n, seconds, loud) { const t = this.ctx.currentTime; for (let i = 0; i < n; i++) { const at = t + seconds * (i + Math.random()) / n, h = this.hiss(7000, 3600, seconds + .1, 0, 'highpass', .5); h.g.gain.setValueAtTime(0, t); h.g.gain.setValueAtTime(loud * (.4 + .6 * Math.random()), at); h.g.gain.exponentialRampToValueAtTime(.0005, at + .022); h.src.stop(at + .03); } }
  // Gravity is back: everything whistles down, louder and louder.
  sink() { const t = this.ctx.currentTime, h = this.hiss(5200, 420, .42, 0, 'bandpass', 1.6); h.g.gain.setValueAtTime(.015, t); h.g.gain.exponentialRampToValueAtTime(.20, t + .38); h.g.gain.exponentialRampToValueAtTime(.0006, t + .46); h.src.stop(t + .48); }
  // And hits the ground: one deep blow, two smaller ones when it bounces, and a lot of things that clatter.
  crash() {
    const t = this.ctx.currentTime, dust = this.hiss(2400, 180, .9, 0, 'lowpass', .5); dust.g.gain.setValueAtTime(.32, t); dust.g.gain.exponentialRampToValueAtTime(.05, t + .22); dust.g.gain.exponentialRampToValueAtTime(.0006, t + .9); dust.src.stop(t + .92); this.step(.42, .8);
    this.thud(96, 27, 1.15, .70); this.thud(190, 48, .22, .26, 0, 'triangle'); this.thud(84, 34, .42, .32, .32); this.thud(80, 36, .30, .16, .50); for (let i = 0; i < 9; i++) { const f = 130 + 300 * Math.random(); this.thud(f, f * .6, .07, .16 * (1 - i / 11), .02 + .055 * i + .05 * Math.random(), 'triangle'); }
  }
  // What the board does: it takes off, lands, gets hit, or something big goes by. A crash is the end of chaos.
  board(type, size) {
    if (type === 'crash') return this.crash();
    const t = this.ctx.currentTime, k = Math.min(1, size), wind = (from, to, seconds, loud, peak) => { const h = this.hiss(from, to, seconds, 0, 'bandpass', .9); h.g.gain.setValueAtTime(.0001, t); h.g.gain.exponentialRampToValueAtTime(loud, t + seconds * peak); h.g.gain.exponentialRampToValueAtTime(.0005, t + seconds); h.src.stop(t + seconds + .02); };
    const thud = (from, to, seconds, loud) => { const C = this.ctx, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds * .5); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds); o.connect(g).connect(this.extra); o.start(t); o.stop(t + seconds + .02); };
    if (type === 'rise') wind(260, 2400, .85, .05 + .07 * k, .55); else if (type === 'pass') wind(1700, 320, .42, .17, .3); else if (type === 'land') { thud(105, 40, .30, .20 + .26 * k); wind(900, 240, .35, .06 + .06 * k, .08); } else if (type === 'slam') { thud(92, 34, .60, .50); wind(2600, 300, .55, .15, .05); }
  }
  // A new multiplier: a short rush upwards.
  lift(mult) { const t = this.ctx.currentTime, r = this.hiss(700 * mult, 5200 + 900 * mult, .22, 0, 'bandpass', 1.1); r.g.gain.setValueAtTime(.0001, t); r.g.gain.exponentialRampToValueAtTime(.16, t + .13); r.g.gain.exponentialRampToValueAtTime(.0006, t + .30); r.src.stop(t + .32); }
  tick(perfect) { const C = this.ctx, t = C.currentTime, h = this.hiss(perfect ? 5200 : 2600, perfect ? 3000 : 1800, .05, 0, 'bandpass', 2.2); h.g.gain.setValueAtTime(perfect ? .15 : .08, t); h.g.gain.exponentialRampToValueAtTime(.0005, t + .05); h.src.stop(t + .06); }
  // Music and effects, each from 0 to 1.
  volume(music, effects) { this.ease(this.level.gain, music, .02); this.ease(this.extra.gain, .9 * effects, .02); }
}
