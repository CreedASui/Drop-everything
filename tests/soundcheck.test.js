import test from 'node:test';
import assert from 'node:assert/strict';
import { Notes } from '../src/notes.js';
import { setRows } from '../src/lanes.js';
import { Judge } from '../src/judge.js';
import { Guitar } from '../guitar/guitar.js';

function scene(chart=[],level='expert'){
 const judge=new Judge({charts:{[level]:chart},drops:[]},level);
 setRows(judge.rows);
 const guitar=new Guitar(judge);
 const notes=new Notes();
 const touch=notes.u.uTouch.value;
 const step=(t,dt=1/60)=>notes.updateSockets(judge,t,dt);
 const report=(frets,t,strum=0)=>{guitar.report({frets,strum},t);step(t)};
 return {judge,guitar,notes,touch,report,step};
}
test('press at zero lights only the requested sockets, then a chord needs an actual stroke',()=>{
 const {judge,report,touch,notes}=scene([[1,0,0],[1,4,0]]);
 report(17,0);assert.deepEqual(notes.key,[1,0,0,0,1]);assert.ok(touch[0].x>.1);
 for(let k=1;k<=59;k++)report(17,k/60);
 assert.equal(touch[0].y,1);assert.equal(judge.state.score,0);
 assert.equal(notes.bursts.length,0);assert.deepEqual(judge.events,[]);
 report(17,1,1);assert.equal(judge.state.perfect,2);assert.equal(touch[4].y,1);
});
test('holding through an ordinary note with no pick does not play it',()=>{
 const {judge,report}=scene([[1,3,0]]);
 report(8,.7);report(8,1);judge.advance(1.3);
 assert.equal(judge.state.score,0);assert.equal(judge.state.missed,1);
});
test('white note still accepts a fresh fret, held fret never replays it',()=>{
 const {judge,report}=scene([[1,2,0,1]]);
 report(4,1);report(4,1.02);assert.equal(judge.state.perfect,1);
});
test('independent pressure and a fast re-press, including a release between rendered frames',()=>{
 const {touch,report,step,guitar}=scene();
 report(3,-.5);step(-.2,.3);report(2,-.19);
 assert.ok(touch[0].x<1);assert.equal(touch[1].x,1);
 report(3,-.16);assert.ok(touch[0].y<.2);assert.equal(touch[1].y,1);
 step(.1,.26);guitar.report({frets:2},.102);report(3,.11);
 assert.ok(touch[0].y<.2 && touch[0].x<.9);assert.equal(touch[1].x,1);
});
test('disconnect, pause, resume and changing songs leave no stale glow',()=>{
 const {judge,guitar,notes,touch,step,report}=scene();
 report(31,1);guitar.report({connected:false},1.02);step(1.02,0);
 for(const v of touch)assert.deepEqual(v.toArray(),[0,1,0,0]);
 report(0,1.08);report(4,1.2);judge.letGo(1.21);step(1.21,0);
 assert.ok(notes.key.every(k=>k===0));report(0,1.23);report(1,1.27);judge.letGo(1.29);step(-1.71);
 assert.ok(notes.key.every(k=>k===0));report(2,1.4);
 notes.updateSockets(scene().judge,2,1/60);assert.ok(notes.key.every(k=>k===0));
});
test('the fifth fret cannot animate on a four-lane board',()=>{
 const {notes,report,touch}=scene([[1,0,0]],'normal');report(31,0);
 assert.equal(touch[4].x,0);assert.deepEqual(notes.key,[1,1,1,1,0]);setRows(5);
});
test('keyboard press and release travel is frame-rate independent',()=>{
 for(const fps of [30,60,120,240]){
  const {notes,judge,step,touch}=scene();
  judge.down(0,0);
  for(let i=1;i<=fps/3;i++)step(i/fps,1/fps);
  assert.equal(touch[0].x,1);judge.up(0,.4);let spring=false;
  for(let i=1;i<=fps/3;i++){step(.4+i/fps,1/fps);spring||=touch[0].x<0;}
  assert.ok(spring);assert.equal(notes.key[0],0);assert.equal(touch[0].x,0);
 }
});
test('3D holder has real depth, shares lane indices and stays below scrolling speakers',()=>{
 const {notes,report}=scene();
 report(5,0);
 const seat=notes.scene.children.find(m=>m.geometry===notes.seats);
 const driver=notes.scene.children.find(m=>m.geometry===notes.notes.g && m.material.depthWrite);
 assert.ok(seat.renderOrder < driver.renderOrder);
 assert.equal(seat.material.depthWrite,false);
 assert.equal(notes.seats.instanceCount,5);
 assert.equal(notes.seats.getAttribute('iL'),notes.targets.getAttribute('iL'));
 notes.seats.computeBoundingBox();
 const {min,max}=notes.seats.boundingBox;
 assert.ok(min.y>.05 && max.y-min.y>.12 && max.x<.87);
 assert.ok([min.x,max.x,min.y,max.y,min.z,max.z].every(Number.isFinite));
 const four=scene([[1,0,0]],'normal');four.report(1,0);
 assert.equal(four.notes.seats.instanceCount,4);setRows(5);
});
