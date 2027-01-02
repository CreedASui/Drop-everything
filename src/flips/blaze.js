// A ring of fire opens at the far end of the road and races towards the player, who drives right through it. Ahead of it the old world
// glows and trembles in the heat, and behind it the new one comes out of the flames.
export const blaze = { cover: /* glsl */`
vec3 burning(float k){k=sat(k);return vec3(.92,.085,.008)*smoothstep(0.,.50,k)+vec3(.62,.30,.022)*smoothstep(.38,.95,k)+vec3(.30,.26,.09)*smoothstep(.88,1.1,k);}
vec3 flip(vec2 uv,float t,out float fresh){
  vec2 size=vec2(uAspect,1.),o=(uv-uFar)*size;float f=1.-pow(1.-t,.588),r=max(length(o),.0005),a=atan(o.y,o.x),far=length(max(uFar,1.-uFar)*size)*1.18;
  float R=.012+far*pow(f,1.9),z=log(r/R);      // how big the ring is: it comes closer as steadily as everything else on the road. z: below 0 is behind it
  // Tongues of flame, which lick outwards and turn a little
  vec2 p=vec2(a*2.2+.5*z,z*1.5-uTime*1.7);float n=noise(p*1.7)*.55+noise(p*vec2(3.9,3.1)+9.)*.30+noise(p*vec2(9.,6.)+4.)*.15,w=abs(a)>2.9?smoothstep(3.1416,2.9,abs(a)):1.;n=mix(.5,n,w);
  float e=z+.62*(n-.5)*2.-.10;
  if(e>0.){      // the old world, just before the fire gets there
    vec2 shake=vec2(noise(uv*31.+uTime*9.)-.5,noise(uv*29.-uTime*8.)-.5)*.030*exp(-e*3.);vec3 c=was(uv+shake);fresh=0.;
    return mix(c,c*vec3(.85,.34,.16),.85*exp(-e*3.4))+burning(.75)*exp(-e*9.)*.62+vec3(1.,.16,.02)*exp(-e*2.4)*.12;
  }
  float deep=-e/.85;      // how far behind the front of the fire, 1 where it's out
  vec3 c=next(uv)*smoothstep(.10,1.25,deep);fresh=smoothstep(.2,.8,deep);float flame=pow(sat(1.-deep),1.35)*(.42+1.15*n)*mix(1.,.62,smoothstep(1.05,.75,abs(o.x)/max(-o.y,.001))*step(o.y,0.));      // lower over the board, so the notes stay the brightest thing there
  // sparks that are left in the air behind it
  vec2 q=vec2(a*13.,z*5.-uTime*3.),i=floor(q),g=fract(q)-.5;float h=hash2(i+3.),s=smoothstep(.16,.0,length((g-.6*(vec2(hash2(i+7.),h)-.5))*vec2(1.,.45)))*step(.72,h)*smoothstep(2.6,.3,deep);
  return c+burning(flame)*(.24+.68*flame)+vec3(1.,.50,.14)*s*.8*w;
}` };
