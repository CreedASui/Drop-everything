// Compatibility build for Drop Everything 2fc0726. Adapt the original four-lane
// renderer in memory only. Do not edit Claude's files or silently patch a new API.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {colors, names} from './frets.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const base=path.resolve(process.argv[2]||path.join(dir,'..'));
const target=path.resolve(process.argv[3]||path.join(dir,'../dist/guitar.html'));
const {build}=createRequire(path.join(base,'package.json'))('esbuild');
const source=p=>fs.readFileSync(path.join(base,p),'utf8').replaceAll('\r\n','\n');
function edit(s,a,b) {
  if(!s.includes(a))throw Error('Unexpected baseline. Missing '+a);
  return s.replaceAll(a,()=>b);
}
function between(s,first,end,text) {
  const i=s.indexOf(first),j=s.indexOf(end,i+1);
  if(i<0||j<0)throw Error('Unsupported input revision at '+first);
  return s.slice(0,i)+text+s.slice(j);
}
function five(song) {
  // Spread four existing columns across a five-fret hand position. Rotate the
  // omitted interior finger between phrases, keeping every note time and tail.
  for(const rows of Object.values(song.charts)){
    const until=[-1,-1,-1,-1,-1];let lastT=-1,used=0;
    for(const row of rows){
      const [t,l,h]=row;
      if(t!==lastT){lastT=t;used=0}
      const maps=[[0,1,2,4],[0,1,3,4],[0,2,3,4]];
      const index=song.bars.filter(b=>b<=t).length;
      let lane=maps[Math.floor(index/2)%3][l];
      const free=j=>!(used&(1<<j)) && until[j]<=t+1e-6;
      if(!free(lane)) lane=[0,1,2,3,4].sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane)).find(free);
      if(lane==null)throw Error('Unplayable chord at '+t);
      row[1]=lane;used|=1<<lane;until[lane]=t+Math.max(h,.12);
    }
  }
  return song;
}
function convert(name,s){
  switch(name) {
    case 'main.js':
      s=edit(s,"import { Judge } from './judge.js';","import { Judge as Base } from './judge.js';\nimport { withGuitar } from 'guitar-frets';const Judge=withGuitar(Base);");
      s=edit(s,"import { Input } from './input.js';","import { GuitarControls } from 'guitar-controls';");
      s=edit(s,"'drop-everything'","'drop-everything-guitar'");
      s=between(s,"const input = new Input(","// What everyone does",[
        'const input = new GuitarControls({',
        "ready:mine, title:()=>mode==='title',",
        'gesture:(mask,strum,ts,tilt,whammy)=>judge.guitar(mask,strum,at(ts),tilt,whammy),',
        'fire:ts=>judge.fire(at(ts)),cancel:()=>{if(!auto)judge.cancelGuitar()},',
        "pause:()=>mode==='playing'?pause():mode==='paused'?resume():0,",
        "onLost:()=>{if(auto)return;if(mode==='counting'){clearInterval(counting);$('count').hidden=true;screen('paused')}else pause()}",
        '});',''].join('\n'));
      // Hidden warmup uses the actual surfaces, including the transition shader.
      s=edit(s,'stage.jump(3);',[
        "stage.jump(3);",
        "let warming=true; $('play').disabled=$('watch').disabled=true; $('play').textContent='Preparing…';",
        "async function prepare(){",
        "  for(const stop of [1,2,0]) {",
        "    await new Promise(requestAnimationFrame);",
        "    const t=41+performance.now()/1000; stage.go(stop,t-.2);",
        "    stage.render({now:t,dt:.016,judge,live:false,calm:true,wall:t});",
        "    stage.jump(stop);",
        "  }",
        "  stage.reset();stage.jump(3);warming=false;$('play').textContent='Play guitar';$('play').disabled=$('watch').disabled=false;",
        "}",
        "prepare();"
      ].join('\n'));
      s=edit(s,"$('play').textContent = 'Play';","$('play').textContent = 'Play guitar';");
      s=edit(s,"if (mode === 'loading') return;","if (warming || mode === 'loading') return;");
      break;
    case 'judge.js':
      s=edit(s,'const ENOUGH = 3;', 'const ENOUGH = 4;');
      break;
    case 'autoplay.js': s=edit(s,'lane < 4','lane < 5');break;
    case 'hud.js':
      s=edit(s,'p > .74','now >= b.t - .210');
      s=edit(s,'(p - .74) / .26','Math.max(0,1-(b.t-now)/.210)');
      break;
    case 'city.js':
      s=edit(s,'abs(e-2.)),smoothstep(.05+ln,.03,e)','abs(e-2.4)),smoothstep(.05+ln,.03,abs(e-.8))');
      break;
    case 'space.js':
      s=edit(s,'lane < 4','lane < 5');
      s=edit(s,'1.88','1.50');
      break;
    case 'stage.js':
      s=edit(s,'(lane - 1.5) * 2','(lane - 2) * 1.6');
      s=edit(s,'hash2(h.zw)*9.),4.', 'hash2(h.zw)*9.),5.');
      break;
    case 'shaders.js':
      s=between(s,'export const LANES = ','export const laneX','export const LANES = '+JSON.stringify(colors)+';\n');
      s=edit(s,'(lane - 1.5) * 2','(lane - 2) * 1.6');
      s=edit(s,'(h.x-1.5)*2.', '(h.x-2.)*1.6');
      s=edit(s,'uLane[4]', 'uLane[5]');
      break;
    case 'notes.js': {
      // Five target centers across the same width. Shrink the geometry as well
      // so that chord heads and release previews never overlap their neighbours.
      s=edit(s,'uKeys: { value: new THREE.Vector4() }','uKeys: { value: new Float32Array(5) }');
      s=edit(s,'uniform vec4 uKeys,uBuild;','uniform float uKeys[5];uniform vec4 uBuild;');
      s=edit(s,'x=vC.x/2.+2.,l=clamp(floor(x),0.,3.)','x=vC.x/1.6+2.5,l=clamp(floor(x),0.,4.)');
      s=edit(s,'(vC.x+1.)*2.,0.,3.99','(vC.x+1.)*2.5,0.,4.99');
      s=edit(s,'uTime*6.,4.','uTime*6.,5.');
      s=edit(s,'iR.x*3.99','iR.x*4.99');
      s=edit(s,'-1.5)*2.', '-2.)*1.6');
      s=edit(s,'(uv.x-.5)*1.05','(uv.x-.5)*.84');
      s=edit(s,'copies(quad, 4, { iL: 1 }); for (let i = 0; i < 4;', 'copies(quad, 5, { iL: 1 }); for (let i = 0; i < 5;');
      s=edit(s,'targets.g.instanceCount = 4','targets.g.instanceCount = 5');
      s=edit(s,'*1.6+vC.x,','*1.6+vC.x*.80,');
      s=edit(s,'i==0?uKeys.x:i==1?uKeys.y:i==2?uKeys.z:uKeys.w','uKeys[i]');
      s=edit(s,'fill*k*1.3','fill*k*.86');
      s=edit(s,'[0, 0, 0, 0];','[0, 0, 0, 0, 0];');
      s=edit(s,'Math.max(0, k - dt * 7)','Math.max(0, k - dt * 23)');
      s=edit(s,'u.uKeys.value.set(...this.key)','u.uKeys.value.set(this.key)');
      s=edit(s,'q.state, 0], n++','q.state < 0 ? -1 : q.white ? 1 : 0, 0], n++');
      s=edit(s,'*1.6+q.x','*1.6+q.x*.80');
      s=edit(s,'vec3(1.)*bar*1.1','mix(c,vec3(1.),.21)*bar*.32');
      // A luminous white lip follows the solid 3D shape and never replaces
      // the colored crown. A double inlay distinguishes it with bloom reduced.
      s=edit(s,'vec3 q=position*far*vec3(1.13,1.,1.24)', 'vec3 q=position*far*mix(vec3(1.13,1.,1.24),vec3(1.15,1.02,1.32),step(.5,vG))');
      s=edit(s,'vec4(.004,.004,.02,.8*smoothstep(275.,215.,vS))','vec4(mix(vec3(.004,.004,.02),vec3(.42,.45,.50),step(.5,vG)),.91*smoothstep(175.,96.,vS))');
      s=edit(s,'smoothstep(280.,215.,vS)','smoothstep(175.,96.,vS)');
      s=edit(s,'if(vG<-.5)o=',[
        'if(vG>.5){',
        'float edge=top*(smoothstep(.39,.56,abs(vL.z)) + smoothstep(.64,.81,abs(vL.x))) + (1.-smoothstep(.035,.096,abs(vL.y-.08)));',
        'float twin=smoothstep(.054,.022,abs(abs(vL.z)-.31))*smoothstep(.62,.50,abs(vL.x))*top;',
        'float bright=mix(2.2,.94,smoothstep(12.,60.,vS));',
        'o=mix(c*(.44+.75*top),vec3(bright),clamp(edge+twin,0.,1.));',
        '}if(vG<-.5)o='].join(' '));
      break;
    }
  }
  return s;
}
const bridge={name:'guitar-preview',setup(b) {
  b.onResolve({filter:/^guitar-(controls|frets)$/},args=>({path:path.join(dir,args.path.replace('guitar-','')+'.mjs')}));
  b.onLoad({filter:/[\\/]src[\\/](worlds[\\/])?(main|notes|stage|shaders|hud|autoplay|judge|city|space)\.js$/},args=>({
    contents:convert(path.basename(args.path),fs.readFileSync(args.path,'utf8').replaceAll('\r\n','\n')),loader:'js'
  }));
  b.onLoad({filter:/sol-de-janeiro\.json$/},args=>({contents:JSON.stringify(five(JSON.parse(fs.readFileSync(args.path,'utf8')))),loader:'json'}));
}};
const js=(await build({absWorkingDir:base,entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2022',loader:{'.mp3':'base64'},legalComments:'none',plugins:[bridge]})).outputFiles[0].text;
const font=fs.readFileSync(path.join(base,'node_modules/@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2')).toString('base64');
let html=source('src/index.html');
html=edit(html,'/*FONT*/','@font-face{font-family:Anybody;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:100 900;font-stretch:50% 150%}');
html=edit(html,'<title>Drop Everything</title>','<title>Drop Everything · Five-fret guitar</title>');
const labels=colors.map((color,i)=>'<span style="--f:'+color+'" data-fret="'+i+'">'+'ASDFG'[i]+'</span>').join('');
html=between(html,'<div id="keys">','<div id="ready"','<div id="keys">'+labels+'</div>\n');
html=between(html,'<ol class="how">','<div class="row"><button id="play"',[
  '<div class="instructions">',
  '<div id="neck"><span id="device">Keyboard guitar</span>'+labels+'</div>',
  '<p>Hold the matching frets and strum <b>↑</b> or <b>↓</b>. Keep holding long notes.</p>',
  '<p>On Hard, <strong>white rims</strong> let you tap the fret without a strum.</p>',
  '<p>At a gate, hold all five and release on the beat.</p></div>'
].join(''));
html=edit(html,'</style>',sourceFromHere('preview.css')+'</style>');
html=edit(html,'/*GAME*/',js.replaceAll('</script','<\\/script'));
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,html);console.log('Guitar preview built',target);
function sourceFromHere(p){return fs.readFileSync(path.join(dir,p),'utf8')}
