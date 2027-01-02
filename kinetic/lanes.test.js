import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { world, strip, prop } from '../src/shaders.js';
import { loosen } from '../src/loose.js';
import { mount, resonate, showTurn } from './lanes.js';
import { models } from './models.js';

function build(name, rows=5) {
  const w = world({ palettes: [['#000000']], haze: 'return vec3(0.);' });
  strip(w, {left:-18, right:18, clear:true, paint:'col=vec3(.2);'});
  prop(w, {shape:new THREE.BoxGeometry(), items:[{at:[7,1,5,0],size:[1,1,1,0]}],paint:'col=vec3(.3);'});
  const geometry = w.scene.children.map(o => o.geometry);
  mount(w, name, rows);
  loosen(w);
  assert.equal(geometry.length,w.scene.children.length);
  geometry.forEach((g,i) => assert.equal(g,w.scene.children[i].geometry));
  return w;
}

test('Regular play adds no objects to any map. On turns there is a separate pass with exactly one instance per lane.', () => {
  assert.equal(new Set(Object.values(models)).size,19);
  for(const name of Object.keys(models)) for(const rows of [4,5]) {
    const w=build(name,rows), initial=w.kinetic;
    mount(w,name,rows);
    assert.equal(initial, w.kinetic);
    for (const mesh of w.scene.children) {
      assert.equal(mesh.material.uniforms.uKinetic.value,initial.signals);
      assert.equal(mesh.material.uniforms.uKineticOn,initial.enabled);
      assert.equal(mesh.material.fragmentShader.split('vec3 laneBounce(').length,2);
    }
    const show=showTurn(w,{},1,.4,16/9,false);
    assert.equal(show, initial.turn);
    assert.equal(show.children.length,1);
    assert.equal(show.parent,null);
    const g=show.children[0].geometry;
    assert.equal(g.instanceCount,rows);
    assert.deepEqual([...g.attributes.lane.array],Array.from({length:rows},(_,k)=>k));
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.ok(g.index.array.every(x=>x<g.attributes.position.count));
    assert.ok(g.index.count/3*rows<=22000);
    assert.equal(new Set(g.attributes.part.array).size,5);
  }
});

test('Rotation lasts 400 ms of a 720 ms flip and never runs on ordinary play, a repeat, an even gate or calm mode', () => {
  const w=build('dragonPass'), other=build('krakenSea');
  for(const k of [-1,0,2,4]) assert.equal(showTurn(w,other,k,.4,1.8,false),null);
  for(const t of [-1,0,.15,.72,1]) assert.equal(showTurn(w,other,1,t,1.8,false),null);
  for(const target of [null,other,{}]) assert.equal(showTurn(target,other,1,.4,1.8,false),null);
  assert.equal(showTurn(w,other,1,.4,1.8,true),null);
  let ms=0;
  for (let i=0;i<720;i++){
    const result=showTurn(w,other,3,i/720,1.8,false);
    if(result){ ms++; assert.ok(result.userData.progress.value>0&&result.userData.progress.value<1); }
  }
  assert.equal(ms,400);
});

test('Preview frets, wrong presses and future hits stay dark. Chords only update the scored lanes.', () => {
  const w=build('batVillage'), worlds={w}, {signals}=w.kinetic;
  const judge={keys:[1,1,1,1,1],holding:[]}, hits=[{t:2,lane:1,power:1},{t:2,lane:2,power:.9}];
  resonate(worlds,1,.05,judge,hits,false);
  assert.ok(signals.every(s=>s.y===0 && s.z===0));
  resonate(worlds,2.08,.05,judge,hits,false);
  assert.deepEqual(signals.map(s=>s.y),[0,1,.9,0,0]);
  resonate(worlds,3.5,.05,judge,hits,false);
  assert.ok(signals.every(s=>s.y===0 && s.z===0));
});

test('Sustains outlast the six-entry hit buffer. Release, calm and seek clear the effect.', () => {
  const w=build('hellStage',4), worlds={w}, {signals}=w.kinetic;
  const judge={holding:[{}]};
  for(let f=0;f<24;f++)resonate(worlds,2+f/60,1/60,judge,[],false);
  assert.ok(signals[0].z>.99);
  assert.equal(signals[4].z,0);
  judge.holding[0]=null;
  for(let f=0;f<40;f++)resonate(worlds,2.4+f/60,1/60,judge,[],false);
  assert.equal(signals[0].z,0);
  resonate(worlds,4,.1,judge,[{lane:0,t:3.9,power:1}],true);
  assert.ok(signals[0].y>0 && signals[0].y<.2);
  resonate(worlds,0,0,judge,[],false);
  assert.ok(signals.every(s=>s.y===0 && s.z===0));
});

test('Old maps and previews without a judge stay playable', () => {
  const old=build('unmapped');
  assert.equal(old.kinetic,undefined);
  resonate({old,w:build('krakenSea')},0,0,{},[],false);
});
