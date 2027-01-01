// Lets the picture tests look at a song that isn't on the setlist yet: put `-song=glass-cathedral` in the flags.
// Worlds that don't exist yet are replaced by one that does.
import { readFileSync } from 'node:fs';
export async function pick(page, flags = '') {
  const name = /song=([\w-]+)/.exec(flags)?.[1]; if (!name) return page.evaluate(() => { window.picked = window.game.song; });
  const song = JSON.parse(readFileSync(new URL(`../../songs/${name}.json`, import.meta.url)));
  await page.evaluate(song => { const { WORLDS, stage } = window.game, have = song.stops.find(s => WORLDS[s.world])?.world || 'city'; for (const s of song.stops) if (!WORLDS[s.world]) s.world = have; window.picked = song; stage.change(song); }, song);
}
