// The setlist, in the order the show is played. tools/chart.py makes the charts of the first two, and rhythm/groove.py the others.
import { tapped } from './pulse.js';
import solDeJaneiro from '../songs/sol-de-janeiro.json';
import glassCathedral from '../songs/glass-cathedral.json';
// After the Bell, made by Codex with OpenAI Sound.
import theLastPortcullis from '../songs/the-last-portcullis.json';
import theNinthToll from '../songs/the-ninth-toll.json';
import ashCircuit from '../songs/ash-circuit.json';
import theWolvesOfMay from '../songs/the-wolves-of-may.json';
import furnaceSaints from '../songs/furnace-saints.json';
import blackSailSunrise from '../songs/black-sail-sunrise.json';
import neonPerihelion from '../songs/neon-perihelion.json';
import crownOfCinders from '../songs/crown-of-cinders.json';

export const SONGS = [solDeJaneiro, glassCathedral, theLastPortcullis, theNinthToll, ashCircuit, theWolvesOfMay, furnaceSaints, blackSailSunrise, neonPerihelion, crownOfCinders].map(s => tapped(s));

// Puts a song into the maps of a theme, one after the other, and the second time around in their second palette.
export const dress = (song, worlds) => { song.stops = song.stops.map((s, i) => ({ t: s.t, world: worlds[i % worlds.length], palette: Math.floor(i / worlds.length) % 2 })); return song; };
// For looking at new maps in any song: WORLDS=hellStage,dragonPass node build.mjs --quick
if (typeof TRY_WORLDS === 'string' && TRY_WORLDS) for (const s of SONGS) dress(s, TRY_WORLDS.split(','));
