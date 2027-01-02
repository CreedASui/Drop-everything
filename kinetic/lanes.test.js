import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from '../src/shaders.js';
import { loosen } from '../src/loose.js';
import { mount, resonate } from './lanes.js';
import { models } from './models.js';

function build(name, rows = 5) {
  const w = world({ palettes: [['#000000']], haze: 'return vec3(0.);' });
  mount(w, name, rows);
  loosen(w);
  return w;
}

test('All maps have distinct 3D sculptures and stay in their incremental scene budgets', () => {
  assert.equal(new Set(Object.values(models)).size, 19);
  for (const key of Object.keys(models)) for (const rows of [4,5]) {
    const w = build(key, rows);
    mount(w, key, rows);
    const list = w.scene.children;
    assert.equal(list.length, 2);
    const [body, cords] = list.map(m=>m.geometry);
    assert.equal(body.attributes.iC, cords.attributes.iC);
    assert.equal(body.instanceCount, rows===4 ? 4 : 6);
    let triangles = 0;
    for (const g of [body, cords]) {
      const attr = g.attributes;
      assert.ok(attr.iD && attr.iE && attr.normal);
      assert.ok(attr.position.array.every(Number.isFinite));
      assert.ok(attr.normal.array.every(Number.isFinite));
      assert.ok(g.index.array.every(x => x < attr.position.count));
      triangles += g.index.count/3*g.instanceCount;
    }
    assert.ok(triangles <= 22000, key + ' has ' + triangles);
    assert.equal(new Set(body.attributes.part.array).size, 5);
    assert.ok(new Set(body.attributes.position.array).size > 80);
    for (let j=0;j<body.instanceCount;j++) {
      const side = Math.abs(body.attributes.iA.getX(j));
      assert.ok(side - body.attributes.iB.getX(j)*1.4 > 5.5);
      assert.ok(body.attributes.iC.getX(j) < rows);
    }
  }
});

test('Preview frets, wrong presses and future hits stay dark. Scored chords light only their own lanes.', () => {
  const w=build('batVillage'), worlds={w}, {signal,cord}=w.kinetic;
  const judge={keys:[1,1,1,1,1],holding:[]}, hits=[{t:2,lane:1,power:1},{t:2,lane:2,power:.9}];
  resonate(worlds,1,.05,judge,hits,false);
  assert.equal(cord.visible,false);
  resonate(worlds,2.08,.05,judge,hits,false);
  assert.equal(cord.visible,true);
  let lit=0;
  for(let i=0;i<signal.count;i++) {
    const lane=signal.getX(i), on=lane===1||lane===2;
    assert.equal(signal.getY(i)>0,on);
    assert.equal(signal.getW(i)<1,on);
    if(on) lit++;
  }
  assert.equal(lit,3);
  resonate(worlds,3.5,.05,judge,hits,false);
  assert.equal(cord.visible,false);
});

test('A held note keeps responding after its hit leaves the buffer. Release, rewind and calm mode work.', () => {
  const w=build('hellStage',4), worlds={w}, {signal,cord}=w.kinetic;
  const judge={holding:[{}]};
  for(let f=0;f<24;f++)resonate(worlds,2+f/60,1/60,judge,[],false);
  assert.ok(signal.getZ(0)>.99);
  judge.holding[0]=null;
  for(let f=0;f<40;f++)resonate(worlds,2.4+f/60,1/60,judge,[],false);
  assert.equal(cord.visible,false);
  resonate(worlds,4,.1,judge,[{lane:0,t:3.9,power:1}],true);
  assert.ok(signal.getY(0)<.2 && signal.getW(0)>1);
  resonate(worlds,0,0,judge,[],false);
  assert.equal(cord.visible,false);
});

test('Old stages and previews without a Judge are safe', () => {
  const old=build('unmapped');
  assert.equal(old.scene.children.length,0);
  resonate({old,w:build('krakenSea')},0,0,{},[],false);
});
