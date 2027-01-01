// Starts the game, after picking up the newest version if there is one.
// The folder on the player's computer never changes. Newer files are kept in the browser's own storage.
// Every file is checked against its fingerprint first, and if anything goes wrong the version that's already here runs.
(() => {
  const HERE = __HERE__, LIVE = __LIVE__;     // filled in by build.mjs. LIVE is empty in the jam build, which turns updates off.
  // Tests can turn updates off (#live=) or fetch them from this computer. No link can point anywhere else.
  const asked = new URLSearchParams(location.hash.slice(1)).get('live'), live = !LIVE ? '' : asked === '' || /^http:\/\/127\.0\.0\.1:\d+\/$/.test(asked ?? 'x') ? asked : LIVE;
  // The line of text above the bar, how full the bar is from 0 to 1, and how much that is. Without a number there's no bar, without a text there's nothing.
  const $ = id => document.getElementById(id), say = (what, part, much = '') => { if (!$('boot')) return; $('boot').hidden = !what; $('boot-what').textContent = what; $('boot-much').textContent = much; $('boot-bar').hidden = part === undefined; $('boot-bar').firstElementChild.style.transform = `scaleX(${part || 0})`; };

  const open = () => new Promise((ok, no) => { const r = indexedDB.open('drop-everything', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const ask = async (mode, act) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('files', mode), r = act(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
  const get = key => ask('readonly', s => s.get(key)).catch(() => undefined), put = (key, value) => ask('readwrite', s => s.put(value, key));
  const print = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const complete = async version => { for (const [name, mark] of Object.entries(version.files)) if (HERE.files[name] !== mark && !(await get(mark))) return false; return true; };

  // Download a file and tell how much of it arrives. Gives up when nothing has come for 20 seconds.
  async function load(url, arrived) {
    const stop = new AbortController(); let quiet; const wait = () => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), 20000); }; wait();
    try { const answer = await fetch(url, { signal: stop.signal }); if (!answer.ok) throw new Error(`the download failed with ${answer.status}`); const parts = [], from = answer.body.getReader(); for (;;) { const { done, value } = await from.read(); if (done) return await new Blob(parts).text(); wait(); parts.push(value); arrived(value.length); } } finally { clearTimeout(quiet); }
  }

  async function newest() {
    if (!live) return HERE;
    let use = HERE; const kept = await get('latest'); if (kept?.version > use.version && await complete(kept)) use = kept;
    const slow = setTimeout(() => say('Looking for a new version'), 400);
    try {
      const answer = await fetch(`${live}latest.json?${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(3000) }), next = answer.ok && await answer.json();
      if (!(next?.version > use.version)) { say(''); return use; }
      const wanted = []; for (const [name, mark] of Object.entries(next.files)) if (HERE.files[name] !== mark && !(await get(mark))) wanted.push([name, mark]);
      const all = wanted.reduce((n, [name]) => n + (next.sizes?.[name] || 0), 0), mb = n => (n / 1048576).toFixed(1); let got = 0;
      const tell = () => { clearTimeout(slow); const part = all ? Math.min(1, got / all) : 0; say('Getting the newest version', part, all ? `${Math.floor(part * 100)}%, ${mb(part * all)} of ${mb(all)} MB` : `${mb(got)} MB`); }; tell();
      for (const [name, mark] of wanted) { const text = await load(`${live}${mark}.js`, n => { got += n; tell(); }); if (await print(text) !== mark) throw new Error(`${name} arrived damaged`); await put(mark, text); }
      say('Starting the newest version', 1);
      await put('latest', next); const keep = new Set(['latest', ...Object.values(next.files)]);
      for (const key of await ask('readonly', s => s.getAllKeys())) if (!keep.has(key)) await ask('readwrite', s => s.delete(key));
      return next;
    } catch (e) { console.warn('Playing the version on this computer:', e.message); say(''); return use; } finally { clearTimeout(slow); }
  }

  newest().then(use => {
    window.DROP = {
      version: use.version, live,     // `live` is where newer versions come from, or empty
      async file(name) {     // run one of the game's files
        const s = document.createElement('script');
        if (HERE.files[name] === use.files[name]) await new Promise((ok, no) => { s.src = name; s.onload = ok; s.onerror = () => no(new Error(`${name} is missing from the game folder`)); document.head.append(s); });
        else { s.textContent = await get(use.files[name]); document.head.append(s); }
      },
    };
    return window.DROP.file('game.js');
  }).catch(e => say(e.message));
})();
