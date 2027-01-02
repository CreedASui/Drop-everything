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
