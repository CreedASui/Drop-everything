// Two stamping dies slam together from both sides and crush the old world between them. Sparks fly along the seam. The new world is cut into
// their faces, still glowing, and when they open again it is real.
export const dies = { cover: /* glsl */`
float grayOf(vec3 c){return dot(min(c,vec3(1.6)),vec3(.25,.6,.15));}
vec3 glowing(float k){return vec3(1.,.15,.02)*smoothstep(.0,.55,k)*.85+vec3(1.,.50,.10)*smoothstep(.35,.95,k)+vec3(1.,.80,.45)*.45*smoothstep(.85,1.3,k);}
float cog(float y){float k=abs(fract(y*4.5+.1)-.5)*2.;return smoothstep(.34,.50,k)-.5;}      // the seam has teeth, so the dies lock into each other
// The face of a die: brushed steel with the new world pressed into it. heat is how hot it still is.
vec3 pressed(vec2 uv,float heat){vec2 e=vec2(.0022*1.78/uAspect,.0022);float a=grayOf(next(uv-vec2(e.x,0.))),b=grayOf(next(uv+vec2(e.x,0.))),c=grayOf(next(uv-vec2(0.,e.y))),d=grayOf(next(uv+vec2(0.,e.y))),m=(a+b+c+d)*.25;
  vec3 N=normalize(vec3((a-b)*2.,(c-d)*2.,.42));float l=sat(dot(N,normalize(vec3(-.55,.62,.55)))),brush=.85+.3*noise(vec2(uv.x*9.,uv.y*420.));return vec3(.046,.050,.060)*brush*(.30+1.7*l)+vec3(.50,.55,.62)*pow(l,16.)*.36+glowing(m*1.5*heat)*heat*.9;}
vec3 flip(vec2 uv,float t,out float fresh){
  const float HIT=.25,LIFT=.43; float after=t-HIT,jolt=step(0.,after)*exp(-after*17.); uv+=vec2(sin(t*210.),cos(t*180.))*.008*jolt;
  float shut=sat(t/HIT),rise=sat((t-LIFT)/(1.-LIFT)),gap=t<HIT?1.-shut*shut:rise*rise*(3.-2.*rise)*1.08,W=.60,c=uHands.x,tooth=.040*cog(uv.y),seam=c+tooth,L=seam-gap*W,R=seam+gap*W,x=uv.x; vec3 col; fresh=1.;
  float heat=exp(-max(0.,t-LIFT)*4.5),side=x<seam?-1.:1.,edge=side<0.?L-x:x-R;      // how deep this place is inside a die
  if(edge<0.){      // between the dies
    float inside=min(x-L,R-x),thick=.085*gap;
    if(t<HIT){float k=(x-c)/max(gap*W,.004);col=was(vec2(c+k*W*mix(1.,.90,shut),uv.y));fresh=0.;col=mix(col,col*.5+glowing(.35+.6*shut)*.5,shut*shut*.8);}
    else{col=next(uv);col=mix(pressed(uv,1.)+glowing(grayOf(col)*1.3)*.5,col,smoothstep(.02,.34,t-LIFT));}
    if(inside<thick){float k=inside/thick;col=mix(vec3(.035,.038,.046)*(.6+.6*noise(vec2(uv.y*160.,2.))),col*.15,k*.3)+glowing(.62*(1.-k)+.25*shut*step(t,HIT))*.32*(1.-k);fresh=1.;}      // the thickness of the die
  }else{
    vec2 at=vec2(x-side*gap*W,uv.y);col=pressed(at,t<HIT?.35:heat);
    float rim=smoothstep(.006,.001,abs(edge-.007)),bolt=length(vec2((edge-.040)*uAspect,(fract(uv.y*7.)-.5)/7.)),head=smoothstep(.0135,.0115,bolt);col=mix(col,vec3(.09,.095,.11)*(1.25-bolt*50.),head);col+=vec3(.55,.60,.66)*rim*.28;col*=1.-.6*smoothstep(.006,.0,abs(bolt-.0145));
    col+=glowing(.9)*exp(-edge*26.)*(t<HIT?.25*shut*shut:.75*heat);
  }
  float line=abs(x-seam),burn=step(0.,after)*exp(-after*5.5)*(1.-smoothstep(.0,.12,gap)*step(LIFT,t));col+=glowing(1.25)*(smoothstep(.0045,.0,line)*1.1+exp(-line*38.)*.55)*burn;
  if(after>0.){float glow=0.;for(int i=0;i<30;i++){float n=float(i),age=after/(.30+.40*hash(n*2.3+.7));if(age>1.)continue;float y0=hash(n*3.1+.3),s=hash(n*1.7+.9)<.5?-1.:1.;vec2 v=vec2(s*(.14+.62*hash(n*7.7)),(hash(n*9.1)-.30)*.62),p=vec2(c+.040*cog(y0),y0)+v*age*(1.15-.35*age)-vec2(0.,.34*age*age),dir=normalize(vec2(v.x*uAspect,v.y-.68*age)),q=(uv-p)*vec2(uAspect,1.);glow+=smoothstep(.040*(1.-.5*age),.0,abs(dot(q,dir)))*smoothstep(.0045,.0008,abs(dot(q,vec2(-dir.y,dir.x))))*(1.-age);}col+=mix(vec3(1.,.55,.15),vec3(1.,.9,.7),.4)*min(glow,1.4)*1.6;}
  return col;
}` };
