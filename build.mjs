// Packs the whole game into one file that works from disk.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', loader: { '.mp3': 'base64' }, legalComments: 'none' });
const font = readFileSync('node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2').toString('base64');
const page = readFileSync('src/index.html', 'utf8')
  .replace('/*FONT*/', () => `@font-face{font-family:Anybody;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-stretch:50% 150%}`)
  .replace('/*GAME*/', () => out.outputFiles[0].text.replaceAll('</script', '<\\/script'));
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', page);
mkdirSync('play', { recursive: true });
rmSync('play/Drop-Everything.zip', { force: true });
execFileSync('zip', ['-9', '-q', '-j', '-X', 'play/Drop-Everything.zip', 'dist/index.html']);   // what players download
console.log(`dist/index.html ${(page.length / 1048576).toFixed(1)} MB`);
