// Iron teeth shoot up from the bottom of the screen like a gate, first where the player's hands are and then outwards. Every tooth turns
// its strip of the picture into the new world, which shows through the bars behind it. Rust falls from the points, and the gate leaves through the top.
export const portcullis = { cover: /* glsl */`
const float TALL=1.34;      // how tall the gate is, in screens
float rise(float far,float f){float k=sat((f-.01-far*.24)/(.97-far*.24));return -.17+2.62*(1.-pow(1.-k,1.55));}      // how high the points are, this far from the hands
// Hammered iron with rust in its pits. side runs from -1 to 1 across the bar.
vec3 iron(vec2 p,float side,float rusty){float n=noise(p*vec2(23.,8.))*.6+noise(p*57.)*.4,r=smoothstep(.42,.92,n+rusty*.34);
  return mix(vec3(.026,.031,.045),mix(vec3(.10,.022,.006),vec3(.26,.075,.016),n),r*.9)*(.55+1.3*sat(.55-side*.8))+vec3(.36,.44,.58)*smoothstep(.20,.0,abs(side+.58))*(.35-.25*r);}
vec3 flip(vec2 uv,float t,out float fresh){
  float f=1.-pow(1.-t,.588),n=floor(uAspect*4.6),x=uv.x*n,i=floor(x),c=(fract(x)-.5)*2.,a=abs(c),wide=uAspect/n,tip=rise(abs((i+.5)/n-uHands.x),f),line=rise(abs(uv.x-uHands.x),f),y=uv.y-tip,v=uv.y-line;
  fresh=step(y,-.05); vec3 col=fresh>.5?next(uv):was(uv);
  if(fresh<.5)col*=1.-.6*smoothstep(.16,.0,y)*smoothstep(1.1,.2,a); else col*=mix(.80,1.,smoothstep(-TALL,-TALL-.25,v))*(1.+.35*exp(y*7.));
  float cross_=abs(fract(-v/.31+.16)-.5)*.31,on=step(v,-.255)*step(-TALL,v);      // the bars across, which bow because the middle is ahead
  float shaft=.235,head=y>-.05?mix(.0,.66,sat((.20-y)/.25)):y>-.205?mix(.66,.80,sat((-.05-y)/.155)):y>-.25?.92:shaft;
  // the bars throw a soft shadow on the new world
  if(fresh>.5&&on>.5)col*=mix(.55,1.,smoothstep(.0,.05,min(cross_-.030,(a-shaft)*wide*.5)));
  if(on>.5&&cross_<.030)col=iron(vec2(uv.x*uAspect,v),(fract(-v/.31+.16)-.5)*.31/.030,.15);
  if(y<.20&&y>-TALL&&a<head){float s=c/max(head,.02);bool blade=y>-.205;col=iron(vec2(c*wide,y+i*.37),blade?sign(s)*.62+s*.25:s,blade?smoothstep(-.25,.15,y)*1.1:.0);
    if(blade){col+=vec3(.75,.55,.38)*smoothstep(.10,.0,abs(s))*.38;col+=vec3(1.,.50,.16)*smoothstep(.80,1.,a/max(head,.01))*.22*smoothstep(-.2,.2,y);}
    if(on>.5&&cross_<.05){float r=length(vec2(c*wide*.5,cross_));col=mix(col,mix(vec3(.40,.17,.05),vec3(.95,.66,.34),sat(.5-c*2.4+(fract(-v/.31+.16)-.5)*4.)),smoothstep(.021,.017,r));}}
  // flakes of rust fall from every point
  for(int k=0;k<7;k++){float K=float(k),b=hash(i*7.1+K*3.3+1.),e=hash(i*3.7+K*9.1),age=.03+.045*K+.03*e,at=rise(abs((i+.5)/n-uHands.x),max(0.,f-age));vec2 o=vec2((i+.5+(b-.5)*(.25+age*3.))/n,at+.1-age*age*(7.+6.*e)),q=(uv-o)*vec2(uAspect,1.);q=rot(b*6.+f*(9.+14.*e))*q;float r=.006+.012*e;if(max(abs(q.x),abs(q.y)*(1.3+b))<r&&f>age+.02&&at<1.9)col=mix(vec3(.20,.05,.012),vec3(.85,.34,.08),b*b)*(.7+.6*e);}
  return col;
}` };
