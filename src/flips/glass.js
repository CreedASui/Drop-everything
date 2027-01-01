// The picture is a window. It cracks from the player's hands outwards, and its pieces fly past as stained glass.
import * as THREE from 'three';

const rand = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// A window that was hit where the player's hands are: cracks run out from there and across.
function shards() {
  const r = rand(1031), N = 19, rings = [0, .10, .24, .43, .69, 1.03, 1.5, 2.1, 3.1], pos = [], home = [], corner = [];
  const at = rings.map((R, k) => Array.from({ length: N }, (_, j) => { const a = (j + (k % 2) * .5 + (r() - .5) * .55) / N * Math.PI * 2, d = R * (1 + (k && k < 8 ? (r() - .5) * .28 : 0)); return [Math.cos(a) * d, Math.sin(a) * d]; }));
  const add = (...p) => { const x = (p[0][0] + p[1][0] + p[2][0]) / 3, y = (p[0][1] + p[1][1] + p[2][1]) / 3, a = r(), b = r(); p.forEach((q, i) => { pos.push(q[0], q[1], 0); home.push(x, y, a, b); corner.push(+(i === 0), +(i === 1), +(i === 2)); }); };
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < N; j++) { const q = (j + 1) % N, [a, b] = k % 2 ? [at[k + 1][q], at[k][q]] : [at[k + 1][j], at[k][j]]; if (k % 2) { add(at[k][j], at[k + 1][j], a); if (k) add(at[k][j], a, b); } else { add(b, a, at[k + 1][q]); if (k) add(b, at[k + 1][q], at[k][q]); } }
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['home', home, 4], ['corner', corner, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); return g;
}

export const glass = {
    cover: /* glsl */`vec3 flip(vec2 uv,float t,out float fresh){fresh=1.;return next(uv)*(.55+.45*smoothstep(.1,.6,t));}`,
    pieces: {
      shape: shards,
      move: /* glsl */`float far=length(home.xy);go=sat((uFlip-.05-far*.115-home.z*.05)/(.95-far*.115-home.z*.05));
        vec3 axis=normalize(vec3(home.y,-home.x,.5*(home.w-.5))+.25*vec3(home.z-.5,home.w-.5,.3));float an=go*(1.2+2.6*home.w)*(1.+.5*go),c=cos(an),s=sin(an);vec3 q=(p-vec3(home.xy,0.))*(1.-.92*smoothstep(.42,.88,go));
        q=q*c+cross(axis,q)*s+axis*dot(axis,q)*(1.-c);n=n*c+cross(axis,n)*s+axis*dot(axis,n)*(1.-c);
        vec2 out2=home.xy/max(far,.12);p=vec3(home.xy,0.)+q+vec3(out2*go*(.25+.5*home.w),0.)+vec3(0.,.22*go-1.15*go*go,go*go*(2.3+1.3*home.z));`,
      paint: /* glsl */`float rim=smoothstep(.055,.0,min(vCorner.x,min(vCorner.y,vCorner.z))),cracked=smoothstep(.0,.06,uFlip*14.-length(vHome.xy));
        vec3 tint=mix(uLane[int(vHome.z*4.99)],vec3(1.),.25),glint=vec3(1.)*pow(sat(abs(dot(normalize(vN),normalize(vec3(.35,.5,.8))))),22.)*smoothstep(.02,.2,vGo);
        col=mix(col,(col*1.3+.12)*tint*1.5,smoothstep(.0,.35,vGo))+glint*.9+mix(tint,vec3(1.),.5)*rim*cracked*(.42+.45*smoothstep(.0,.15,vGo));`,
    },
  };
