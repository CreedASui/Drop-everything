// The old picture is canvas, cut into big three-cornered sails. One after the other they swing over to the other side, as on a ship
// that goes about, and the new world is painted on their backs.
import * as THREE from 'three';

const rand = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// A net of triangles, a little askew. Each one turns around its left edge. `home` holds the middle of that edge, which way the edge runs, and
// when the sail starts to move. Every sail is made of many small triangles, so it can fill with wind. `corner` says where in the sail a point is.
function canvas() {
  const r = rand(1805), SIDE = 1.22, HIGH = SIDE * .866, N = 7, lean = -.13, pos = [], home = [], corner = [], c = Math.cos(lean), s = Math.sin(lean);
  const at = (i, j) => { const x = (i + j * .5) * SIDE + .12, y = j * HIGH - .62; return [x * c - y * s, x * s + y * c]; };
  const sail = (a, b, far) => {      // a and b are the ends of the edge it turns around
    const mid = [0, 1].map(k => (a[k] + b[k] + far[k]) / 3), hinge = [0, 1].map(k => (a[k] + b[k]) / 2); let way = Math.atan2(b[1] - a[1], b[0] - a[0]); if (-Math.sin(way) * (mid[0] - hinge[0]) + Math.cos(way) * (mid[1] - hinge[1]) < 0) way += Math.PI;
    const turn = (b[0] - a[0]) * (far[1] - a[1]) - (b[1] - a[1]) * (far[0] - a[0]) < 0, [p, q] = turn ? [b, a] : [a, b], when = Math.min(1, Math.max(0, (mid[0] + 1.75) / 3.5 + (r() - .5) * .10 + (mid[1] - .66) * .07));
    const put = (u, v) => { const w = 1 - u - v; pos.push(...[0, 1].map(k => p[k] * w + q[k] * u + far[k] * v), 0); home.push(...hinge, way, when); corner.push(w, u, v); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { put(i / N, j / N); put((i + 1) / N, j / N); put(i / N, (j + 1) / N); if (i + j < N - 1) { put((i + 1) / N, j / N); put((i + 1) / N, (j + 1) / N); put(i / N, (j + 1) / N); } }
  };
  for (let j = -1; j < 3; j++) for (let i = -4; i < 4; i++) { sail(at(i, j), at(i, j + 1), at(i + 1, j)); sail(at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)); }
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['home', home, 4], ['corner', corner, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); return g;
}

export const sails = {
    cover: /* glsl */`vec3 flip(vec2 uv,float t,out float fresh){fresh=1.;return next(uv)*(.50+.50*smoothstep(-.10,.34,t-uv.x*.52));}`,      // under the sails lies the new world, in their shadow
    pieces: {
      shape: canvas,
      move: /* glsl */`go=sat((uFlip-home.w*.50)/.47);float k=go*go*(3.-2.*go),an=3.14159265*k,c=cos(an),s=sin(an),full=27.*corner.x*corner.y*corner.z;
        vec2 u=vec2(cos(home.z),sin(home.z)),v=vec2(-u.y,u.x),o=p.xy-home.xy;float a=dot(o,u),b=dot(o,v);      // along the edge, and away from it
        n=vec3(-s*v,c);vec3 lie=vec3(home.xy+a*u+b*c*v,b*s);float belly=-.30*sin(go*3.14159)*(1.+.35*sin(go*19.));p=lie+n*full*belly+vec3(0.,0.,.002+.03*s);n=normalize(n+belly*1.6*((corner.x-corner.y)*vec3(u,0.)+(corner.z-.33)*vec3(c*v,s)));`,
      paint: /* glsl */`vec2 hands=(uHands*2.-1.)*vec2(uAspect,1.),v=vec2(-sin(vHome.z),cos(vHome.z)),P=(vAt*2.-1.)*vec2(uAspect,1.)-hands;float away=dot(P-vHome.xy,v);vec2 Q=P-2.*away*v;bool back=!gl_FrontFacing;
        if(back)col=next((Q+hands)/vec2(uAspect,1.)*.5+.5);float air=sin(sat(vGo)*3.14159),e=min(vCorner.x,min(vCorner.y,vCorner.z)),w=fwidth(e),weave=.86+.28*hash2(floor(P*vec2(150.,55.)))*hash2(floor(P*vec2(50.,170.)+9.));
        float light=.42+.85*pow(abs(normalize(vN).z),.8)+.45*sat(dot(normalize(vN)*(back?-1.:1.),normalize(vec3(-.6,.5,.5)))),seam=smoothstep(.030,.012,abs(fract(away*4.2+.3)-.5))+smoothstep(.022,.008,abs(vCorner.z-.52))*step(.5,fract(P.y*26.+P.x*9.));      // sewn seams and a row of short ropes
        vec3 cloth=mix(col,vec3(.045,.040,.055),.74*smoothstep(.15,.85,air))*weave*light;cloth=mix(cloth,cloth*.5+vec3(.05,.04,.028),seam*.6);
        vec2 b=vec2(dot(P-vHome.xy,vec2(v.y,-v.x)),away-.37)/.27;float r=length(b),a1=atan(b.x,b.y)/.46,k=floor(a1+.5),q=abs(r*sin((a1-k)*.46)),far=mod(k,2.)<.5?1.:.80,sun=smoothstep(.45,.41,r)*step(0.,b.y);sun=max(sun,smoothstep(.012,-.012,q-.105*sat(1.-(r-.52)/(far-.50)))*step(.52,r)*step(r,far)*step(abs(k),3.5)*step(0.,b.y));sun=max(sun,smoothstep(.06,.03,abs(b.y+.17+.05*sin(b.x*11.)))*step(abs(b.x),.78));      // the sign of the fleet
        cloth=mix(cloth,vec3(1.,.58,.16)*(.35+.65*light),sun*smoothstep(.25,.75,air)*.9);col=mix(col,cloth,smoothstep(.0,.22,air));
        vec3 rope=mix(vec3(.52,.32,.13),vec3(.20,.11,.05),step(.5,fract((vCorner.x-vCorner.y+vCorner.z*.5)*34.)));col=mix(col,rope*(.35+.6*light),smoothstep(.024+w,.014,e)*smoothstep(.02,.2,air));`,
    },
  };
