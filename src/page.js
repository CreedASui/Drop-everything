// Puts the game's page in place. Imported first, so everything else finds its elements.
import page from './page.html';
import font from '@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2';

document.body.innerHTML = `<style>@font-face{font-family:Anybody;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-stretch:50% 150%}</style>${page}`;
