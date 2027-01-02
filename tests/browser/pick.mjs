// Lets the picture tests look at a song that isn't on the setlist yet: put `-song=glass-cathedral` in the flags.
// Worlds that don't exist yet are replaced by one that does. Pictures and measurements use the speed of Expert, unless the flags say `-speed=22`. The board has five lanes, or four with `easy` or `normal` in the flags.
// `-chaos=19.5` starts chaos at that time with a full meter, `-chaos=19.5/.5` with half of one. It never starts at any other time then, so `-chaos=999` means never.
// Without the flag it starts whenever the meter is full.
// With WORLDS=hellStage,dragonPass in front of the command, the song plays in those maps instead of its own.
import { readFileSync } from 'node:fs';
export async function pick(page, flags = '') {
  const [, start, load = 1] = /chaos=([\d.]+)(?:\/([\d.]+))?/.exec(flags) || []; await page.evaluate(([start, load]) => { window.wild = start ? (judge, now) => { if (!judge.ignite) { judge.ignite = judge.fire; judge.fire = () => false; } if (now >= start && !judge.chaos) { judge.state.meter = load; judge.ignite(start); } } : () => { }; }, [+start || 0, +load]);
  const name = /song=([\w-]+?)(?=-\w+=|$)/.exec(flags)?.[1]; await page.evaluate(([v, rows]) => { window.game.stage.board(v, rows); }, [+(/speed=([\d.]+)/.exec(flags)?.[1] || 42), /easy|normal/.test(flags) ? 4 : 5]); if (!name) return page.evaluate(() => { window.picked = window.game.song; });
  const song = JSON.parse(readFileSync(new URL(`../../songs/${name}.json`, import.meta.url)));
  const maps = process.env.WORLDS?.split(','); if (maps) song.stops.forEach((s, i) => { s.world = maps[i % maps.length]; s.palette = Math.floor(i / maps.length) % 2; });
  await page.evaluate(song => { const { WORLDS, stage } = window.game, have = song.stops.find(s => WORLDS[s.world])?.world || 'city'; for (const s of song.stops) if (!WORLDS[s.world]) s.world = have; window.picked = song; stage.change(song); }, song);
}
