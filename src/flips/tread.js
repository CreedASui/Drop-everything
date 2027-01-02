// A tire as wide as the picture rolls up over it. Its blocks print the new world, red hot at first, and while they cool the glowing gaps between them close.
export const tread = { cover: /* glsl */`
vec3 ember(float k){k=sat(k);return vec3(1.,.085,.008)*smoothstep(0.,.55,k)*(.25+.75*k)+vec3(.9,.42,.05)*smoothstep(.50,1.,k)*k*.8;}
// The pattern of the tire. p.x runs across it and p.y along it, and both count in half tires. Back come how far it is to the nearest groove,
// a number for the block, and the middle of that block.
vec4 blocks(vec2 p){float e=abs(p.x),sd=p.x<0.?-1.:1.,col=e<.20?0.:e<1.05?1.:e<2.0?2.:3.,lo=col<.5?-.20:col<1.5?.20:col<2.5?1.05:2.,hi=col<.5?.20:col<1.5?1.05:col<2.5?2.:3.6,slant=col<.5?0.:.55,pitch=col<.5?.62:.56;
 float a=(p.y-slant*(e-.5)+col*.23*(1.+.2*sd))/pitch,row=floor(a),f=fract(a),x=col<.5?p.x:e,side=min(x-lo,hi-x),along=min(f,1.-f)*pitch*.87;vec2 mid=vec2(col<.5?0.:sd*(lo+hi)*.5,(row+.5)*pitch+slant*((lo+hi)*.5-.5)*step(.5,col)-col*.23*(1.+.2*sd));return vec4(min(side,along),hash2(vec2(row+.5,col*7.+sd*3.)),mid);}
// Which way the edge of a block faces.
vec3 bevel(vec3 N,float d,float wide){vec2 g=vec2(dFdx(d),dFdy(d));return normalize(N-vec3(g/max(length(g),1e-5),0.)*smoothstep(wide,wide*.25,d)*1.1);}
vec3 flip(vec2 uv,float t,out float fresh){
  const float R=.29,ROLL=1.86; float f=1.-pow(1.-t,.588),lean=.11*(1.-.5*f); vec2 p=(uv-vec2(.5))*vec2(uAspect,1.); p=vec2(p.x*cos(lean)+p.y*sin(lean),p.y*cos(lean)-p.x*sin(lean))+vec2(0.,.5);
  float round0=sqrt(1.-.24*p.x*p.x),high=R*round0,mid=-R-.06+ROLL*f,v=(p.y-mid)/high,away=(mid-high-p.y)/ROLL;      // where the tire is, and how long ago it left this place
  if(v>1.){fresh=0.;float gap=(v-1.)*high;return was(uv)*(1.-.80*exp(-gap*9.));}      // not there yet: only its shadow
  if(v>-1.){ // The tire itself: black rubber in thick blocks, and fire deep in the grooves where it touches the ground.
    fresh=0.;float an=asin(v),z=sqrt(1.-v*v); vec2 q=vec2(asin(clamp(p.x*.49,-1.,1.))/.49/R*.64,an*1.05-mid/R); vec4 b=blocks(q); float top=smoothstep(.040,.060,b.x),n=noise(q*vec2(7.,7.))*.5+noise(q*29.)*.5,low=smoothstep(.15,-.95,v);
    vec3 N=bevel(normalize(vec3(p.x*.55,v,z)),b.x-.045,.085),L=normalize(vec3(-.40,.62,.62)); vec3 col=vec3(.026,.026,.032)*(.60+.55*n)*(.70+.6*b.y)*(.22+1.9*sat(dot(N,L)))+vec3(.42,.50,.68)*pow(sat(dot(N,normalize(vec3(-.28,.60,.72)))),14.)*.24*(.35+n);
    col+=ember(.5)*low*sat(-N.y)*.55; col=mix(ember(.18+.72*low+.16*noise(q*5.+uFlip*6.))*(.25+.75*low),col,top); return col*(.20+.80*smoothstep(0.,.50,z))+ember(.9)*pow(1.-z,9.)*step(v,0.)*1.1;
  }
  // The print it leaves. Every block sinks into its place while it cools.
  vec2 q=vec2(asin(clamp(p.x*.49,-1.,1.))/.49/R*.64,p.y/R); vec4 b=blocks(q); float age=away/.17*(.75+.55*b.y),cool=smoothstep(0.,1.,age),gap=mix(.050,-.03,smoothstep(.20,.95,age)); fresh=1.;
  vec2 off=(q-b.zw)*R,back=vec2(off.x*cos(lean)-off.y*sin(lean),off.y*cos(lean)+off.x*sin(lean))/vec2(uAspect,1.); vec3 col=next(clamp(uv+back*.24*(1.-cool),.001,.999)); float heat=exp(-age*2.6),on=smoothstep(gap,gap+.016,b.x);
  vec3 N=bevel(vec3(0.,0.,1.),b.x-gap,.07); float light=mix(1.,.55+.75*sat(dot(N,normalize(vec3(-.40,.62,.62)))),1.-cool); col=mix(col,col*.30+ember(.16+.56*heat)*(.60+.45*noise(q*6.)),sat(heat*1.25))*light; return mix(ember(.80-.5*cool)*(1.-.45*cool),col,on);
}` };
