// What the three worlds of Neon Perihelion share: lines of light, joints for everything that moves, and the red thread of the song, a
// courier in a paper glider who pulls a thread of light from world to world.
import * as THREE from 'three';
import { prop } from '../shaders.js';
import { kit, ball, hoop, sheet, stalk, pearl, loft, turned, ramp } from '../kit.js';
export const TAU = Math.PI * 2, both = [-1, 1];

// A strip to draw a line with: x goes from -1 to 1 across it, y from 0 to 1 along it.
export const ribbon = (steps = 1) => new THREE.PlaneGeometry(2, 1, 1, steps).translate(0, .5, 0);

// For vertex code, so it goes into w.move.
export const THREAD = /* glsl */`
// Turn a point around a joint. Everybody's arms, legs, lids and flaps use it.
vec2 joint(vec2 p,vec2 o,float a){return o+rot(a)*(p-o);}
// A point of a line of light. P is its middle (sideways, up, ahead), T the way it runs, e goes from -1 to 1 across it, and w is half its width.
// The line always faces the player, and it never gets thinner than a pixel. Use s-P.z as the place along the road.
vec3 wire(vec3 P,vec3 T,float e,float w){vec3 c,r,u;roadFrame(P.z,c,r,u);vec3 f=cross(u,r),v=c+r*P.x+u*P.y-uEye,o=cross(r*T.x+u*T.y+f*T.z,v);o/=max(length(o),.0001);return P+vec3(dot(o,r),dot(o,u),dot(o,f))*e*max(w,length(v)*.0012);}
// A limb: a part that was modeled standing on the y axis, from 0 to 1, is put between the joints a and b.
vec3 bone(vec3 p,vec3 a,vec3 b,inout vec3 n){vec3 t=b-a;float L=max(length(t),.001);t/=L;vec3 u=normalize(cross(abs(t.x)>.9?vec3(0.,0.,1.):vec3(1.,0.,0.),t)),v=cross(t,u);n=u*n.x+t*n.y+v*n.z;return a+u*p.x+t*p.y*L+v*p.z;}
// Where the elbow or the knee between a and b is, when both halves are l long. It bends the way that is given.
vec3 knee(vec3 a,vec3 b,float l,vec3 way){vec3 t=b-a;float d=max(dot(t,t),.001);return (a+b)*.5+normalize(way-t*dot(way,t)/d)*sqrt(l*l-d*.25);}
// The arms and legs of a person (see below). Say where the hands and feet are, left first, and the elbows and knees follow.
vec3 limb(vec3 p,float part,vec3 hl,vec3 hr,vec3 fl,vec3 fr,inout vec3 n){float k=part-10.;bool arm=k<3.5;float sd=mod(floor(k*.5+.01),2.)<.5?-1.:1.;vec3 a=arm?vec3(sd*.22,1.44,0.):vec3(sd*.11,.90,0.),b=arm?(sd<0.?hl:hr):(sd<0.?fl:fr),m=knee(a,b,arm?.33:.47,arm?vec3(sd*.7,-.6,-.5):vec3(sd*.2,0.,1.));return mod(k+.01,2.)<1.?bone(p,a,m,n):bone(p,m,b,n);}
// Where the courier is at bar b of the song: sideways, up, and how far ahead. The glider swings from one side of the road to the other, and always passes
// high above its middle. It follows the bars, so it stays where it is while the world around it flips.
vec3 fly(float b){float x=sin(b*1.5708+.45*sin(b*.7854));return vec3(8.4*x,6.4+7.0*(1.-x*x)+.45*sin(b*3.9),39.+4.*sin(b*.9));}
`;
// For paint, so it goes into w.glsl. How bright a line is at e across it: a thin core, and a soft glow around it.
export const STRAND = /* glsl */`
float strand(float e,float core){float f=fwidth(e);return smoothstep(core+f,core*.35,abs(e))*min(1.,core*1.7/f)+.20*exp(-e*e*5.)*(1.-e*e);}
`;

// A person with joints, 1.85 high. Parts: 0 coat, 1 the skirt of the coat, 2 head, 3 hair, 10-13 arms and 14-17 legs (see limb). More parts can follow, for what they hold.
const member = (from, to, end, part) => [[turned([[from * .8, 0], [from, .06], [from * .96, .4], [to, .94], [to * .6, 1]], 7), part], [ball(1, 0, 0, 0, 7).scale(end, end * 2.3, end).translate(0, 1.04, 0), part + .1]];
export const person = (more = []) => kit([[turned([[.19, .84], [.21, .96], [.18, 1.14], [.25, 1.40], [.19, 1.50], [.07, 1.57]], 10).scale(1, 1, .70), 0], [turned([[.34, .50], [.30, .62], [.20, .92]], 10).scale(1, 1, .8), 1], [ball(.165, 0, 1.72, .01, 9), 2], [ball(1, 0, 0, 0, 9).scale(.185, .18, .18).translate(0, 1.77, -.045), 3],
  ...[0, 2].flatMap(i => [...member(.085, .07, .07, 10 + i).slice(0, 1), ...member(.07, .052, .075, 11 + i)]), ...[0, 2].flatMap(i => [...member(.11, .085, .08, 14 + i).slice(0, 1), ...member(.085, .06, .085, 15 + i)]), ...more]);

// The courier's glider: one sheet of silk paper, folded five times, with the courier lying in it. Nose towards -z. About 5.4 wide.
// Parts: 0 wings, 1 keel, 2 and 3 flaps, 4 suit, 5 helmet, 6 metal, 7 scarf, 8 and 9 legs, 10 fins.
const wing = (a, v) => { const front = -2.9 + 3.75 * a, end = 1.30 - .46 * Math.sin(Math.PI * Math.min(1, a * 1.06)); return [2.7 * a, a < .40 ? .20 * a : .08 + (a - .40) * .60, front + (end - front) * v]; };
function glider() {
  const P = [], add = (g, part) => P.push([g, part]);
  for (const s of both) {
    const side = (a, v, x = 0, y = 0, z = 0) => { const p = wing(a, v); return [s * (p[0] + x), p[1] + y, p[2] + z]; };
    add(sheet((u, v) => side(u, v), 10, 6), 0); add(sheet((u, v) => side(.24 + .56 * u, 1, 0, 0, .02 + .46 * v), 5, 1), s > 0 ? 3 : 2);
    add(sheet((u, v) => side(1, .25 + .75 * u, .16 * v, .80 * v, .45 * v), 2, 2), 10);
    add(sheet((u, v) => [s * .10 * (1 - v), -.66 * v * Math.sin(Math.PI * Math.min(1, .16 + u * .74)), -2.5 + 3.8 * u], 8, 1), 1); add(stalk([s * .30, .10, -1.15], [s * .30, .13, .95], .035, .035, 4), 6);
    add(loft([[s * .11, .24, .30], [s * .14, .25, .78], [s * .13, .24, 1.22]], ramp([.135, .11, .075]), { sides: 6, steps: 5 }), s > 0 ? 9 : 8); add(ball(1, 0, 0, 0, 7).scale(.075, .10, .17).translate(s * .13, .25, 1.33), s > 0 ? 9 : 8);
    add(stalk([s * .24, .36, -.42], [s * .36, .24, -.78], .085, .065, 5), 4); add(stalk([s * .36, .24, -.78], [s * .22, .20, -1.12], .065, .05, 5), 4);
  }
  add(loft([[0, .27, .42], [0, .32, .05], [0, .36, -.40], [0, .36, -.60]], t => [ramp([.20, .19, .27, .14])(t), ramp([.13, .13, .15, .10])(t)], { sides: 9, steps: 7, side: [1, 0, 0], cap: true }), 4);
  add(ball(1, 0, 0, 0, 12).scale(.18, .19, .22).translate(0, .44, -.80), 5); add(stalk([-.42, .16, -1.14], [.42, .16, -1.14], .035, .035, 5), 6);
  add(sheet((u, v) => [(u - .5) * (.16 + .10 * v), .50 + .05 * v, -.66 + 2.1 * v], 2, 12), 7); add(hoop(.13, .035, 0, .02, 1.52, 12, 5), 6); add(pearl(.07, 0, -.16, -2.55), 6);
  return kit(P);
}

// The courier's glider, and the thread behind it. All of this is GLSL: `shows` is since how many seconds the glider is there, `slack` how loose the thread hangs
// (0 to 1), `snap` how many seconds ago it was pulled tight, and `rich` how thick and bright it is. `path` may change P, its place at
// `bar` measured from the board, for a world that sends it somewhere else. `gates` are places on the road where it flies close to the middle, and
// `coil` is how far two more strands wind around the thread.
export function courier(w, { shows = '9.', slack = '0.', snap = '9.', rich = '1.', path = '', color = 'uP[4]', gates = [], coil = '' }) {
  const NARROW = gates.length ? `float nar=0.,far1=P.z+uCam-(uBar-bar)*uSpeed/.4682;${gates.map(d => `nar+=exp(-pow((far1-${d.toFixed(1)})/34.,2.));`).join('')}P.xy=mix(P.xy,vec2(P.x*.30,6.6+.25*P.x*.30),min(nar,1.));` : '';
  const AT = name => `vec3 ${name};{float bar=${name}b;vec3 P=fly(bar);${NARROW}${path}${name}=P;}`, LATE = `.4682`;      // bars in a second
  // The glider banks into every turn. Its flaps work, the courier leans out with both legs and looks ahead into the turn, and the scarf and the paper tremble in the wind.
  prop(w, { shape: glider(), loop: 0, double: true, fog: [400, 700], items: [{ at: [0, 0, 0, 0], size: [1.45, 1.45, 1.45, 0], r: [0, 0, 0, 0] }], vertex: `
    float G=${shows},nowb=uBar,nextb=uBar+.10,pastb=uBar-.10;${AT('now')}${AT('next')}${AT('past')}vec3 go=(next-past)*.5,bend2=next-2.*now+past;float roll=clamp(-bend2.x*7.5,-1.1,1.1)+.05*sin(uTime*2.3),up=clamp(go.y*.34,-.5,.5),wind=uTime*13.;
    if(is(part,2.)||is(part,3.)){float sd=part>2.5?1.:-1.,f=clamp(sd*roll*.75+up*1.2,-.7,.7)+.05*sin(wind*1.7+sd);vec2 m=joint(vec2(q.z,q.y),vec2(.95,.17)*B.z,-f);q.zy=m;}
    if(is(part,0.)){float e=abs(position.x)/2.7;q.y+=e*e*(.10*sin(wind*.55)+.16*uPulse.x*uLife+.10*abs(roll))+.018*sin(position.z*9.-wind)*e;}
    if(is(part,8.)||is(part,9.)){float k=smoothstep(.35,1.4,position.z);q.x+=roll*.34*k;q.y+=.07*sin(uTime*3.+part*3.)*k;}
    if(is(part,5.)){q.xy=joint(q.xy,vec2(0.,.36)*B.x,roll*.35);q.x+=roll*.07;}
    if(is(part,7.)){float k=(position.z+.66)/2.1;q.x+=(sin(wind-k*6.)*.16-roll*.55*k)*k;q.y+=(.12+.22*sin(wind*.8-k*5.))*k;}
    float pitch=-.52-up,head=-go.x*.16;q.xy=rot(-roll)*q.xy;n.xy=rot(-roll)*n.xy;q.yz=rot(pitch)*q.yz;n.yz=rot(pitch)*n.yz;q.xz=rot(head)*q.xz;n.xz=rot(head)*n.xz;q.xy=rot(-uRide.z)*q.xy;n.xy=rot(-uRide.z)*n.xy;A.xy=boardAt(now.z)+rot(-uRide.z)*now.xy;s=G<0.?-99.:now.z;`, paint: `
    vec3 F=dot(N,V)<0.?-N:N,sil=mix(uP[1],uP[5],.45);float e=abs(vU.x)/2.7,front=vU.z+2.9-3.75*e,fold=min(abs(vU.x),min(abs(abs(vU.x)-1.08),abs(front-.72)*.8+step(1.9,abs(vU.x)))),light=.30+.55*sat(dot(F,normalize(vec3(-.45,.75,.45))))+.25*sat(-F.y);
    col=sil*light*(.62+.14*sin(vU.x*19.)*sin(vU.z*13.));col*=1.-.38*smoothstep(.05,.015,fold);float rim=smoothstep(.11,.03,front)+smoothstep(.97,1.,e);
    if(is(vPart,0.)||is(vPart,10.))col+=${color}*(sat(rim)*(1.0+.5*uPulse.y)+.16*e);if(is(vPart,2.)||is(vPart,3.))col=mix(sil,uP[3],.55)*light*.9;if(is(vPart,1.))col=uP[3]*light*.55;if(is(vPart,4.)||is(vPart,8.)||is(vPart,9.))col=mix(uP[7],uP[6],.5)*(.5+2.2*light)+uP[3]*.5*smoothstep(.03,.0,abs(vU.x))+uP[4]*.30*pow(1.-sat(dot(F,V)),2.);
    if(is(vPart,5.))col=uP[5]*light+uP[1]*.8*pow(sat(dot(reflect(-V,F),normalize(vec3(-.4,.7,.6)))),12.);if(is(vPart,6.))col=uP[5]*(.3+light)+${color}*.5*step(1.3,vU.z);if(is(vPart,7.))col=uP[3]*(.55+.5*light);col+=hitLight(0.,vS,1.)*.15;` });
  // The thread. It stays in the air where the glider laid it, so it bends the way the glider flew. `along` is how far behind it a point is.
  prop(w, { shape: ribbon(150), loop: 0, glow: true, order: 5, fog: [400, 700], items: (coil ? [0, 1, 2, 3] : [0, 1]).map(i => ({ at: [0, 0, 0, 0], size: [1, 1, 1, 0], r: [i, 0, 0, 0] })), vertex: `
    float G=${shows},along=pow(position.y,1.25)*66.,more=along+.6,sl=${slack},tw=${snap},rich=${rich},ab=uBar-along/uSpeed*${LATE},bb=uBar-more/uSpeed*${LATE};${AT('a')}${AT('b')}a.z-=along+1.9;b.z-=more+1.9;
    #define LOOSE(p,k) {float h=exp(-k*.35);p.y-=.90*h;float wv=sin(k*.42-uTime*5.)*.10+sin(k*.19+uTime*2.1)*.10;p.xy+=vec2(wv,wv*.6)*(1.-h);p.xy+=sl*(1.-h)*vec2(1.9*sin(k*.30+uTime*1.6)+.8*sin(k*.71-uTime*2.2),-1.1-1.5*sin(k*.23+uTime*1.1)+.7*sin(k*.64+2.));p.y+=exp(-tw*3.2)*step(0.,tw)*1.5*sin(k*.55)*cos(tw*46.)*(1.-h);p.xy=boardAt(p.z)+rot(-uRide.z)*p.xy;}
    LOOSE(a,along) LOOSE(b,more) ${coil ? `if(R.x>1.5){float co=${coil},an=along*.42-uTime*3.+(R.x>2.5?3.1416:0.),ao=an+.6*.42,ra=co*smoothstep(0.,9.,along);a.xy+=ra*vec2(cos(an),sin(an));b.xy+=ra*vec2(cos(ao),sin(ao));rich*=.8*step(.02,co);}` : ''}vU=vec3(position.x,along,rich);vec3 T=normalize(b-a);q=wire(a,T,position.x,(abs(R.x-1.)>.5?.085:.62)*(.7+.5*rich)*(1.+.8*exp(-max(tw,0.)*3.)*step(0.,tw)));q.z=-q.z;A.xy=vec2(0.);s=G<0.?-99.:0.;`, paint: `
    float e=vU.x,run=fract(vU.y*.030+uBar*2.),spark=exp(-run*9.)*.9+exp(-(1.-run)*40.)*.9,body=(abs(vR.x-1.)>.5?smoothstep(1.,.25,abs(e)):exp(-e*e*4.5)*(1.-e*e)*.26)*step(.01,vU.z);
    col=mix(${color},uP[1],vR.x<.5?.35:.0)*body*(.75+.55*vU.z+spark*(.6+.9*uLife))*smoothstep(-6.,10.,vS)*mix(.55,1.,smoothstep(4.,34.,vS));` });
}
