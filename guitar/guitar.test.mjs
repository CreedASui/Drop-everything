import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Guitar } from './guitar.js';
import { markRuns } from './frets.mjs';

function setup(rows=[[1,0]]) {
  const hits=[], wrong=[], fires=[], drops=[];
  const judge={
    notes:rows.map(([t,lane,hold=0,white=0])=>({t,lane,hold,white,state:0})),
    next:0,keys:[null,null,null,null,null],holding:Array(5).fill(null),state:{},grip:null,
    hit(n,t){assert.equal(n.state,0);n.state=n.hold?2:1;if(n.hold)this.holding[n.lane]=n;hits.push([n.lane,t])},
    press(i,t){this.keys[i]=t;if(this.keys.filter(n=>n!==null).length===3)this.grip=t},
    up(i,t,allow=true){this.keys[i]=null;if(this.holding[i]){this.holding[i].state=1;this.holding[i]=null}
      if(this.keys.filter(n=>n!==null).length===2){if(allow)this.release(t);this.grip=null}},
    release(t){if(this.gate&&this.grip!==null&&this.grip<=.8){drops.push(t);this.grip=null;this.gate=false;this.drops=[{t:1}];this.nextDrop=1}},
    fire(t){fires.push(t)},stray(t,lane){wrong.push([lane,t])},dropNear(){return this.gate?{start:.2,t:1}:null}
  };
  const g=new Guitar(judge);
  const r=(t,frets,strum=0,tilt=0)=>g.report({frets,strum,tilt,whammy:0},t);
  return {g,judge,r,hits,wrong,fires,drops};
}
test('all 32 fingerings preview instantly, release cleanly, and never score a regular head',()=>{
  for(let mask=0;mask<32;mask++){
    const {g,r,hits,wrong}=setup();
    r(1,mask);g.advance(1.2);
    assert.deepEqual(g.held,Array.from({length:5},(_,i)=>!!(mask&(1<<i))));
    r(1.3,0);assert.ok(g.held.every(v=>!v));assert.deepEqual([hits,wrong],[[],[]]);
  }
});
test('all masks against all single notes, both directions, exact fret only',()=>{
  for(let lane=0;lane<5;lane++)for(let mask=0;mask<32;mask++)for(const direction of [-1,1]){
    const {g,r,hits,wrong}=setup([[1,lane]]);
    r(.75,mask);r(1,mask,direction);g.advance(1.061);
    assert.equal(hits.length,+(mask===(1<<lane)));assert.equal(wrong.length,+!hits.length);
  }
});
test('same pick held or tilt-only packets never retrigger',()=>{
  const {r,hits}=setup([[1,0],[1.15,0],[1.31,0]]);
  r(1,1,1);r(1.15,1,1,.2);r(1.31,1,-1);
  assert.deepEqual(hits,[[0,1],[0,1.31]]);
});
test('a chord needs the entire mask and one strum',()=>{
  const {r,g,hits,wrong}=setup([[1,1],[1,4]]);
  r(.9,2,1);g.advance(.97);assert.equal(wrong.length,1);assert.equal(hits.length,0);
  r(.99,18);r(1,18,1);assert.deepEqual(hits,[[1,1],[4,1]]);
});
test('early pick can wait 60 ms, including a chord assembled in two reports',()=>{
  const {r,hits,g,wrong}=setup([[1,0],[1,3]]);
  r(.99,0,1);r(1,1);g.advance(1.05);r(1.05,9);
  assert.deepEqual(hits,[[0,.99],[3,.99]]);assert.equal(wrong.length,0);
});
test('a pick expires once even when no new reports arrive',()=>{
  const {r,hits,g,wrong}=setup();r(1,0,1);g.advance(1.061);g.advance(1.09);r(1.1,1);
  assert.equal(wrong.length,1);assert.equal(hits.length,0);
});
test('a valid late pick survives expiry during the 60 ms grace period',()=>{
  const {r,g,hits,judge}=setup();
  const tick=t=>{const clock=g.advance(t);if(!judge.notes[0].state && clock>1.11)judge.notes[0].state=-1};
  r(1.09,0,1);tick(1.12);tick(1.13);r(1.13,1,0);tick(1.14);
  assert.deepEqual(hits,[[0,1.09]]);
});
test('a pending out-of-window pick cannot suppress a fresh white note',()=>{
  const {r,hits,wrong}=setup([[1,0,0,1]]);
  r(.87,0,1);r(.92,1,0);
  assert.deepEqual(hits,[[0,.92]]);assert.equal(wrong.length,1);
});
test('60 ms allowance cannot move a pick into the scoring window',()=>{
  for (const [t,count] of [[.89,1],[.889,0],[1.11,1],[1.111,0]]){
    const {r,g,hits}=setup();r(t,0,1);r(t+.02,1);g.advance(t+.08);assert.equal(hits.length,count);
  }
});
test('white note needs a fresh matching fret, and accepts a strum instead',()=>{
  const a=setup([[1,3,0,1],[1.3,3,0,1]]);
  a.r(.4,8);a.r(1,8);a.g.advance(1.1);assert.equal(a.hits.length,0);
  a.r(1.3,8,-1);assert.deepEqual(a.hits,[[3,1.3]]);
  const b=setup([[1,4,0,1]]);b.r(.6,1);b.r(1,17);assert.deepEqual(b.hits,[[4,1]]);
});
test('tap plus pick is one gesture, never a double hit or a stray',()=>{
  const {r,hits,g,wrong}=setup([[1,1,0,1],[1.125,1]]);
  r(1,2);r(1.05,2,-1);g.advance(1.12);
  assert.deepEqual(hits,[[1,1]]);assert.equal(wrong.length,0);
});
test('mashing the whole neck cannot score a white note',()=>{
  const {r,hits}=setup([[1,1,0,1]]);r(1,31);assert.equal(hits.length,0);
});
test('hold remains live under a second picked note, release ends it',()=>{
  const {r,hits,judge}=setup([[1,0,1],[1.5,4]]);
  r(1,1,1);r(1.2,1);r(1.5,17,1);assert.equal(hits.length,2);assert.equal(judge.notes[0].state,2);
  r(1.6,16);assert.equal(judge.notes[0].state,1);
});
test('a new lift after holding lands a gate exactly once without spending chaos',()=>{
  const {r,g,hits,judge,wrong,drops}=setup();judge.gate=true;
  r(.5,31);r(.9,31,-1);r(1,31,0,.85);r(1.01,31,0,.99);r(1.05,0,0,.95);g.advance(1.4);
  assert.deepEqual(drops,[1]);assert.deepEqual([hits,wrong],[[],[]]);
});
test('ordinary fret release, strum and whammy never land a guitar gate',()=>{
  const {r,g,judge,drops,fires}=setup();judge.gate=true;
  r(.35,31,0,.5);r(.85,31,1,.5);g.report({frets:31,tilt:.5,whammy:1},.98);r(1,0,0,.5);r(1.05,0,0,1);
  assert.deepEqual([drops,fires],[[],[]]);
});
test('a guitar explicitly lacking a tilt channel falls back to releasing on the beat',()=>{
  for(const packet of [false,true]){
    const {g,judge,drops}=setup();judge.gate=true;
    if(!packet)g.canTilt=false;
    for (const [t,frets] of [[.3,31],[1,0]])g.report({frets,...(packet?{canTilt:false}:{})},t);
    assert.deepEqual(drops,[1]);
  }
});
test('a high neck must return to neutral before the next gate swing',()=>{
  const {r,judge,drops,fires}=setup();judge.gate=true;
  r(.3,31,0,.9);r(.96,31,0,.92);assert.deepEqual(drops,[]);
  r(.98,31,0,.5);r(1,0,0,.9);r(1.1,0,0,.2);r(1.18,0,0,1);
  assert.deepEqual(drops,[1]);assert.deepEqual(fires,[]);
  r(1.58,0);r(1.6,0,0,.85);assert.deepEqual(fires,[1.6]);
});
test('holding too late, jitter below threshold or swinging too early cannot trigger a gate',()=>{
  for(const [start,at,tilt] of [[.81,1,1],[.35,1,.119],[.35,.599,1],[.35,1.401,1]]){
    const {r,judge,drops}=setup();judge.gate=true;
    r(start,31);r(at,31,0,tilt);assert.deepEqual(drops,[]);
  }
});
test('12 points of tilt land a gate throughout the expanded swing window',()=>{
  for(const t of [.6,.601,.76,1,1.24,1.399,1.4]) for(const held of [0,7,31]){
    const {r,judge,drops,fires}=setup();judge.gate=true;
    r(.35,7,0,.07);r(t,held,0,.19);r(t+.01,held,0,.33);r(1.67,0,0,.87);
    assert.deepEqual(drops,[t]);assert.deepEqual(fires,[]);
  }
});
test('a small lift from each playing angle works with a grip, even on the same packet as release',()=>{
  for(const rest of [0,18,71,133,190,204,224]) for(const held of [0,7,31]){
    const {r,judge,drops,fires}=setup();judge.gate=true;
    r(.35,31,0,rest/255);r(.84,31,0,(rest+15)/255);
    r(.91,31,0,(rest+30)/255);assert.deepEqual(drops,[]);
    r(1,held,0,(rest+31)/255);r(1.06,held,0,1);r(1.65,0,0,1);
    assert.deepEqual(drops,[1]);assert.deepEqual(fires,[]);
  }
});
test('an early lift must continue on the beat, holding the neck high and jitter do not count',()=>{
  for(const [end,expected] of [[.49,[]],[.53,[]],[.62,[1]]]){
    const {r,judge,drops}=setup();judge.gate=true;
    r(.35,31,0,.07);r(.54,31,0,.49);r(.84,31,0,.49);r(1,31,0,end);
    assert.deepEqual(drops,expected);
  }
});
test('slow lifts through the gate work but a steady raised neck and sensor wobble do not',()=>{
  for(const hz of [30,60,125,250,500]){
    const {r,judge,drops}=setup();judge.gate=true;
    r(.2,7,0,.59);
    for(let n=0;n<=hz;n++) r(.2+n/hz,7,0,.59+.024*Math.sin(n));
    assert.deepEqual(drops,[]);
    r(1.25,7,0,.72);assert.deepEqual(drops,[1.25]);
    const b=setup();b.judge.gate=true;
    b.r(.2,7,0,.07);
    for(let n=0;n<=hz;n++) b.r(.3+.7*n/hz,7,0,.07+.13*n/hz);
    assert.equal(b.drops.length,1);
  }
});
test('initial angle, missing samples, and button-only input cannot synthesize a swing',()=>{
  const {g,r,judge,drops,fires}=setup();
  r(.1,0,0,.93);r(.2,0,0,.95);
  judge.gate=true;r(.35,31,0,.84);
  for (const tilt of [undefined,null,NaN,-1,Infinity,2]) g.report({frets:31,tilt},.84);
  r(1,31,0,.86);assert.deepEqual([fires,drops],[[],[]]);
  g.report({canTilt:false,frets:31,tilt:0},1.01);r(1.06,31,0,.86);
  assert.deepEqual(drops,[]);
});
test('chaos takes a deliberate lift, never a held neck, small wobble or a reconnect',()=>{
  const {g,r,fires}=setup();
  r(.1,0,0,.07);r(.3,0,0,.31);r(.5,0,0,.41);r(.6,0,0,.52);
  r(.72,0,0,.46);r(.82,0,0,.96);r(.9,0,0,.42);r(1,0,0,.76);
  g.letGo(1.1);r(1.2,0,0,.94);r(1.3,0,0,.96);
  assert.deepEqual(fires,[.5,1]);
});
test('returning to rest after a small gate lift rearms the very next Chaos gesture',()=>{
  for(const rest of [0,.07,.39]){
    const {r,judge,drops,fires}=setup();judge.gate=true;
    r(.3,7,0,rest);r(1,7,0,rest+.12);
    r(1.1,0,0,rest+.105);r(1.25,0,0,rest+.08);r(1.33,0,0,rest+.02);
    r(1.7,0,0,rest+.34);r(1.8,0,0,rest+.45);
    assert.deepEqual(drops,[1]);assert.deepEqual(fires,[1.7]);
  }
});
test('a late swing arriving before the missed gate is processed preserves chaos',()=>{
  const {r,judge,drops,fires}=setup([]);
  judge.drops=[{t:1}];judge.nextDrop=0;
  r(.5,31);r(1.401,31,0,1);r(1.49,0);r(1.55,0,0,1);
  assert.deepEqual([drops,fires],[[],[]]);
  r(1.56,0);r(1.6,0,0,1);assert.deepEqual(fires,[1.6]);
});
test('unplug is neutral, never a drop or new hit on reconnect',()=>{
  const {r,g,hits,judge,drops}=setup([[1,0,0,1]]);judge.gate=true;
  r(.5,31);g.letGo(.98);judge.gate=false;r(1,1);
  assert.deepEqual([hits,drops],[[],[]]);assert.ok(g.held.every(v=>!v));
  r(1.01,0);r(1.02,1);assert.equal(hits.length,1);
});
test('pause clears pending strums, active sustains and preview',()=>{
  const {r,g,hits,judge,wrong}=setup([[1,2,2]]);
  r(1,4,-1);r(1.3,4,1);g.letGo(1.31);g.advance(1.45);
  assert.equal(hits.length,1);assert.equal(wrong.length,0);assert.equal(judge.holding[2],null);assert.ok(g.held.every(v=>!v));
});
test('tilt is edge triggered with hysteresis and whammy is bounded',()=>{
  const {r,g,fires}=setup();
  for(const a of [.07,.82,.86,.75,.81,.58,.89,.2,.9])r(1,0,0,a);
  g.report({whammy:2},2);
  assert.equal(fires.length,2);assert.equal(g.whammy,1);
});
test('white flags on harder levels exclude chords, unmarked sustains and isolated attacks',()=>{
  for(const level of ['easy','normal','hard','expert']){
    const notes=setup([[1,0],[1.16,1],[1.33,4],[1.33,3],[1.6,1,.6],[2.5,2],[2.75,0]]).judge.notes;
    markRuns(notes,level);
    assert.deepEqual(notes.map(n=>n.white),[false,['hard','expert'].includes(level),false,false,false,false,level==='expert']);
  }
});
