// A silent run through the song's big moments, behind the loading screen. A graphics card finishes
// preparing things the first time it draws them. Done during play, that froze the game for half a
// second at the first drop into each world. So every world, flip and effect gets drawn here first.
import { Judge } from './judge.js';
import { Autoplay } from './autoplay.js';

const breathe = () => new Promise(next => { const t = setTimeout(next, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(next); }); });

export async function rehearse(stage, song, level, step = () => { }) {
  const judge = new Judge(song, level), auto = new Autoplay(judge), times = [.1];
  for (const d of song.drops) times.push(d.start - 3, d.start + .3, d.t - .1, d.t + .02, d.t + .25, d.t + .6, d.t + 1);
  const show = (now, dt = .05) => {
    auto.run(now); judge.advance(now);
    for (const e of judge.events.splice(0)) { if (e.type === 'hit' || e.type === 'held') stage.hit(e.lane, now, 1); if (e.type === 'drop') { stage.drop = { age: 0, good: true }; stage.go(e.index + 1, e.at); } }
    stage.render({ now, dt, judge, wall: now });
  };
  stage.reset(); stage.jump(0);
  for (let i = 0; i < times.length; i++) { show(times[i]); if (i % 3 === 2) { stage.settle(); step(i / times.length); await breathe(); } }

  // The middle of a flip is the heaviest moment. If this computer needs too long for it, draw fewer pixels from the start.
  stage.next = stage.at ? 0 : 1; stage.flipAt = song.seconds - 3; const mid = stage.flipAt + .3;
  for (let pass = 0; pass < 2; pass++) {
    stage.render({ now: mid, dt: 0, judge }); stage.settle(); const t = performance.now(), n = 3;
    for (let i = 0; i < n; i++) stage.render({ now: mid + i * .01, dt: 0, judge }); stage.settle(); const ms = (performance.now() - t) / n; stage.heaviest = ms;
    if (ms < 13 || stage.scale <= .5) break; stage.scale = Math.max(.5, stage.scale * Math.max(.55, Math.sqrt(11 / ms))); stage.resize(); await breathe();
  }
  stage.reset(); step(1);
}
