// Who has the keyboard. Windows gives live controller data only to the program that has it. In the Windows app that can be
// this page, which is what normal controllers need, or the app around it, which is what the guitar needs. So the page asks
// the app to hold the keyboard while the guitar is in use, and the app passes every key on.
//   page to app: { type: 'keyboard', hold }
//   app to page: { type: 'keyboard', hold, active } at the start and on every change. `active` is whether the game is in front.
//                { type: 'key', code, down, repeat } for every key while it holds the keyboard. `code` names the key as browsers do.
export class Keyboard {
  constructor(app, { press, away }) {
    Object.assign(this, { app, press, away }); this.asked = false; this.told = false; this.state = null;
    app?.addEventListener('message', e => this.hear(e.data));
  }
  want(hold) { if (!this.app || this.told && hold === this.asked) return; this.asked = hold; this.told = true; this.app.postMessage({ type: 'keyboard', hold }); }
  // The page lost the keyboard. Did the player go to another window? An app that never speaks about this can't hold it.
  lost() { const s = this.state; return !s || !s.active || !(s.hold || this.asked); }
  hear(m) {
    if (m?.type === 'keyboard') { const was = this.state?.active; this.state = m; if (was && !m.active) this.away(); }
    else if (m?.type === 'key' && m.code) this.press(m.down ? 'keydown' : 'keyup', m.code, !!m.repeat);
  }
}
