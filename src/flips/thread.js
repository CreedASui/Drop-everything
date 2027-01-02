// The courier draws the thread across the picture in two arcs, from the player's hands up both sides, until they meet above the road. Then the old world
// folds up along them like two screens of colored glass. It opens in the middle, like an eye, and comes in from the edges, and every pleat gets
// narrower, until there are only two lines of light. Stitches run along the seam, and the new world is sewn in.
export const thread = { cover: /* glsl */`
// How far p is from the arc on its side (below 0 inside), how far along the arc it lies (0 at the hands, 1 at the top), and the way that leads outwards.
vec4 arc(vec2 p,float side){const float LOW=-.30,TOP=1.64,BOW=.66;float h=(TOP-LOW)*.5,R=(h*h+BOW*BOW)/(2.*BOW);vec2 d=p-vec2(side*(BOW-R),(TOP+LOW)*.5);float l=length(d);return vec4(l-R,atan(d.y,side*d.x)/asin(h/R)*.5+.5,d/l);}
vec3 flip(vec2 uv,float t,out float fresh){
  vec2 size=vec2(uAspect,1.)*2.,p=(uv-uHands)*size;float side=p.x<0.?-1.:1.;vec4 A=arc(p,side);float d=A.x;
  float draw=smoothstep(.0,.26,t),fold=smoothstep(.12,.88,t),open=1.-fold*fold*(2.-fold);      // how much of its width the picture still has
  const float W=.34;float at=d/max(open,.004),m=floor(at/W+.5),y=at/W-m,lean1=(mod(m,2.)<.5?1.:-1.),l=sat(fold*1.5);vec2 from=p+A.zw*(at-d);
  vec3 col=next(uv);fresh=1.;float mid=from.x*side,out1=max(abs(from.x)-size.x*.5,0.);
  if(mid>0.&&open>.004&&at<2.6){
    float k=hash(m*1.7+side*3.1+4.);vec3 glass1=k<.25?vec3(1.,.58,.26):k<.5?vec3(.22,.78,.84):k<.75?vec3(.82,.34,.78):vec3(.34,.42,1.);
    vec2 uv2=from/size+uHands,off=A.zw*lean1*l*(.25-y*y)*.16/size;vec3 old=vec3(was(uv2+off*1.3).r,was(uv2+off).g,was(uv2+off*.7).b);
    float facing=.5+.5*lean1*side*A.z,shade=mix(1.,.45+.75*facing,l);vec3 pane=glass1*glass1*(.10+.42*facing)*(1.+.7*(y+.5)*lean1);
    col=mix(old,old*(glass1*1.5+.10),smoothstep(.05,.45,l))*shade;col=mix(col,pane,smoothstep(.45,.95,fold));      // the narrower it gets, the less of a picture is left, only the glass
    float w=fwidth(at/W),rim=smoothstep(.5-.055-w,.5,abs(y)),glint=exp(-pow((y-.30*lean1*(1.-2.*fract(t*1.3+k)))*9.,2.));col+=mix(glass1,vec3(1.,.85,.6),.30)*(rim*.50*smoothstep(.02,.25,l)*(1.-.55*fold)+glint*.30*l*(1.-fold));
    col+=vec3(1.,.74,.42)*(smoothstep(.05*(1.+2.*w),.0,mid)+smoothstep(.10,.0,abs(at-2.56)))*1.2*l;fresh=0.;
  }else if(l>.02)col*=mix(1.,.62,exp(-max(-mid,0.)*5.)*(1.-fold));      // the shadow of the glass on the new world
  // The thread, with a spark at each tip, and the stitches that run after it.
  float e=abs(d),on=smoothstep(draw+.012,draw-.012,A.y)*step(.0,A.y)*step(0.,1.-A.y)*(1.-smoothstep(.80,1.,t)),wave=1.+.35*sin(A.y*46.-t*40.);vec3 gold=vec3(1.,.70,.36);
  col+=gold*on*(smoothstep(.011,.003,e)*1.4+exp(-e*26.)*.34*wave+exp(-e*7.)*.07);
  float tip=length(vec2(d*1.3,(A.y-draw)*2.1));col+=vec3(1.,.86,.62)*(exp(-tip*30.)*2.4+exp(-tip*9.)*.35)*step(t,.30);
  float a1=A.y*19.,st=abs(fract(a1)-.5)*2.,gone=smoothstep(.80,.98,t),sew=smoothstep(.34,.24,st)*smoothstep(.052,.040,e)*smoothstep(.06,.0,A.y-(t-.50)*3.2)*step(0.,A.y)*step(A.y,1.)*(1.-gone);col=mix(col,gold*1.25,sew*.85);
  return col;
}` };
