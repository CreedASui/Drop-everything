// Six-sided tiles turn over, one after the other.
export const hex = { cover: /* glsl */`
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
}` };
