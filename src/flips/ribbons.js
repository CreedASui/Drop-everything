// Ribbons unroll from a maypole high above the screen. One set runs down to the right and leaves gaps, and the other one crosses it to
// the left and closes them. Behind every roll the red satin turns into the new world.
export const ribbons = { cover: /* glsl */`
// One set of ribbons. side is 1 for those that start at the left. Every ribbon has a number i, f runs across it, and far along it.
void lay(inout vec3 col,inout float fresh,vec2 uv,float side,float begin,float i,float f,float far,float wide,float t){
  float x=sat((t-begin)/.60),go=mix(-.10,1.13,mix(x,x*x*(3.-2.*x),.5)),thick=mix(.085,.040,x),q=go*(uAspect+.75)-far,rim=min(f,1.-f)*wide;      // q: how far this point is behind the front of the roll
  if(q<0.){col*=1.-.55*smoothstep(.16,.0,-q)*smoothstep(0.,.03,rim)*step(.001,x);return;}
  float gold=smoothstep(.017,.012,rim)*smoothstep(.002,.005,rim),fold=sin(f*9.+far*3.+float(i)*2.)*.5+.5,weave=.94+.06*sin(f*wide*900.); vec3 red=vec3(.62,.018,.050),trim=vec3(1.,.62,.20);
  if(q<thick*2.){      // the roll itself
    float a=(q-thick)/thick,up=sqrt(1.-a*a),l=pow(sat(up*.72-a*.62),1.6),turns=smoothstep(.10,.0,abs(fract(up*3.2)-.5)-.42); vec3 c=red*(.16+1.25*l)*weave+vec3(1.,.50,.42)*.55*pow(l,7.); c=mix(c,trim*(.22+1.1*l),gold); fresh=1.; col=c*(1.-.18*turns); return;
  }
  float satin=1.-smoothstep(.10,.52,q-thick*2.),sheen=pow(fold,3.); vec3 c=red*(.42+.75*sheen)*weave+vec3(1.,.5,.42)*.16*pow(fold,9.); c=mix(c,trim*(.55+.55*sheen),gold)*(1.-.60*smoothstep(.13,.0,q-thick*2.)); col=mix(next(uv),c,satin); fresh=1.-.7*satin;
}
vec3 flip(vec2 uv,float t,out float fresh){
  vec3 col=was(uv); fresh=0.; vec2 p=(uv-.5)*vec2(uAspect,1.);
  for(int n=0;n<2;n++){
    float side=n<1?1.:-1.; vec2 d=p-vec2(-side*(uAspect*.5+.42),1.12); float far=length(d),k=(atan(d.x*side,-d.y)-.215)/.182,i=floor(k),f=k-i;
    if(n<1){if(mod(i,2.)<.5)lay(col,fresh,uv,side,.05*i,i,f,far-.60,.182*far,t);}
    else lay(col,fresh,uv,side,.15+.23*mod(i*2.,5.)/4.,i,f,far-.60,.182*far,t);
  }
  return col;
}` };
