// Keyboard emulates a guitar for testing away from the receiver.
// This module is loaded by the dedicated guitar preview only.
export const fretKeys=['KeyA','KeyS','KeyD','KeyF','KeyG'];
export class GuitarControls {
  constructor(api) {
    this.api=api;
    this.keyboard=0;
    this.strum=0;
    this.pad={};
    this.waitForNeutral=true;
    this.physical=false;
    const key=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey) return;
      const down=e.type==='keydown', lane=fretKeys.indexOf(e.code);
      const dir=e.code==='ArrowUp'?-1:e.code==='ArrowDown'?1:0;
      if(lane<0&&!dir&&!['Space','Escape'].includes(e.code))return;
      if(!this.api.ready()&&e.code!=='Escape'&&lane<0)return;
      e.preventDefault();
      if(e.repeat)return;
      if(e.code==='Escape'){if(down)api.pause();return}
      if(e.code==='Space'){if(down&&api.ready())api.fire(e.timeStamp);return}
      if(lane>=0){
        if(down)this.keyboard |= 1<<lane;
        else this.keyboard &= ~(1<<lane);
      }
      if(dir&&down)this.strum=dir;
      if(dir&&!down&&dir===this.strum)this.strum=0;
      this.apply(e.timeStamp);
    };
    window.addEventListener('keydown',key);
    window.addEventListener('keyup',key);
    window.addEventListener('blur',()=>this.lost());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.lost()});
    window.chrome?.webview?.addEventListener('message',e=>this.message(e.data));
  }
  lost(){
    this.clear();
    this.api.onLost();
  }
  message(g) {
    if(g?.type!=='guitar')return;
    if(g.connected===false){
      if(this.physical)this.lost();
      this.waitForNeutral=true;
      this.physical=false;
      document.getElementById('device').textContent='Keyboard guitar';
      return;
    }
    if(!Number.isInteger(g.frets)||g.frets<0||g.frets>31||![-1,0,1].includes(g.strum))return;
    this.physical=true;
    document.getElementById('device').textContent='RIFFMASTER';
    if(document.hidden||!document.hasFocus())return;
    if(this.waitForNeutral) {
      if(g.frets||g.strum||g.start||g.select)return;
      this.waitForNeutral=false;
    }
    const old=this.pad;
    this.pad=g;
    if(g.start&&!old.start) {
      if(this.api.title())document.getElementById('play').click();
      else this.api.pause();
      return;
    }
    if(this.api.title()){
      const options=Array.from(document.querySelectorAll('[data-level]'));
      const i=options.findIndex(el=>el.getAttribute('aria-pressed')==='true');
      if(g.right&&!old.right)options[(i+1)%options.length]?.click();
      if(g.left&&!old.left)options[(i+options.length-1)%options.length]?.click();
    }
    const stamp=performance.now()-Math.min(100,Math.max(0,Number(g.age)||0));
    this.apply(stamp);
  }
  apply(t) {
    const mask=this.keyboard | (this.pad.frets||0);
    const dir=this.strum || this.pad.strum || 0;
    this.preview(mask);
    if(this.api.ready())this.api.gesture(mask,dir,t,this.pad.tilt||0,this.pad.whammy||0);
  }
  preview(mask){
    if(this.last===mask)return;
    this.last=mask;
    document.querySelectorAll('[data-fret]').forEach(el=>el.classList.toggle('held',!!(mask&(1<<+el.dataset.fret))));
  }
  clear() {
    // A physically held fret has to be lifted before it can be a fresh press.
    this.waitForNeutral=this.waitForNeutral||!!(this.pad.frets||this.pad.strum||this.pad.start||this.pad.select);
    this.keyboard=0;this.strum=0;this.pad={};this.preview(0);this.api.cancel();
  }
  poll() {}
}
