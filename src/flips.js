// How one world turns into the next. Every song has its own flip, named in its recipe.
//
// `cover` is GLSL for the whole screen: vec3 flip(vec2 uv, float t, out float fresh). `t` runs from 0 to 1. Use was(uv) for the
// world that is leaving, next(uv) for the one that arrives, uHands for where the player's hands are on the screen (0 to 1),
// and uAspect for width / height. Set `fresh` to 1 wherever the new world shows.
//
// `pieces` is optional: real pieces of the old picture that fly over the cover. Its shape has triangles with these attributes:
// `position` (x and y from the hands, where 1 is half the height of the screen), `home` (the middle of its piece, and two random
// numbers) and `corner` (1,0,0 or 0,1,0 or 0,0,1). `move` is GLSL that changes `p` (the point), `n` (which way it faces) and `go`
// (from 0 to 1, how far this piece is on its way). Pieces closer to the viewer than z = 2.2 are gone.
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

export const FLIPS = {
  // Six-sided tiles turn over, one after the other.
  hex: { cover: /* glsl */`
const vec2 R3=vec2(1.,1.7320508);
vec4 hex(vec2 p){vec2 a=mod(p,R3)-R3*.5,b=mod(p-R3*.5,R3)-R3*.5,g=dot(a,a)<dot(b,b)?a:b;return vec4(g,p-g);}
float edge(vec2 p){p=abs(p);return max(dot(p,R3*.5),p.x);}
vec3 flip(vec2 uv,float t,out float fresh){
  vec2 size=vec2(uAspect,1.),p=(uv-uHands)*size; const float S=6.5; fresh=0.;
  vec4 h=hex(p*S); vec2 c=h.zw/S,e=normalize(c+vec2(.0001,.0002));
  float far=length(c),reach=length(size*vec2(.5,1.))+.35,l=sat((t*(reach+.42)-far-hash2(h.zw*3.1)*.13)/.40),an=l*3.14159265,ca=cos(an),w=max(abs(ca),.002);
  float along=dot(h.xy,e),lift=1.+.16*sin(an); vec2 q=(h.xy-along*e+e*along/w)/lift;
  if(edge(q)>=.5-.018*sin(an))return uLane[int(hash2(h.zw)*4.99)]*.05;
  vec2 to=(c+q/S)/size+uHands; vec3 col=an<1.5707963?was(to):next(to);
  col*=mix(.4,1.,w); vec3 rim=uLane[int(hash2(h.zw)*4.99)]; col+=mix(rim,vec3(1.),.45)*pow(1.-w,5.)*1.5*step(.001,l)*step(l,.999);
  fresh=step(1.5707963,an); return col;
}` },

  // The picture is a keyboard. A chord rolls outwards from the player's hands: every key goes down, and comes back up as the new world.
  keys: { cover: /* glsl */`
vec3 flip(vec2 uv,float t,out float fresh){
  float n=floor(uAspect*9.6),x=uv.x*n,b=floor(x+.5),o=mod(b-1.,7.);      // white keys, and the black ones between them, as on a real keyboard
  bool black=(o<1.5||(o>2.5&&o<5.5))&&abs(x-b)<.30&&uv.y>.42; float mid=black?b:floor(x)+.5,wide=black?.30:.5,low=black?.42:0.,side=1.-abs(x-mid)/wide;
  float far=abs(mid-uHands.x*n)/n,l=sat((t-far*.86-(black?.05:0.))/.46),down=pow(sin(l*3.14159265),.75),edge=low+(black?.13:.17)*down;      // how far the near end of this key has gone down
  vec3 gold=vec3(1.,.70,.26); fresh=step(.5,l);
  if(uv.y<edge){float k=(uv.y-low)/max(edge-low,.001),arch=abs(length(vec2((x-mid)/wide,k*1.1-.1))-.72);fresh=1.;return (black?vec3(.012,.010,.014):vec3(.060,.022,.018))*(.4+k)+gold*(smoothstep(.12,.02,arch)*(black?0.:.35)+smoothstep(.16,.0,1.-k)*.9)*down;}      // its front, with a carved arch
  vec2 at=vec2(uv.x,low+(uv.y-edge)/(1.-edge)*(1.-low)); vec3 col=fresh>.5?next(at):was(at);
  col*=1.-.62*down*(1.-.45*uv.y); col*=mix(1.,smoothstep(0.,.10,side),min(1.,down*1.4)); col+=gold*down*(smoothstep(.10,.03,side)*.35+smoothstep(.05,.0,(uv.y-edge)*.5)*.8);
  if(black)col*=1.-.25*down; return col;
}` },

  // The picture is a window. It cracks from the player's hands outwards, and its pieces fly past as stained glass.
  glass: {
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
  },
};
