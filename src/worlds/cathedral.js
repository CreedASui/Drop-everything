// A cathedral of glass. Columns, arches and windows pass exactly on the beat, the sun throws colored light across the
// floor, a choir sways between the candles, the organ shows the music, and a rose window turns at the far end.
// The rides: the board rolls through between two rows of great chandeliers, which its wind sets swinging, it tears the music sheets out of the
// singers' hands, banners fly up, candles duck, and the whole choir looks after the player.
import * as THREE from 'three';
import { world, prop, strip, sky, rand, beatPlaces, SPEED } from '../shaders.js';
import { kit, box, tube, ball, hoop, taper, spin, sheet, stalk, pearl, bead, turned } from '../kit.js';
import { moves, clear } from '../rides.js';

const PALETTES = [
  // shadow, daylight, far haze, glass A, glass B, gold, floor, vault
  ['#1d1540', '#9a8ff0', '#43328c', '#ff3f7a', '#35c8ff', '#ffb648', '#3a2f66', '#1a2276'],     // moonlight and candles
  ['#4a3350', '#ffe0b8', '#b9698a', '#ff5f38', '#1fc4e0', '#ffc04a', '#8d6f66', '#2448b4'],     // the morning sun
];
const TAU = Math.PI * 2, FLOOR = -.4, LINE = 12.5, WALL = 20, CAP = 21, TOP = 36, BAY = 19.4;      // columns, windows, where the arches start, and their highest point

const LIGHT = /* glsl */`
// Thirteen pews a second rush past the player. Close by they are dimmed, or the corners of the picture would flicker.
float close_(float s){return mix(.40,1.,smoothstep(-2.,40.,s));}
vec3 lit(vec3 c,vec3 N,float h){float up=N.y*.5+.5;return c*(uP[0]*(.45+.55*up)+uP[1]*(.22+.75*sat(dot(N,normalize(vec3(-.8,.45,.38)))))+mix(uP[3],uP[4],.5+.5*N.x)*.26+uP[5]*(.42*exp(-max(h,0.)*.13))*(.92+.08*sin(uTime*9.+h)));}
// A pointed window, w half as wide, with its arch starting at height h. Below 0 is inside.
float ogive(vec2 p,float w,float h){return p.y<h?max(abs(p.x)-w,-p.y):max(length(p-vec2(-w,h)),length(p-vec2(w,h)))-2.*w;}
// Pieces of colored glass with lead between them: small diamonds, and a flower, star or wheel in every row.
vec3 stained(vec2 p,float seed){
 const float TALL=4.2;float row=floor(p.y/TALL);vec2 q=vec2(p.x,p.y-(row+.5)*TALL);float id=hash(row*3.7+seed*17.),r=length(q),an=atan(q.x,q.y);
 vec2 g=vec2(p.x+p.y,p.x-p.y)*1.15,gf=abs(fract(g)-.5);float h=hash2(floor(g)+seed*31.),lead=smoothstep(.40,.46,max(gf.x,gf.y));
 vec3 c=mix(uP[4]*.8,uP[7]*1.5,h);c=mix(c,mix(uP[3],uP[5],step(.5,fract(h*9.))),step(.78,h));
 if(r<1.72){float k=id<.34?6.:id<.67?8.:12.,pet=.42+.72*pow(.5+.5*cos(an*k),.8),sg=fract(an/TAU*k+.5);
  if(r>1.30){c=mix(uP[5],uP[3],step(.5,fract(floor(an/TAU*k*2.+.01)*.5)));lead=smoothstep(.06,.02,min(abs(r-1.30),abs(r-1.70)));lead=max(lead,smoothstep(.04,.01,abs(fract(an/TAU*k*2.)-.5)-.47));}
  else if(r<.30){c=uP[5]*1.25;lead=smoothstep(.06,.02,abs(r-.29));}
  else{c=r<pet?mix(uP[3],id<.5?uP[5]:uP[4],step(.72,r/pet)):uP[7]*1.3;lead=max(smoothstep(.05,.015,abs(r-pet)),smoothstep(.05,.02,abs(r-.30)));}}
 return c*(1.-.94*lead)*(.74+.5*noise(p*1.9+seed*9.));}
// A whole window: three tall lights and a round one above them. The last number is 1 where light comes through.
vec4 window3(vec2 p,float w,float h,float seed){
 float o=ogive(p,w,h);if(o>0.)return vec4(0.);float bar=w/3.,k=floor((p.x+w)/(2.*bar)),lx=p.x+w-(k+.5)*2.*bar,st=0.;vec3 c=stained(vec2(lx,p.y+k*1.4),seed+k*.31);
 if(p.y<h)st=max(step(bar-.15,abs(lx)),step(h-3.,p.y)*step(0.,ogive(vec2(lx,p.y),bar-.15,h-3.)));
 vec2 q=p-vec2(0.,h+w*.52);float r=length(q),R=w*.52;if(p.y>h-.2){st=max(st,smoothstep(.16,.10,abs(r-R)));if(r<R){float an=atan(q.x,q.y),pet=R*(.42+.5*pow(.5+.5*cos(an*8.),.7));c=r<R*.2?uP[5]*1.3:r<pet?mix(uP[3],uP[5],step(.66,r/pet)):uP[4];st=max(st,max(smoothstep(.13,.07,abs(r-pet)),smoothstep(.12,.06,abs(r-R*.2))));}}
 st=max(st,step(-.26,o));return vec4(c*(1.-st),1.-st);}
vec3 blocks(vec2 p,vec3 a){float row=floor(p.y/1.5);vec2 f=vec2(p.x/3.1+.5*mod(row,2.),p.y/1.5);float j=max(smoothstep(.47,.5,abs(fract(f.x)-.5)),smoothstep(.45,.5,abs(fract(f.y)-.5)));return a*(.82+.3*hash2(vec2(floor(f.x),row)))*(1.-.45*j)*(.9+.2*noise(p*3.));}
`;

// A bundle of thin shafts, with a base, two rings and a leafy capital.
function column() {
  const shaft = sheet((u, v) => { const a = u * TAU, R = .96 + .26 * Math.abs(Math.cos(a * 4)) ** .7; return [-Math.sin(a) * R, 1.5 + v * (CAP - 3.2), Math.cos(a) * R]; }, 48, 1), ring = y => turned([[1.1, y - .22], [1.42, y], [1.1, y + .22]], 20);
  const leaves = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [taper(.9, 1.5, .3, .25, .3, 0, 0, 0, .45).rotateY(a).translate(Math.sin(a) * 1.25, CAP - 1.1, Math.cos(a) * 1.25), 2]; });
  return kit([[shaft, 0], [turned([[2, 0], [2, .5], [1.75, .6], [1.75, 1], [1.35, 1.25], [1.3, 1.5]], 8), 1], [ring(7.6), 1], [ring(14), 1], [turned([[1.15, CAP - 2], [1.3, CAP - 1.7], [1.75, CAP - .5], [2.15, CAP - .35], [2.15, CAP + .2], [0, CAP + .2]], 8), 1], ...leaves]);
}
const arch = k => Math.sqrt(Math.max(0, 1 - Math.abs(k) ** 2.3));
// The ceiling between four columns: crossing ribs with a gold star where they meet, and painted vaults between them.
function vault() {
  const parts = [[sheet((u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return [x * LINE, CAP + (TOP - CAP) * Math.max(arch(x), arch(z)), z * BAY / 2]; }, 14, 12), 0]];
  const rib = (at, thick, n = 10) => { for (let i = 0; i < n; i++) parts.push([stalk(at(i / n * 2 - 1), at((i + 1) / n * 2 - 1), thick, thick, 4), 1]); }, y = k => CAP - .25 + (TOP - CAP) * arch(k);
  rib(k => [k * LINE, y(k), k * BAY / 2], .30); rib(k => [k * LINE, y(k), -k * BAY / 2], .30); rib(k => [k * LINE, y(k) - .1, BAY / 2], .52, 12);
  for (const s of [-1, 1]) rib(k => [s * (LINE + (k + 1) / 2 * (WALL - LINE)), CAP - .2 + 5 * arch(k), BAY / 2], .36, 6);
  parts.push([turned([[0, 0], [.9, .1], [1.1, .5], [.6, .8]], 10).translate(0, TOP - .8, 0), 2]); return kit(parts);
}
function pew() { return kit([[box(5.1, .13, .85, 0, .92, -.1), 0], [box(5.1, 1.25, .1, 0, 1.35, .36), 0], [box(5.1, .1, .3, 0, 1.98, .42), 1], [box(5.1, .1, .3, 0, .3, .5), 0], ...[-1, 1].flatMap(s => [[taper(.17, 1.9, 1.2, .17, .7, s * 2.6, .95, .05), 1], [pearl(.17, s * 2.6, 2.02, .05), 2], [box(.03, .5, .5, s * 2.7, 1.1, .05), 2]]), ...[-1.6, 0, 1.6].map(x => [box(.05, .8, .04, x, 1.35, .43), 1])]); }
// One of the choir, with a candle and a book.
const singer = () => kit([[turned([[.44, 0], [.37, .5], [.3, 1.1], [.24, 1.38], [.08, 1.5]], 10), 0], [turned([[.30, 1.02], [.34, 1.1], [.3, 1.36], [.1, 1.5]], 10), 1], [ball(.175, 0, 1.68, 0, 10), 2], [ball(.195, 0, 1.73, -.05, 8), 3], [stalk([.27, 1.3, 0], [.3, 1.02, .28], .09, .08, 5), 0], [stalk([.3, 1.02, .28], [.1, 1.14, .42], .08, .05, 5), 0], [stalk([-.27, 1.3, 0], [-.3, 1.02, .28], .09, .08, 5), 0], [stalk([-.3, 1.02, .28], [-.1, 1.14, .42], .08, .05, 5), 0], [spin(box(.36, .05, .26), 'x', .55).translate(-.08, 1.2, .46), 4], [stalk([.2, 1.1, .44], [.2, 1.38, .44], .035, .035, 5), 5], [pearl(.045, .2, 1.47, .44).scale(1, 1, 1), 6]]);
const flame = (x, y, z, k = 1) => pearl(.075 * k, 0, 0, 0).scale(1, 1.9, 1).translate(x, y, z);
const stand = () => kit([[turned([[.36, 0], [.34, .07], [.1, .16], [.05, .3], [.05, .8], [.1, .9], [.05, 1], [.05, 1.5], [.2, 1.62], [.2, 1.68], [0, 1.68]], 8), 0], [stalk([0, 1.66, 0], [0, 2.15, 0], .075, .07, 6), 1], [flame(0, 2.28, 0), 2]]);
function chandelier() {
  const parts = [[hoop(3.3, .11, 0, 0, 0, 26, 5).rotateX(Math.PI / 2), 0], [hoop(1.9, .09, 0, 0, 0, 20, 5).rotateX(Math.PI / 2).translate(0, 1.5, 0), 0], [stalk([0, 5.4, 0], [0, 19, 0], .06, .06, 4), 0], [turned([[0, -1.5], [.25, -1.2], [.1, -.6], [.35, 0], [.12, .8], [.1, 5.4]], 8), 0]];
  for (const [n, R, y] of [[14, 3.3, .1], [8, 1.9, 1.6]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * R, z = Math.sin(a) * R; parts.push([stalk([x, y, z], [x, y + .55, z], .075, .07, 4), 1], [flame(x, y + .72, z, 1.25), 2]); if (i % 2 === 0) parts.push([stalk([x, y, z], [x * .05, 5.3, z * .05], .035, .035, 3), 0]); }
  return kit(parts);
}
// A stone angel that blows a golden horn.
function angel() {
  const wing = s => sheet((u, v) => { const a = .5 + v * 1.5, L = (.75 + 1.25 * Math.sin(Math.PI * Math.min(1, v * .8 + .12))) * (1 - .10 * Math.abs(Math.sin(v * 15))); return [s * (.12 + Math.sin(a) * L * u), 1.25 + Math.cos(a) * L * u + .2 * u, -.22 - .35 * u * u]; }, 4, 10);
  return kit([[turned([[.5, 0], [.4, .35], [.33, .9], [.36, 1.2], [.26, 1.42], [.09, 1.52]], 12), 0], [ball(.18, 0, 1.7, .02, 10), 0], [ball(.2, 0, 1.76, -.05, 8), 0], [wing(1), 1], [wing(-1), 1], [hoop(.27, .022, 0, 0, 0, 18, 4).rotateX(1.35).translate(0, 2.06, -.03), 3], [stalk([.28, 1.32, 0], [.2, 1.5, .5], .09, .07, 5), 0], [stalk([-.28, 1.32, 0], [-.12, 1.45, .6], .09, .07, 5), 0], [stalk([0, 1.63, .18], [0, 1.9, 1.3], .035, .05, 6), 2], [turned([[.05, 0], [.1, .2], [.3, .36]], 10).rotateX(1.33).translate(0, 1.89, 1.25), 2], [turned([[.05, -.75], [.2, -.5], [.5, -.16], [.56, 0], [0, 0]], 8), 2]]);
}
function organ() {
  const parts = [[box(15, 1.5, 2.2, 0, .75, 0), 1], [box(15.6, .35, 2.6, 0, 1.6, 0), 2], [box(.6, 11.5, 1.8, -7.5, 6.6, 0), 1], [box(.6, 11.5, 1.8, 7.5, 6.6, 0), 1]];
  for (let i = 0; i < 15; i++) { const k = Math.abs(i - 7), tall = 12.6 - [0, 1.6, 3.2, 4.6, 3.4, 2, .6, 2.4][k], R = .40 + .02 * (i % 3), x = (i - 7) * .98; parts.push([turned([[.06, 1.8], [R, 3], [R, tall], [R * .84, tall]], 9).translate(x, 0, .35), 10 + i], [taper(R * .9, .55, .1, R * .4, .1, x, 3.35, .35 + R * .97), 3]); }
  for (const x of [-7.5, 7.5]) parts.push([taper(1.4, 1.5, 1.4, .1, .1, x, 13.1, 0), 2], [pearl(.28, x, 14, 0), 2]); return kit(parts);
}
const dove = () => kit([[ball(1, 0, 0, 0, 8).scale(.15, .13, .4), 0], [ball(.11, 0, .07, -.38, 7), 0], [bead(.045, 0, .05, -.5), 2], [sheet((u, v) => [(u - .5) * .36 * v, .02, .3 + v * .4], 1, 1), 0], ...[-1, 1].map(s => [sheet((u, v) => [s * (.08 + v * .95), .05, -.18 + v * .12 + (u - .5) * (.46 - v * .34)], 2, 4), 1])]);
const bells = () => kit([[box(13, .5, .7, 0, .2, 0), 1], ...[-4.3, 0, 4.3].flatMap((x, i) => { const k = [1, 1.25, .85][i]; return [[turned([[0, 0], [.5 * k, -.1], [.85 * k, -.5 * k], [1.0 * k, -1.5 * k], [1.3 * k, -2.3 * k], [1.62 * k, -2.75 * k], [1.5 * k, -2.75 * k]], 18).translate(x, 0, 0), 2 + i * .01], [stalk([x, -.4, 0], [x, -2.9 * k, 0], .06, .06, 4), 1], [pearl(.24 * k, x, -2.95 * k, 0), 1]]; })]);

export function cathedral(song) {
  // The board takes off down the nave, rolls under the vault, and comes in from above.
  const fly = moves(song, 'cathedral', [{ bar: 2, beats: 8, up: 12, spin: 1, visit: 0 }, { bar: 1, beats: 5, up: 8, visit: 1 }, { bar: 0, from: 14, visit: 2 }, { bar: 4, beats: 8, up: 13, spin: -1, visit: 2 }]);
  const r = rand(1163), w = world({
    palettes: PALETTES, fog: [60, 262], ride: fly, board: 'mix(uP[3],uP[4],.5+.5*sin(d*.06))',
    haze: `return mix(uP[2]*.42,uP[2]*.95,smoothstep(-.25,.55,d.y));`,
    turn: d => .30 * Math.sin(d * .0055) + .07 * Math.sin(d * .018), climb: d => .11 * Math.sin(d * .0071) + .03 * Math.sin(d * .021), bank: d => .13 * Math.sin(d * .0093 + 1),
  });
  w.glsl += LIGHT;
  const r2 = rand(815), more = () => [r2(), r2(), r2(), r2()], num = x => x.toFixed(4), rolls = fly.list.filter(m => m.ride === 'corkscrew');
  w.move += `
  // Candle flames lean away from the board and get small, so strong is its wind. y0 is where the wick is.
  void blown(float y0,float x,float y,float s,inout vec3 q){float g=gust(x,y,s);q.y=y0+(q.y-y0)*(1.-.72*smoothstep(.25,.85,g));q.x+=sign(x-boardAt(s).x)*(q.y-y0)*1.3*g;q.z-=(q.y-y0)*.9*g;}
  `;
  const step = (song.beats.at(-1) - song.beats[0]) / (song.beats.length - 1) * SPEED, every = Math.max(1, Math.ceil(15.5 / step)), beats = beatPlaces(song, 'cathedral', every), bays = beats.slice(1).map((d, i) => ({ d: (d + beats[i]) / 2, long: d - beats[i], i })).filter(b => b.long < step * every * 1.5), both = [-1, 1], FLAME = `vec3(1.,.66,.26)*(2.1+.5*sin(uTime*11.+vR.x*40.+vU.x*9.))*mix(.55,1.,passing(vS))`;

  strip(w, { left: -WALL - 1, right: WALL + 1, y: FLOOR, across: 8, paint: `
    vec2 t=vec2(x,d)/2.42,f=abs(fract(t)-.5);float chk=mod(floor(t.x)+floor(t.y),2.),vein=abs(noise(vec2(x,d)*.55+chk*9.)-.5);vec3 m=mix(uP[6]*.42,uP[6]*1.15,chk)*(.84+.3*noise(vec2(x,d)*2.))*(1.-.35*smoothstep(.05,.0,vein));
    m=mix(m,uP[5]*.8,(smoothstep(.03,.0,abs(f.x+f.y-.34))*(1.-chk)+smoothstep(.012,.0,.5-max(f.x,f.y))*.5)*smoothstep(95.,15.,s)*.8);col=lit(m,vec3(0.,1.,0.),.3);
    float far=x+${WALL}.,dd=d+far*.24,bay=floor(dd/${BAY});vec4 g=window3(vec2(dd-(bay+.5)*${BAY},far*1.02-1.),6.4,21.,hash(bay));col+=g.rgb*(.42+.5*uLife)*uP[1]*(.95+.22*uPulse.x*uLife);
    col+=uP[5]*exp(-abs(abs(x)-5.5)*1.3)*.22*(.8+.2*sin(d*1.3+uTime*7.));col+=hitLight(0.,s,1.)*exp(-abs(x)*.09)*.24;col*=close_(s);` });
  strip(w, { left: -4.7, right: 4.7, y: 0, clear: true, order: 3, paint: `
    float e=abs(x),ln=fwidth(x);col=mix(uP[7],uP[0],.55)*.30;a=.82;col+=uP[5]*.5*laneLines(x,ln);vec2 q=vec2(x/LW,d/LW);q=abs(fract(q)-.5);col+=uP[5]*.16*smoothstep(.03,.0,abs(q.x+q.y-.5))*smoothstep(90.,20.,s);
    float on=step(s,uMeter*150.);col+=mix(uP[4],uP[5],on)*smoothstep(.2+ln,.05,abs(e-4.5))*(1.+1.8*on);col+=hitLight(x,s,0.);` });

  // The great windows. Every hit sends its color down the rows.
  prop(w, { shape: new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), loop: 0, items: bays.flatMap(b => both.map(s => ({ at: [s * WALL, FLOOR, b.d, -s * Math.PI / 2], size: [b.long + .1, 46, 1, 0], r: [hash(b.i * 2 + (s > 0)), s, 0, 0] }))), paint: `
    vec2 p=vQ.xy-vec2(0.,2.6);vec4 g=window3(p,6.9,21.5,vR.x);float o=ogive(p,6.9,21.5);col=lit(blocks(vQ.xy,uP[1]*.5+.14),N,vQ.y)*(.55+.45*smoothstep(0.,1.6,o));col=mix(col,uP[1]*.5,smoothstep(.5,.3,abs(o-.35))*.35);
    float side=vR.y<0.?1.:.72,wave=.8+.35*noise(vec2(vS*.03-uTime*.5,p.y*.06));if(g.a>.5)col=g.rgb*side*wave*(1.05+.85*uLife+.22*uPulse.x*uLife)*mix(.62,1.,passing(vS))+g.rgb*hitLight(0.,vS,1.)*.6;` });
  prop(w, { shape: column(), loop: 0, items: beats.flatMap(d => both.map(s => ({ at: [s * LINE, FLOOR, d, 0], size: [1, 1, 1, 0], r: [r(), s, 0, 0] }))), paint: `
    vec3 st=mix(vec3(.80,.77,.74),uP[1],.35)*(.86+.25*noise3(vW*.8));if(vPart>1.5)st=mix(uP[5],st,.25);col=lit(st,N,vU.y)*(.72+.28*smoothstep(.0,.4,abs(N.y)+abs(cos(atan(vU.x,vU.z)*4.))));col+=mix(uP[3],uP[4],step(0.,vR.y))*pow(1.-sat(dot(N,V)),3.)*.35+hitLight(0.,vS,1.)*.14;` });
  prop(w, { shape: vault(), loop: 0, double: true, items: bays.map(b => ({ at: [0, FLOOR, b.d, 0], size: [1, 1, b.long / BAY, 0], r: [r(), 0, 0, 0] })), paint: `
    vec3 F=dot(N,V)<0.?-N:N;if(is(vPart,0.)){vec2 g=vU.xz*.62,c=floor(g),f=fract(g)-.5;float an=atan(f.x,f.y),st=smoothstep(.02,-.02,length(f)-.17*(.62+.38*cos(an*5.))),tw=.65+.35*sin(uTime*2.+hash2(c)*40.);col=uP[7]*(.34+.5*sat(F.y*.5+.5)+.25*abs(vU.x)/12.)+mix(uP[3],uP[4],step(0.,vU.x))*.07;col=mix(col,uP[5]*(.75+.9*uLife*tw),st);col*=.6+.4*smoothstep(.0,.07,abs(abs(vU.x)/${LINE.toFixed(1)}-abs(vU.z)/${(BAY / 2).toFixed(2)}));}
    else col=is(vPart,2.)?uP[5]*(.8+.7*uLife*uPulse.y):lit(mix(vec3(.82,.78,.74),uP[1],.35),F,14.);col+=hitLight(0.,vS,1.)*.10;` });

  const rows = []; for (let i = 0; i < 92; i++) for (const s of both) rows.push({ at: [s * 8.5, FLOOR, i * 300 / 92, 0], size: [1, .62, 1, 0], r: [r(), s, 0, 0] });
  prop(w, { shape: pew(), items: rows, paint: `vec3 wd=mix(vec3(.30,.15,.08),vec3(.46,.25,.13),noise(vec2(vU.x*1.5+vU.z*2.,vU.y*9.)+vR.x*9.));if(is(vPart,1.))wd*=.72;if(is(vPart,2.))wd=uP[5]*.8;col=lit(wd*1.5,N,1.)+uP[5]*pow(sat(dot(reflect(-V,N),normalize(vec3(-.4,.8,-.3)))),14.)*.25+hitLight(0.,vS,1.)*.18;col*=close_(vS);` });
  const choir = []; for (let i = 0; i < 92; i++) for (const s of both) if (r() < .62) for (let k = 0; k < 3; k++) if (r() < .72) choir.push({ at: [s * (6.9 + k * 1.55 + r() * .3), FLOOR, i * 300 / 92 + 1.35, -s * (.35 + r() * .6)], size: [1.16, 1.1 + r() * .22, 1.16, 0], r: [r(), s, k, r()] });
  prop(w, { shape: singer(), items: choir, vertex: `vec2 b=boardAt(s);float near=smoothstep(3.,8.,b.y)*gust(A.x,A.y+2.,s);if(is(part,6.))blown(1.42*B.y,A.x,A.y+1.,s,q);yaw=mix(A.w,atan(b.x-A.x,s),.75);if(is(part,4.)&&R.w<near*.9+.12)q*=0.;      // their heads follow the board, and their music is gone
    float sw=sin(uBar*TAU+A.z*.02)*.10*q.y*(.5+.8*uLife);q.x+=sw;q.y*=(1.+.035*uPulse.y*uLife)*(1.-.22*near);if(part>3.5)q.y+=.05*uPulse.y;`, paint: `
    vec3 robe=vR.w<.36?uP[3]:vR.w<.70?mix(uP[7],uP[4],.25)*1.2:vec3(.92,.88,.84),c=robe*(.75+.25*sin(atan(vU.x,vU.z)*12.));if(is(vPart,1.))c=vR.w<.70?vec3(.95,.92,.88):uP[5];vec3 skin=mix(vec3(.95,.72,.55),vec3(.42,.26,.18),hash(vR.x*31.));
    if(is(vPart,2.)){c=skin;if(vU.z>.05){float m=length((vU.xy-vec2(0.,1.615))*vec2(1.,1./(.35+1.5*uMusic.y)));if(m<.042)c=vec3(.16,.03,.05);if(abs(vU.y-1.70)<.010&&abs(abs(vU.x)-.065)<.035)c*=.25;}}if(is(vPart,3.))c=mix(vec3(.10,.06,.05),vec3(.75,.5,.25),hash(vR.x*57.));
    if(is(vPart,4.))c=N.y>.3?vec3(.95,.93,.85):uP[5]*.6;if(is(vPart,5.))c=vec3(.95,.92,.82);col=lit(c,N,1.2)+c*uP[5]*.30*sat(dot(N,normalize(vec3(.2,-.1,1.))))*(.8+.2*sin(uTime*10.+vR.x*20.));if(is(vPart,6.))col=${FLAME};col+=hitLight(0.,vS,1.)*.22;col*=close_(vS);` });
  const lights = []; for (let i = 0; i < 40; i++) for (const s of both) lights.push({ at: [s * 5.45, FLOOR, i * 7.5, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] });
  prop(w, { shape: stand(), items: lights, vertex: `if(is(part,2.))blown(2.16,A.x,A.y+2.,s,q);`, paint: `col=is(vPart,2.)?${FLAME}:is(vPart,1.)?lit(vec3(.95,.92,.82),N,1.)+uP[5]*.5*smoothstep(1.7,2.15,vU.y):lit(uP[5],N,1.)+vec3(1.,.9,.7)*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,.7,.4)))),12.)*.7;col*=close_(vS);` });
  const hanging = clear(fly, bays.filter(b => b.i % 4 === 2).map(b => ({ at: [0, 16.2, b.d, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] })), 3); w.passes = hanging.map(c => c.at[2]);
  prop(w, { shape: chandelier(), loop: 0, items: hanging, vertex: `float sg=.07*sin(uBar*TAU+A.z*.01)*(1.+uLife);q.y-=19.;q.xy=rot(sg)*q.xy;q.y+=19.;`, paint: `col=is(vPart,2.)?${FLAME}:is(vPart,1.)?vec3(.95,.90,.78)*.8:lit(uP[5],N,8.)+uP[5]*.25+hitLight(0.,vS,1.)*.2;` });
  prop(w, { shape: angel(), loop: 0, double: true, items: beats.filter((_, i) => i % 2).flatMap((d, i) => both.map(s => ({ at: [s * (LINE - 1.55), 8.4, d, -s * .75], size: [1.45, 1.45, 1.45, 0], r: [r(), s, i % 2, 0] }))), paint: `vec3 F=dot(N,V)<0.?-N:N,c=vec3(.88,.85,.84)*(.85+.25*noise3(vU*4.));if(is(vPart,1.))c*=.78+.3*sin(length(vU.xy-vec2(0.,1.3))*16.);if(is(vPart,2.))c=uP[5]*1.2;col=lit(c,F,5.)*1.15+hitLight(0.,vS,1.)*.16;if(is(vPart,3.))col=uP[5]*(1.1+1.2*uLife*uPulse.y);` });
  // The organ. Each pipe is lit up to the level of the music: bass outside, high notes in the middle.
  prop(w, { shape: organ(), loop: 0, items: bays.filter(b => b.i % 12 === 7).flatMap((b, i) => both.map(s => ({ at: [s * 16.8, FLOOR, b.d, -s * 1.15], size: [1, 1, 1, 0], r: [r(), s, i, 0] }))), paint: `
    vec3 c=is(vPart,1.)?vec3(.34,.17,.09)*(.8+.4*noise(vU.xy*vec2(1.,6.))):uP[5];col=lit(c,N,2.)+hitLight(0.,vS,1.)*.15;if(vPart>9.5){float k=abs(vPart-17.)/7.,e=k>.66?uMusic.x:k>.3?uMusic.y:uMusic.z,h=(vU.y-2.)/10.;col=lit(mix(vec3(.86,.84,.80),uP[5],.45),N,3.)+vec3(1.,.95,.85)*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,.3,.8)))),10.)*.8;
    col+=mix(uP[4],uP[3],sat(h*1.3))*smoothstep(.03,-.03,h-e*(.35+.85*uLife))*(.35+1.0*uLife);}if(is(vPart,3.))col=vec3(.02);` });
  prop(w, { shape: bells(), loop: 0, items: bays.filter(b => b.i % 24 === 16).map(b => ({ at: [0, 23.5, b.d, 0], size: [1, 1, 1, 0], r: [r(), 0, 0, 0] })), vertex: `if(part>1.5||position.y<-.35){float o=sin(uBar*TAU+floor((position.x+6.4)/4.3)*2.1)*.62;q.yz=rot(o)*q.yz;n.yz=rot(o)*n.yz;}`, paint: `vec3 c=vPart>1.5?mix(vec3(.72,.44,.18),uP[5],.45)*(.85+.3*step(.5,fract(vU.y*1.6))):vec3(.28,.15,.09);col=lit(c,N,6.)*1.2+vec3(1.,.85,.6)*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,.2,.8)))),9.)*.6+hitLight(0.,vS,1.)*.2;` });
  const birds = []; for (let i = 0; i < 18; i++) birds.push({ at: [(r() - .5) * 19, 7.5 + r() * 9, r() * 300, 0], size: [1.15, 1.15, 1.15, 0], r: [r(), 13 + r() * 16, r(), r()] });
  prop(w, { shape: dove(), items: birds, double: true, vertex: `s=mod(A.z-uCam+uTime*R.y,uLoop)-26.;A.xy=aside(A.xy,s,7.);float ph=uTime*13.+R.x*30.;if(is(part,1.))q.y+=sin(ph)*abs(position.x)*.85*B.x;A.y+=sin(ph-1.)*.10+sin(uTime*.7+R.x*20.)*.8;A.x+=sin(uTime*.5+R.z*20.)*2.;`, paint: `vec3 F=dot(N,V)<0.?-N:N;col=is(vPart,2.)?vec3(1.,.55,.2):lit(vec3(1.),F,6.)*1.3+uP[1]*.15;` });

  // ---- On the rides.
  // Great chandeliers hang on both sides of every roll, as high as the board when it's upside down. The wind pushes them away. They're heavy and hang on long chains, so they start slowly and swing for a long time.
  const lamps = rolls.flatMap(m => bays.filter(b => b.d > m.from + .30 * (m.to - m.from) && b.d < m.from + .76 * (m.to - m.from)).flatMap(b => both.map(k => ({ at: [k * 11, 12.6, b.d, 0], size: [1, 1, 1, 0], r: [r2(), k, r2(), 0] }))));
  prop(w, { shape: chandelier(), loop: 0, items: lamps, fixed: true, vertex: `float t=max((46.-s)/uSpeed,0.),near=smoothstep(24.,9.,length(vec2(A.x,A.y)-boardAt(s))),a1=R.y*.30*near*smoothstep(0.,.5,t)*sin(.72*t)*exp(-.08*t)+.02*sin(uTime*.7+R.x*20.);q.y-=19.;q.xy=rot(-a1)*q.xy;n.xy=rot(-a1)*n.xy;q.yz=rot(-.5*abs(a1))*q.yz;q.y+=19.;if(is(part,2.))q.xy-=vec2(R.y*.5,.1)*near*smoothstep(.2,.8,t)*.45;`, paint: `col=is(vPart,2.)?${FLAME}*mix(.6,1.,smoothstep(4.,20.,length(vW-uEye))):is(vPart,1.)?vec3(.80,.75,.62)*.7:lit(mix(uP[5],vec3(.30,.20,.10),.35),N,8.)*.9+uP[5]*.12+hitLight(0.,vS,1.)*.12;` });
  // Music sheets. The wind tears them off, and then they're light: they slow down, rock from side to side and sink.
  const sheets = rolls.flatMap(m => Array.from({ length: 230 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * (6.6 + r2() * 3.8), 1, m.from - 12 + (m.to - m.from + 10) * (i + r2()) / 230, 0], size: more(), r: more() })));
  prop(w, { shape: sheet((u, v) => [(u - .5) * .95, .10 * Math.sin(u * 3.1), (v - .5) * 1.25], 3, 1), loop: 0, items: sheets, double: true, fixed: true, vertex: `float g=max((32.-s)/uSpeed-.25*B.w,0.),dr=(1.-exp(-1.5*g))/1.5,w1=g*(2.2+1.5*B.x)+B.y*6.,m=sign(A.x);A.x+=m*(1.+3.5*R.x)*dr+sin(w1)*.9*min(g,1.);A.y+=(9.+13.*R.y)*dr-1.15*g+.35*cos(2.*w1)*min(g,1.);s+=uSpeed*(.25+.4*R.z)*dr;
    vec2 o=A.xy-vec2(0.,7.);A.xy=mix(A.xy,vec2(0.,7.)+o*max(1.,10.5/max(length(o),.1)),smoothstep(0.,.5,g));q=position*(1.35+.6*B.z);q.xy=rot(.9*sin(w1+.6)*min(g*2.,1.)+R.w*.6)*q.xy;q.yz=rot(g*(1.5+4.*R.w*R.w)+R.y*6.)*q.yz;n=vec3(.0,1.,.0);n.xy=rot(.9*sin(w1+.6))*n.xy;n.yz=rot(g*(1.5+4.*R.w*R.w)+R.y*6.)*n.yz;if(g<=0.)s=-99.;`, paint: `N=dot(N,V)<0.?-N:N;vec2 p=vec2(vU.x/.95+.5,vU.z/1.25+.5);float in_=step(.1,p.x)*step(p.x,.9)*step(.08,p.y)*step(p.y,.92),row=fract(p.y*5.),line=step(abs(fract(row*9.)-.5),.12)*step(.15,row)*step(row,.72),dot1=step(length(vec2(fract(p.x*9.)-.5,(row-.25-.4*hash2(floor(vec2(p.x*9.,p.y*5.))+floor(vR.x*90.)))*2.2)),.24);col=lit(mix(vec3(.66,.60,.50),vec3(.13,.10,.12),in_*max(line*.5,dot1)),N,3.)*1.1;col*=mix(.55,1.,smoothstep(4.,20.,length(vW-uEye)));` });
  // Long banners between the columns. They hang still until the board's wind gets hold of them.
  const flags = bays.filter(b => b.i % 2).flatMap(b => both.map(m => ({ at: [m * 9.9, 20.3 + FLOOR, b.d, 0], size: [3.3, 11.8, 1, 0], r: [r2(), m, b.i % 4 > 1 ? 1 : 0, r2()] })));
  prop(w, { shape: sheet((u, v) => [u - .5, -v + (v > .99 ? -.07 * Math.abs(u * 2 - 1) : 0) + (v > .99 ? .07 : 0), 0], 6, 14), loop: 0, items: flags, double: true, fixed: true, vertex: `float v=-position.y,g=gust(A.x,A.y-7.,s),k=v*v,ph=uTime*(3.+9.*g)-v*6.+R.x*30.;q.x+=R.y*3.4*g*k+.12*sin(uTime*.9+R.w*20.+v*2.)*v;q.z+=-5.5*g*k+sin(ph)*(.10+1.1*g)*v+.35*sin(ph*.7+position.x*3.)*(.2+g)*v;q.y+=3.2*g*g*k*v;n=normalize(vec3(.25*cos(ph*.7+position.x*3.),.1+.5*g,1.));`, paint: `N=dot(N,V)<0.?-N:N;vec2 p=vec2(vU.x*3.3,(vU.y+.5)*11.8);float r1=length(p-vec2(0.,1.2)),an=atan(p.x,p.y-1.2),edge=min(1.65-abs(p.x),min(5.9+p.y,5.9-p.y)),rose=smoothstep(.10,.03,abs(r1-(.72+.30*cos(an*8.))))+smoothstep(.09,.03,abs(r1-1.28))+step(r1,.22),bar=smoothstep(.10,.04,abs(edge-.28))+step(abs(p.y+3.4),.09)+step(abs(p.y+3.9),.05);vec3 c=mix(vR.z>.5?mix(uP[3],uP[0],.45)*.75:mix(uP[7],uP[4],.18)*.9,mix(uP[5],vec3(.6,.5,.35),.4)*.8,sat(rose+bar));c*=.82+.25*noise(vec2(p.x*2.,p.y*.4)+vR.x*9.);col=lit(c,N,8.)*1.15+c*hitLight(0.,vS,1.)*.25;` });

  // Sunbeams from the left, colored by the glass.
  const plane = f => sheet(f, 6, 8), run = (v, h) => [-WALL + .6 + v * 27, FLOOR + .2 + h * (1 - v)];
  prop(w, { shape: kit([[plane((u, v) => [...run(v, 9 + u * 17), -v * 6.2]), 0], [plane((u, v) => [...run(v, 17), -v * 6.2 + (u - .5) * 11]), 1]]), loop: 0, glow: true, order: 5, fog: [70, 200], items: bays.filter(b => b.i % 2 === 0).map(b => ({ at: [0, 0, b.d, 0], size: [1, 1, 1, 0], r: [r(), r(), 0, 0] })), paint: `
    float v=sat((vU.x+${WALL}.)/27.),u=is(vPart,0.)?vU.y/max(.1,1.-v)/17.:vU.z/11.+v*.56,st=noise(vec2(u*9.+vR.x*30.,2.)),edge=is(vPart,0.)?smoothstep(.5,.62,u)*smoothstep(1.55,1.4,u):smoothstep(.5,.3,abs(u));
    col=mix(mix(uP[3],uP[4],smoothstep(.35,.65,st)),uP[1],.45)*edge*(.5+.7*noise(vec2(u*24.,uTime*.2)))*(.6+.5*noise3(vW*.4+uTime*.15))*(1.-v*.75)*(.13+.16*uLife)*smoothstep(3.,26.,vS);` });
  const dust = []; for (let i = 0; i < 260; i++) dust.push({ at: [(r() - .5) * 30, r() * 20, r() * 150, 0], size: [.035 + r() * .05, 0, 0, 0], r: [r(), r(), r(), r()] });
  prop(w, { shape: new THREE.PlaneGeometry(1, 1), items: dust, loop: 150, glow: true, order: 7, fog: [60, 120], vertex: `q=vec3(position.xy*B.x*2.,0.);A.x+=sin(uTime*.4+R.x*40.)*1.2;A.y+=sin(uTime*.3+R.y*40.)*1.2;`, paint: `col=mix(uP[1],uP[5],vR.z)*smoothstep(1.,.0,length(vU.xy)*2.)*(.45+.6*uLife);` });
  // When the crowd goes wild, pieces of glass rise from the floor and fly along.
  const bits = []; for (let i = 0; i < 170; i++) { const a = r() * TAU, R = 6.5 + r() * 9; bits.push({ at: [Math.cos(a) * R, 1 + Math.abs(Math.sin(a)) * R * .95, r() * 300, 0], size: [.25 + r() * .5, .25 + r() * .55, 1, 0], r: [r(), r(), r(), r()] }); }
  prop(w, { shape: sheet((u, v) => [(u - .5) * (1 - v), v - .4, 0], 1, 1), items: bits, double: true, vertex: `float up=smoothstep(.45,.95,uLife);A.y=mix(-4.,A.y+sin(uTime+R.x*30.)*.9,up);s=mod(A.z-uCam*.82,uLoop)-26.;float sp=uTime*(1.+R.y*2.)+R.x*40.;q.xz=rot(sp)*q.xz;n.xz=rot(sp)*n.xz;q.xy=rot(R.z*6.+sp*.4)*q.xy;`, paint: `vec3 c=uLane[int(vR.w*4.99)];col=c*(.55+.5*uPulse.y)+vec3(1.)*pow(abs(dot(N,normalize(vec3(.3,.5,.8)))),12.)*.9;col*=mix(.5,1.,passing(vS));` });
  // The far end: a rose window as tall as a house. It waits at the end of the nave, then comes closer and closer, and the
  // player flies into it exactly on the drop. That's when the picture breaks.
  const ends = song.stops.flatMap((q, i) => q.world === 'cathedral' ? [[q.t, song.stops[i + 1]?.t ?? song.seconds]] : []).map(([from, to]) => ({ at: [0, FLOOR, to * SPEED + 9, 0], size: [1, 1, 1, 0], r: [from * SPEED - 60, to * SPEED + 40, 0, 0] }));
  prop(w, { shape: new THREE.PlaneGeometry(64, 52, 8, 8).translate(0, 25, 0), loop: 0, fog: [700, 800], order: -1, items: ends, vertex: `s=uCam<R.x||uCam>R.y?-99.:min(s,244.);`, paint: `
    vec2 q=vU.xy-vec2(0.,13.2);float r=length(q),an=atan(q.x,q.y)+uTime*.05+.06*sin(uBar*TAU),R=13.6,up=1.+1.3*uTension;col=lit(blocks(vU.xy,uP[1]*.4+uP[2]*.3),vec3(0.,0.,1.),vU.y)*.8*smoothstep(64.,10.,vU.y);col=mix(col,uP[1]*.55,smoothstep(1.3,.6,abs(r-R-.9)));
    if(r<R){float k=12.,sec=fract(an/TAU*k)-.5,hw=abs(sec)*TAU/k*r,st=0.;vec3 c;if(r<2.1){float pet=1.3+.6*cos(an*8.);c=r<pet?uP[5]*1.3:uP[3];st=smoothstep(.2,.08,abs(r-pet))+smoothstep(.25,.1,abs(r-2.1));}
     else if(r<8.2){float t=(r-2.1)/6.1,leaf=(r*TAU/k*.5-.16)*sin(3.14159*pow(t*.96+.04,.7)),pl=step(hw,leaf);vec2 g=vec2(sec*9.,r*1.6);c=pl>.5?mix(uP[3],uP[5],smoothstep(.25,.0,abs(t-.55))):uP[7]*1.5;c=mix(c,uP[4],pl*step(.72,t));c*=.8+.4*hash2(floor(g)+floor(an/TAU*k));st=smoothstep(.22,.06,abs(hw-leaf))+smoothstep(.2,.06,hw)*(1.-pl)+smoothstep(.09,.03,abs(fract(g.y)-.5))*.6*pl;}
     else{float kk=24.,s2=fract(an/TAU*kk)-.5;vec2 c2=vec2(s2*TAU/kk*10.9,r-10.9);float rr=length(c2),fl=.55+.22*cos(atan(c2.x,c2.y)*6.);c=rr<1.25?(rr<fl?uP[5]*1.25:mix(uP[4],uP[3],step(.5,fract(floor(an/TAU*kk)*.5)))):uP[7]*1.4;st=smoothstep(.2,.06,abs(rr-1.25))+smoothstep(.07,.02,abs(rr-fl))+smoothstep(.2,.06,abs(r-8.3));}
     col=c*(1.-sat(st))*(.75+.55*uLife+.35*uPulse.x*uLife)*up*(.8+.3*noise(q*.9));}
    else col+=mix(uP[3],uP[5],.5)*exp(-(r-R)*.16)*(.20+.25*uLife)*up;` });
  sky(w, `col=haze(d);` );
  return w;
}
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
