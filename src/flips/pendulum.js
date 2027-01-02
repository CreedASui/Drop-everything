// A pendulum with a blade like a half moon swings across the picture once. The old world is a clock face that hangs upside down above
// the road, and along the arc of the blade its tiles turn over, one after the other, into the new world.
export const pendulum = { cover: /* glsl */`
const vec3 BRASS=vec3(1.,.66,.30),STEEL=vec3(.60,.68,.86);
float moon(vec2 l){return max(length(l-vec2(0.,1.06))-.36,.330-length(l-vec2(0.,.835)));}      // the blade: l.x is across it, and l.y is how far it is from the pivot
vec3 flip(vec2 uv,float t,out float fresh){
  float on=pow(sat((1.-pow(1.-t,.588))/.80),.84),A=-1.16*cos(3.14159265*on),fast=sin(3.14159265*on);      // the swing, slow at both ends like a real one
  vec2 q=vec2((uv.x-.5)*uAspect,uv.y-1.62);float r=length(q),an=atan(q.x,-q.y);
  // the tile under this point: rings around the pivot, each cut into pieces
  const float HIGH=.112;float ring=floor((r-.50)/HIGH),rc=.50+(ring+.5)*HIGH,wide=.128/rc,odd=.5*mod(ring,2.),j=floor(an/wide+odd),ac=(j+.5-odd)*wide,late=hash2(vec2(ring+3.,j+40.));
  float l=sat((A-ac-.03-late*.12)/.36),th=l*3.14159265,w=max(abs(cos(th)),.002),lift=1.+.20*sin(th),x=(an-ac)*rc/w/lift,y=(r-rc)/lift,gap=.005*smoothstep(.0,.12,l)*smoothstep(1.,.86,l);
  vec3 col;fresh=step(1.5707963,th);bool tile=abs(x)<wide*rc*.5-gap&&abs(y)<HIGH*.5-gap;
  if(tile){float a2=ac+x/rc,r2=rc+y;vec2 to=vec2(sin(a2)*r2/uAspect+.5,1.62-cos(a2)*r2);col=fresh>.5?next(to):was(to);float turning=sin(th),edge=min(wide*rc*.5-abs(x),HIGH*.5-abs(y));
    col*=mix(.42,1.,w);col+=mix(BRASS,STEEL,late)*pow(1.-w,4.)*1.1*step(.001,l)*step(l,.999);
    // a thin inlay of brass shows while a tile turns, and a small mark on every third one
    vec2 m=vec2(x,y)/HIGH;float mark=late<.33?max(length(m)-.20,-(length(m-vec2(.07,.05))-.16)):late<.66?abs(m.x)/.13+abs(m.y)/.24-1.:abs(length(m)-.17)-.035;col=mix(col,BRASS*.9,(smoothstep(.010,.004,edge)*.75+smoothstep(.03,-.01,mark*.25)*.55)*turning);}
  else{col=mix(was(uv),next(uv),l)*.10+BRASS*.05;fresh=1.;}
  // the scale of the clock lights up behind the blade, and fades
  float age=A-an;if(age>0.){float k=an/.0349066,d=abs(fract(k+.5)-.5)*.0349066*r,big=step(abs(mod(floor(k+.5)+500.,5.)),.5),tick=smoothstep(.0035,.0012,d)*step(abs(r-1.10),mix(.018,.034,big)),line=smoothstep(.0035,.001,min(abs(r-1.145),abs(r-1.055)));col+=BRASS*(tick+line*.8)*exp(-age*3.4)*1.3;}
  // the pendulum itself, with its blur
  vec2 s=vec2(dot(q,vec2(cos(A),sin(A))),dot(q,vec2(sin(A),-cos(A))));float shade=min(moon(s+vec2(.022,.03)),max(abs(s.x+.022)-.016,s.y-1.18));col*=1.-.55*smoothstep(.05,-.01,shade);
  for(int i=4;i>0;i--){float B=A-float(i)*.040*fast;vec2 g=vec2(dot(q,vec2(cos(B),sin(B))),dot(q,vec2(sin(B),-cos(B))));col+=mix(STEEL,BRASS,.25)*smoothstep(.012,-.012,moon(g))*.10*fast;}
  float e=-moon(s),rod=max(abs(s.x)-.012-.010*smoothstep(.030,.0,abs(fract(s.y*4.2)-.5))-.016*smoothstep(1.10,1.17,s.y),s.y-1.21);
  if(rod<0.){float n=s.x/.022;col=BRASS*(.25+.75*sat(1.-abs(n+.25)))+vec3(.5)*smoothstep(.25,.0,abs(n+.35));fresh=1.;}
  if(e>0.){vec2 n=normalize(s-vec2(0.,1.06));float hone=smoothstep(.040,.0,e)*step(.60,n.y+.55),b=.5+.5*sin(atan(n.x,n.y)*9.+A*6.);vec3 mirror=mix(was(uv+n*.10),next(uv+n*.10),step(0.,-s.x));
    float band=pow(sat(.5+.5*sin(s.x*11.+s.y*7.+A*5.)),3.);col=STEEL*(.10+.16*b+.42*band)+min(mirror,vec3(1.2))*.16;col+=STEEL*1.5*hone*(.45+.55*b);float groove=smoothstep(.004,.0015,abs(e-.062))+smoothstep(.003,.001,abs(e-.075));col=mix(col,BRASS*.9,groove*.9);
    vec2 c=s-vec2(0.,1.285);float ro=length(c);col=mix(col,BRASS*.8,smoothstep(.052,.046,ro));col=mix(col,vec3(.85,.05,.12)*(.5+.9*smoothstep(.04,.0,length(c+vec2(.012,-.014)))),smoothstep(.040,.035,ro));fresh=1.;}
  return col;
}` };
