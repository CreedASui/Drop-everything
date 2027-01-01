// Five-fret guitar input. All song times are in seconds. Keep the pressed mask
// separate from the judge's hit path so posing a chord never plays a regular head.
export const colors = ['#29e476', '#ff324d', '#ffda22', '#388fff', '#ff8228'];
export const names = ['Green','Red','Yellow','Blue','Orange'];
import { Guitar } from './guitar.js';
const EPS=1e-8;
// Chart metadata is authoritative when provided. Otherwise use the real time
// between attacks. Leave the first note of each run, chords and holds picked.
export function markRuns(notes, difficulty) {
  const threshold = ({ hard: .205, expert: .275 })[difficulty.toLowerCase()] || 0;
  let prev = null;
  for (let i=0; i<notes.length;) {
    let j=i+1;
    while (j<notes.length && Math.abs(notes[j].t-notes[i].t)<.001) j++;
    const n=notes[i];
    for (let k=i;k<j;k++) notes[k].white=false;
    if (threshold && j===i+1 && !n.hold) {
      const quick=prev && n.t-prev.t <= threshold+EPS;
      n.white=n.optionalStrum == null ? !!quick : n.optionalStrum===true;
    }
    prev=j===i+1 && !n.hold ? n : null;
    i=j;
  }
  return notes;
}

export function withGuitar(Base) {
  return class GuitarJudge extends Base {
    constructor(song, level) {
      super(song,level);
      this.keys=Array(5).fill(null);
      this.holding=Array(5).fill(null);
      (song.charts[level]||[]).forEach((row,i)=>{
        if (row.length>=4) this.notes[i].optionalStrum=!!row[3];
      });
      markRuns(this.notes,level);
      this.instrument=new Guitar(this);
    }
    press(i,t) {
      if(this.keys[i]!==null)return;
      this.keys[i]=t;
      if(this.held()===4)this.grip=t;
      this.readGrip(t);
    }
    stray(t) {
      const n=this.notes[this.next];
      if(n && Math.abs(n.t-t)<=.5) {this.emit('stray',t);this.breakStreak(t)}
    }
    guitar(frets,strum,t,tilt=0,whammy=0) {
      if(!Number.isFinite(t))return;
      this.advance(t);
      this.instrument.report({frets,strum,tilt,whammy},t);
    }
    advance(t) {
      super.advance(this.instrument?.advance(t) ?? t);
    }
    cancelGuitar() {
      this.instrument.letGo(0);
      // The controls adapter waits for a neutral device report separately.
      this.instrument.report({frets:0,strum:0},0);
    }
  };
}
