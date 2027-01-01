// The picture is a keyboard. A chord rolls outwards from the player's hands: every key goes down, and comes back up as the new world.
export const keys = { cover: /* glsl */`
vec3 flip(vec2 uv,float t,out float fresh){
  float n=floor(uAspect*9.6),x=uv.x*n,b=floor(x+.5),o=mod(b-1.,7.);      // white keys, and the black ones between them, as on a real keyboard
  bool black=(o<1.5||(o>2.5&&o<5.5))&&abs(x-b)<.30&&uv.y>.42; float mid=black?b:floor(x)+.5,wide=black?.30:.5,low=black?.42:0.,side=1.-abs(x-mid)/wide;
  float far=abs(mid-uHands.x*n)/n,l=sat((t-far*.86-(black?.05:0.))/.46),down=pow(sin(l*3.14159265),.75),edge=low+(black?.13:.17)*down;      // how far the near end of this key has gone down
  vec3 gold=vec3(1.,.70,.26); fresh=step(.5,l);
  if(uv.y<edge){float k=(uv.y-low)/max(edge-low,.001),arch=abs(length(vec2((x-mid)/wide,k*1.1-.1))-.72);fresh=1.;return (black?vec3(.012,.010,.014):vec3(.060,.022,.018))*(.4+k)+gold*(smoothstep(.12,.02,arch)*(black?0.:.35)+smoothstep(.16,.0,1.-k)*.9)*down;}      // its front, with a carved arch
  vec2 at=vec2(uv.x,low+(uv.y-edge)/(1.-edge)*(1.-low)); vec3 col=fresh>.5?next(at):was(at);
  col*=1.-.62*down*(1.-.45*uv.y); col*=mix(1.,smoothstep(0.,.10,side),min(1.,down*1.4)); col+=gold*down*(smoothstep(.10,.03,side)*.35+smoothstep(.05,.0,(uv.y-edge)*.5)*.8);
  if(black)col*=1.-.25*down; return col;
}` };
