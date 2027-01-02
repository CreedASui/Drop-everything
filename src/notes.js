// Notes, held notes, the targets, the gate, and everything that bursts out of them.
// Drawn after the world and its color grade, so notes stay bright in a gray world.
import * as THREE from 'three';
import { shared, glsl, SPEED, frameShape, rand } from './shaders.js';
import { LANES, ROWS } from './lanes.js';
import { ribbon as board, rings, wind } from './ribbon.js';
import { Bolts, ICE } from './bolts.js';

const MAX = 240, HOLDS = 64, BURSTS = 20, SPARKS = 18;

function copies(base, count, sizes) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, base.attributes[k]);
  const data = {}; for (const [k, n] of Object.entries(sizes)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); data[k] = a; }
  g.instanceCount = 0; return { g, data };
}

// How far away something really is where the board winds through the sky, and how well notes at the far end can be seen.
const SIGHT = `float away(vec3 c,float s){return uWind.z>0.?mix(s,min(s,max(0.,length(c-uEye)-8.6)),uWind.z):s;}float seen(float s,float from){return smoothstep(uReach,mix(uReach*from,uReach-40.,uWind.z),s);}`;

// Carbon. An axisymmetric spun-aluminium basket with a thick rubber roll,
// sloped carbon cone and raised dust cap. Only the inner driver moves.
function fretKey() {
  const points=[], indices=[];
  const slices=56;
  const profile=[[.727,-.164],[.784,-.110],[.784,.045],[.760,.091],
    [.740,.095],[.725,.083],[.651,.083],[.645,.062],
    [.628,.102],[.611,.136],[.582,.151],[.552,.145],[.527,.119],[.511,.081],
    [.485,.085],[.420,.039],[.319,-.001],[.247,-.023],[.221,.011],
    [.218,.071],[.206,.079],[.195,.068],[.181,.079],[.162,.113],[.127,.129],[.072,.137]];
  for(const [r,h] of profile){
    for(let j=0;j<slices;j++){
      const theta=j*2*Math.PI/slices;
      points.push(r*Math.cos(theta),h,-r*Math.sin(theta)*1.38);
    }
  }
  const tip=points.length/3;
  points.push(0,.141,0,0,-.164,0);
  for(let j=0;j<slices;j++){
    const k=(j+1)%slices;
    for(let i=0;i<profile.length-1;i++){
      const a=j+i*slices,b=k+i*slices;
      indices.push(a,b,a+slices,b,b+slices,a+slices);
    }
    indices.push(tip-slices+j,tip-slices+k,tip,k,j,tip+1);
  }
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  mesh.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(2*points.length/3),2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

// A shallow turned socket. The metal lip stays fixed while the rubber
// roll, cone, keeper ring and domed cap form one deformable surface.
function socketSeat() {
  const profile = [
    [.849,.056],[.821,.057],[.802,.065],[.796,.092],[.789,.137],
    [.778,.158],[.766,.166],[.749,.173],[.736,.170],[.728,.156],
    [.713,.158],[.702,.173],[.683,.180],[.650,.181],[.618,.177],
    [.605,.165],[.590,.159],[.579,.163],[.565,.161],[.555,.155],
    [.541,.147],[.524,.142],[.502,.153],[.480,.173],[.460,.178],
    [.441,.175],[.418,.159],[.398,.149],[.363,.150],[.319,.154],
    [.281,.163],[.259,.169],[.249,.180],[.235,.190],[.221,.190],
    [.207,.177],[.190,.177],[.173,.184],[.144,.201],[.102,.218],
    [.052,.227],[0,.231]
  ];
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r,h)), 64);
}

export class Notes {
  constructor() {
    this.scene = new THREE.Scene();
    this.u = { uNow: { value: 0 }, uKeys: { value: new Array(LANES).fill(0) }, uPop: { value: new Array(LANES).fill(0) }, uFire: { value: new Array(LANES).fill(0) }, uBuild: { value: new THREE.Vector4(-1, -1, 0, 0) }, uGate: { value: -999 }, uDrop: { value: 99 }, uGood: { value: 0 }, uFlat: { value: 1 }, uReach: { value: 275 }, uWave: { value: 0 }, uVolt: { value: 0 }, tWorld: { value: null }, tNext: { value: null }, uTurn: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uUp: { value: new THREE.Vector3(0, 1, 0) } };
    // Where the board winds through the sky, it hides the notes behind it. Everything else here is drawn on top of the picture of the world.
    this.sky = board(this.scene); this.hoops = rings(this.scene); this.wind = wind(this.scene); this.deep = []; this.behind = false;
    const make = (g, vertex, fragment, extra = {}) => {
      const m = new THREE.ShaderMaterial({ uniforms: { ...shared, ...this.u }, vertexShader: glsl + `uniform float uNow,uGate,uDrop,uGood,uFlat,uReach,uWave,uKeys[${LANES}],uPop[${LANES}],uFire[${LANES}];uniform vec4 uBuild;uniform vec3 uUp;` + SIGHT + vertex, fragmentShader: glsl + `uniform float uNow,uGate,uDrop,uGood,uFlat,uReach,uWave,uKeys[${LANES}],uPop[${LANES}],uFire[${LANES}];uniform vec4 uBuild;` + SIGHT + fragment, side: THREE.DoubleSide, ...extra });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); if (!m.depthTest) this.deep.push(m); return mesh;
    };
    const glow = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }, clear = { transparent: true, depthWrite: false, depthTest: false };
    const quad = new THREE.PlaneGeometry(1, 1);

    // A runway that keeps the road dark enough for the notes. It looks at the world behind it and only dims what is too bright,
    // most of all far away, where the notes are small. Each lane shows its color close to the line.
    make(new THREE.PlaneGeometry(1, 1, 2, 130), `varying vec2 vC;void main(){float s=mix(-30.,mix(uReach,uWind.x+8.,smoothstep(0.,.2,uWind.z)),uv.y*uv.y);vC=vec2((uv.x-.5)*(uRows*LW+1.3),s);gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(vC.x,.05,s)),1.);}`,
      ICE + `

float band(float dist,float hw){
  float fw=clamp(.53*fwidth(dist),.00035,.42);
  return (1.-smoothstep(hw-fw,hw+fw,abs(dist)))*min(1.,hw*1.9/fw);
}

varying vec2 vC;uniform float uVolt,uTurn;uniform sampler2D tWorld,tNext;uniform vec2 uPx;      // tNext: the world that is just arriving, and uTurn how much of it is there
void main(){
 float X=vC.x,Y=vC.y,r=abs(X)-uRows*LW*.5;
 float bx=X/LW+uRows*.5,L=clamp(floor(bx),0.,uRows-1.);
 float x=2.*(bx-L)-1.,d=abs(x),g=(1.-d)*LW*.5;
 g=max(0.,g);
 float motionEnabled=step(.5,uFlat),t=uNow*motionEnabled,z=Y+t*7.;
 float pulse=sat(.56*uMusic.x+.64*uPulse.x)*motionEnabled;
 vec3 c=uTrue[int(L+.5)];
 vec3 bed=vec3(.018,.024,.035),sep=vec3(.13),edge=vec3(.19);
 float divider=band(g,.028),side=band(r-.154,.217);
 {
  // Fixed perforations. Let the reflection travel, so the screen does
  // not strobe as the instrument shifts into a faster song.
  vec2 sbGrid = vec2(X*10.35, Y*8.25);
  vec2 sbFoot = fwidth(sbGrid);
  float sbDetail = 1.0-smoothstep(.16,.52,max(sbFoot.x,sbFoot.y));
  sbGrid.x += .5*mod(floor(sbGrid.y),2.0);
  vec2 sbCell = fract(sbGrid)-.5;
  float sbDist = length(sbCell);
  float sbAA = clamp(.48*max(sbFoot.x,sbFoot.y),.025,.26);
  float sbHole = 1.0-smoothstep(.32-sbAA,.32+sbAA,sbDist);
  float sbLip = 1.0-smoothstep(.018,.077+sbAA,abs(sbDist-.378));
  float sbSheen = .5+.5*cos(.79*z+.39*X);
  float sbReflection = .5+.5*cos(3.42*x);
  float sbFade = 1.0-smoothstep(6.0,45.0,Y);
  vec3 sbAlloy = vec3(.068,.082,.105)*(.71+.22*sbReflection+.39*sbSheen);
  vec3 sbMesh = sbAlloy*(1.0-.91*sbHole);
  sbMesh += vec3(.102,.131,.164)*sbLip*max(.0,sbCell.y*1.7-sbCell.x*.52);
  vec3 sbGrille = mix(sbAlloy*.71,sbMesh,sbDetail);
  float sbFace = smoothstep(.043,.183,g);
  float sbTint = (.036+.057*d*d+.038*pulse*sbSheen)*(.54+.46*sbFade);
  bed = (sbGrille+c*sbTint*(.54+.73*sbDetail*sbHole))*(.54+.46*sbFace);
  bed += c*(.045+.043*pulse)*exp(-9.3*g);
  // Extruded aluminium channel with a recessed fiber-optic seam.
  divider = band(g,.057);
  float sbBurr = band(g-.041,.008);
  float sbWire = band(g,.0135);
  sep = vec3(.018,.026,.042)+vec3(.29,.38,.50)*sbBurr*(.70+.26*sbSheen);
  sep += vec3(.53,.79,1.0)*sbWire*(.79+.19*sbSheen+.21*pulse);
  sep += c*.22*band(g-.025,.008);

  // Separate VU modules along each outside rail. A black bezel and
  // the two ballistics on either side keep this apart from the lanes.
  side = band(r-.212,.273);
  float sbForward = Y+.26;
  float sbUnit = floor(sbForward/3.36);
  float sbMeter = fract(sbForward/3.36)*10.0;
  float sbCellId = floor(sbMeter);
  float sbIndex = clamp(sbCellId,0.,8.);
  float sbThr = (sbIndex+.5)/9.;
  float sbPhase = sbUnit*1.57+sign(X)*.45;
  float sbLevel = clamp(.23+.66*pulse+.093*sin(3.9*t+sbPhase)+.065*sin(7.5*t-sbPhase),.13,1.);
  float sbActive = smoothstep(sbThr-.058,sbThr+.058,sbLevel);
  float sbMeterAA = clamp(abs(fwidth(Y))/.672,.023,.32);
  float sbSlot = (1.-smoothstep(.316-sbMeterAA,.316+sbMeterAA,abs(fract(sbMeter)-.50)))*(1.-step(9.,sbCellId));
  float sbMeterLOD = 1.-smoothstep(.11,.42,fwidth(Y));
  float sbPanel = band(r-.211,.166);
  float sbDiode = band(r-.211,.127);
  float sbMetal = band(r-.015,.016)+band(r-.405,.019);
  float sbRidge = band(r-.455,.009)+band(r+.035,.008);
  float sbPolish = .51+.32*sbSheen+.17*cos(.78*Y);
  vec3 sbCase = vec3(.10,.13,.17)*(.28+.74*sbPolish);
  sbCase += vec3(.62,.75,.90)*(.72*sbMetal+.51*sbRidge)*sbPolish;
  sbCase = mix(sbCase,vec3(.003,.008,.015),sbPanel);
  vec3 sbLamp = mix(vec3(.092,.94,.53),vec3(1.,.71,.13),smoothstep(4.0,5.9,sbIndex));
  sbLamp = mix(sbLamp,vec3(1.,.093,.037),smoothstep(6.,7.8,sbIndex));
  float sbHalo = exp(-9.4*abs(r-.211))*(1.-step(9.,sbCellId));
  vec3 sbLED = sbLamp*(sbSlot*sbDiode*(.119+sbActive*1.05)+.24*sbHalo*sbActive);
  sbLED += mix(sbLamp,vec3(1.),.31)*sbSlot*sbActive*band(r-.144,.016)*.42;
  edge = sbCase+mix(vec3(.17,.41,.27)*sbDiode*(.54+.44*pulse),sbLED,sbMeterLOD);
}

 float maxY=mix(uReach,uWind.x+8.,smoothstep(0.,.2,uWind.z));
 float reach=1.-smoothstep(maxY*.83,maxY,Y);
 float detailed=1.-smoothstep(8.,55.,Y);
 float nearBoard=1.-smoothstep(3.,22.,Y);
 vec3 behind_=texture2D(tWorld,gl_FragCoord.xy*uPx).rgb;if(uTurn>.001)behind_=mix(behind_,texture2D(tNext,gl_FragCoord.xy*uPx).rgb,uTurn);
 float envLum=dot(behind_,vec3(.23,.68,.09));
 float shield=mix(.939,.993,smoothstep(.05,.86,envLum));
 float ringing=max(uFire[int(L+.5)]*.46,uPop[int(L+.5)]);
 vec3 impact=c*(.042+.13*nearBoard)*ringing*(.23+.77*d);
 vec3 paint=mix(bed,sep,sat(divider))+impact;
 paint=mix(vec3(.013,.017,.029)+c*.015,paint,detailed);
 float edgeMask=sat(side);
 float icy=band(r-.16,.12);
 float meter=step(Y,uMeter*150.);
 edge=mix(edge,edge*.25+ICE*(.25+1.08*icy)*(.47+.53*meter),uVolt);
 float fill=1.-smoothstep(-.016,.015,r);
 float coverage=max(fill*shield,edgeMask);
 vec3 road=mix(paint,edge,edgeMask);
 gl_FragColor=vec4(max(road,vec3(0.)),coverage*reach);
}`, clear).renderOrder = -8;

    // The carpet of light you hold on to during a build-up.
    const carpet = new THREE.PlaneGeometry(1, 1, 2, 90);
    this.carpet = make(carpet, `varying vec2 vC;varying float vS;void main(){float a=(uBuild.x-uNow)*uSpeed,b=(uBuild.y-uNow)*uSpeed;float s=mix(max(a,0.),max(b,0.),uv.y);vC=vec2(uv.x*2.-1.,(s-b));vS=s;gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3((uv.x-.5)*9.1,.07,s)),1.);}`,
      `varying vec2 vC;varying float vS;void main(){if(uBuild.y<uNow||uBuild.x-uNow>5.)discard;float e=abs(vC.x),ch=fract(vC.y*.085+e*.55+uTime*(1.+uBuild.w*2.)),p=smoothstep(.0,.12,ch)*smoothstep(.55,.3,ch);
       vec3 c=mix(uLane[laneOf(vC.x*.5+.5)],vec3(1.),.25+.55*uBuild.w);float on=mix(.16,.75,uBuild.z);
       gl_FragColor=vec4(c*(p*on*(.5+1.6*uBuild.w)+on*.14+smoothstep(.93,1.,e)*(.5+on))*smoothstep(260.,120.,vS),1.);}`, glow);
    this.carpet.renderOrder = -7;

    // The gate. Let go when it reaches you.
    this.gate = make(frameShape(1, 1, .2, .034, 1.4), `varying vec3 vL;void main(){vL=position;vec3 c,r,u;float s=uGate-position.z;roadFrame(s,c,r,u);float k=1.+.04*sin(uTime*30.)*uBuild.w;vec3 w=c+r*position.x*11.6*k+u*(position.y*9.6*k+4.2);gl_Position=uGate<-20.||uGate>300.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
      `varying vec3 vL;void main(){float a=atan(vL.y,vL.x)/TAU+.5;vec3 c=uLane[int(mod(a*uRows*4.+uTime*6.,uRows))];gl_FragColor=vec4(mix(c,vec3(1.),.35+.5*uBuild.z)*(1.1+1.5*uBuild.z+.6*uBuild.w)*mix(.42,1.,smoothstep(2.,46.,uGate)),1.);}`, glow);
    this.gate.renderOrder = -7;

    // Long notes.
    const ribbon = new THREE.PlaneGeometry(1, 1, 1, 96);
    this.holds = copies(ribbon, HOLDS, { iH: 4 });
    make(this.holds.g, `attribute vec4 iH;varying vec2 vC;varying float vL,vA,vS,vTail;void main(){float a=(iH.y-uNow)*uSpeed,b=(iH.z-uNow)*uSpeed;float s=mix(a,b,uv.y);vC=vec2(uv.x*2.-1.,s-a);vL=iH.x;vA=iH.w;vS=s;vTail=b-s;float wave=uWave*step(.5,iH.w);gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(laneX(iH.x)+(uv.x-.5)*(.92+.5*wave)*BIG+sin(s*.62-uTime*17.)*.62*wave*smoothstep(0.,5.,s),.16+.45*wave*(.5+.5*sin(s*.62-uTime*17.+1.6)),s)),1.);}`,
      `

float band(float dist,float hw){
  float fw=clamp(.53*fwidth(dist),.00035,.42);
  return (1.-smoothstep(hw-fw,hw+fw,abs(dist)))*min(1.,hw*1.9/fw);
}

varying vec2 vC;varying float vL,vA,vS,vTail;
void main(){
 float x=vC.x,d=abs(x),y=vC.y,held=sat(vA),t=uNow*step(.5,uFlat);
 float pulse=sat(.56*uMusic.x+.64*uPulse.x)*step(.5,uFlat);
 vec3 c=uLane[int(vL+.5)],col=c;float alpha=1.;
 {
  // An oscilloscope trace lives inside a darker sleeve. The central
  // conductor stays continuous when the wave crosses either side.
  float sbDetail = 1.-smoothstep(.19,.66,fwidth(y));
  float sbHead = smoothstep(.0,.44,y);
  float sbPhase = 3.72*y-5.46*t;
  float sbSwirl = .61*sin(sbPhase)+.23*sin(2.*sbPhase+.71)+.16*sin(3.*sbPhase-.38);
  float sbGain = (.56+.12*pulse+.19*held)*(.82+.18*sin(1.97*y-2.86*t));
  float sbCurve = sbSwirl*sbGain*sbHead*sbDetail;
  float sbTrace = x-sbCurve;
  float sbThin = band(sbTrace,.073+.013*held);
  float sbInk = band(sbTrace,.127+.021*held);
  float sbGlow = exp(-6.8*abs(sbTrace));
  float sbAxis = band(x,.041);
  float sbGuide = band(d-.798,.021);
  float sbSheath = band(d,.825);
  float sbGrid = band(fract(y*1.27)-.5,.019)*sbDetail;
  float sbFill = 1.-smoothstep(.0,.09,abs(x-.5*sbCurve)-.5*abs(sbCurve));
  vec3 sbBody = vec3(.006,.012,.021)+c*(.115+.12*sbFill+.073*sbGrid);
  vec3 sbCore = mix(c,vec3(1.),.43+.27*held);
  col = sbBody+c*(.61*sbAxis+.43*sbGuide+.65*sbInk+.39*sbGlow)*(1.+.63*held);
  col += sbCore*sbThin*(.94+.55*held);
  alpha = sat(.43*sbSheath+.61*sbAxis+.36*sbGuide+.69*sbFill+.94*sbInk+.23*sbGlow);
}

 float antialias=clamp(fwidth(vC.x)*.63,.007,.15);
 float headway=smoothstep(9.,32.,vS);
 float center=1.-smoothstep(.45-antialias,.56+antialias,d);
 alpha=mix(alpha,max(alpha,center*.78),headway);
 col=mix(col,c*(.91+.26*held),headway*.75);
 float cap=(1.-smoothstep(.034,.099+fwidth(vTail),vTail))*center;
 col+=mix(c,vec3(1.),.36)*cap*.68;
 alpha=max(alpha,cap);
 col+=c*held*uWave*.46;
 if(vA<0.){col=vec3(.118,.121,.137);alpha*=.76;}
 gl_FragColor=vec4(max(vec3(0.),col),sat(alpha)*seen(vS,.74));
}`, clear).renderOrder = -6;

    // Chaos: lightning and shock waves. The notes are drawn over them.
    this.bolts = new Bolts(make, copies, glow); const volt = 'uniform float uVolt;' + ICE;

    // The rings are inlaid in the road, below the subwoofers. The same
    // small lateral correction on both layers softens outside-lane skew.
    this.u.uTouch = { value: Array.from({length:LANES}, () => new THREE.Vector4(0,1,0,0)) };
    this.socketStamp = new Array(LANES).fill(null);
    const mount = `
      float socketX(float lane, float s, float offset, vec3 center){
        float z=max(1.,-(viewMatrix*vec4(center,1.)).z);
        float lateral=laneX(lane);
        float nearLine=1.-smoothstep(1.5,10.,abs(s));
        return lateral*(1.+.56*nearLine*offset/z);
      }
      float socketDepth(float s){
        return mix(1.,.884*(1.+.54*(BIG-1.)),1.-smoothstep(1.5,10.,abs(s)));
      }`;
    // Targets on the line.
    const targets = copies(quad, LANES, { iL: 1 }); for (let i = 0; i < LANES; i++) targets.data.iL.array[i] = i; this.targets = targets.g;
    const seats = copies(socketSeat(), LANES, {}).g;
    seats.setAttribute('iL', targets.data.iL);
    this.seats = seats;
    make(seats, mount + `
       uniform vec4 uTouch[${LANES}];
       attribute float iL;
       varying vec2 vC;
       varying vec3 vFace;
       varying float vI, vJump;
       void main(){
         int i=int(iL+.5);
         vI=iL;
         vC=vec2(position.x,-position.z);
         float radius=length(vC);
         vec4 press=uTouch[i];
         float motion=step(.5,uFlat);
         float depth=mix(uKeys[i],press.x,motion);
         // A damped response to the game's kick. Only the pressed cap lifts.
         float age=-log(max(uPulse.x,.00001))/5.5;
         float kick=1.62*sin(31.5*age)*exp(-10.8*age);
         vJump=motion*uKeys[i]*smoothstep(.08,.72,depth)*kick*(.66+.42*sat(uMusic.x));
         float piston=.102*vJump-.071*depth;
         float t=clamp((radius-.248)/.245,0.,1.);
         float w=1.-t*t*(3.-2.*t);
         float lift=position.y+piston*w;
         float width=1.+(.12*vJump-.12*depth)*w;
         // As the diaphragm flexes, tilt the normals with it.
         float slope=-6.*t*(1.-t)*piston/.245;
         vec2 outward=vC/max(radius,.0001);
         vec2 face=vec2(normal.x,-normal.z)-normal.y*slope*outward;
         vFace=normalize(vec3(face.x,normal.y,face.y));
         float scale=width*(1.+.036*clamp(uPop[i],0.,1.));
         float along=vC.y*1.38*socketDepth(0.)*scale;
         vec3 c,r,u; roadFrame(0.,c,r,u);
         float x=socketX(iL,0.,along,c)+vC.x*BIG*scale;
         gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(x,lift,along)),1.);
       }`,
      volt + `
uniform vec4 uTouch[${LANES}];
       varying vec2 vC;
       varying vec3 vFace;
       varying float vI,vJump;
       void main(){
         int i=int(vI+.5);
         vec3 c=uTrue[i],n=normalize(vFace);
         vec4 press=uTouch[i];
         float p=uPop[i],key=uKeys[i],motion=step(.5,uFlat);
         float breath=.5-.5*cos(4.4*uNow);
         float light=key*(.93+.07*breath*motion),rise=max(0.,vJump);
         float r=length(vC),theta=atan(vC.y,vC.x+.00001);
         float aa=clamp(.56*fwidth(r),.004,.055);
         float top=sat(n.y);
         float cover=1.-smoothstep(.796,.847,r);
         float diffuse=sat(dot(n,normalize(vec3(-.46,.87,.41))));
         float gleam=pow(sat(dot(n,normalize(vec3(-.38,.88,.34)))),14.);
         float returnLight=pow(sat(dot(n,normalize(vec3(.50,.80,-.46)))),20.);
         float rake=.5+.5*cos(2.*theta+.64);
         float spec=gleam+.55*returnLight;
         vec3 alloy=vec3(.70,.80,.96)*(.045+.18*diffuse+.65*spec+.19*rake*rake);
         float turn=cos(215.*r)*(1.-smoothstep(.006,.016,aa));
         float trim=1.-smoothstep(.007,.017+aa,abs(r-.761));
         float lip=1.-smoothstep(.004,.013+aa,abs(r-.573));
         float barrel=smoothstep(.764,.785,r)*(1.-smoothstep(.796,.805,r));
         float streak=.5+.5*cos(4.*theta+.5);
         float cut=1.-smoothstep(.001,.004+aa,abs(r-.793));
         float wire=1.-smoothstep(.040-aa,.056+aa,abs(r-.656));
         float coil=1.-smoothstep(.006,.020+aa,abs(r-.232));
         float roll=1.-smoothstep(.010,.043+aa,abs(r-.464));
         float cap=1.-smoothstep(.197-aa,.214+aa,r);
         // Brushed outer bevel with a recessed light pipe and dark gasket.
         vec3 led=mix(c,vec3(1.),.24);
         float bezel=smoothstep(.726,.741,r)*(1.-smoothstep(.776,.791,r));
         vec3 metal=alloy*(bezel*(.31+.07*turn)+.70*trim+.52*lip);
         vec3 o=vec3(.004,.006,.011)+metal;
         o+=barrel*(vec3(.014,.017,.022)+vec3(.10,.13,.17)*pow(streak,5.)+.057*c);
         o+=cut*barrel*vec3(.26,.31,.39)*(.18+.59*streak);
         o+=c*wire*(.38+.38*top+.19*diffuse+.15*rake+light*.56+p);
         o+=led*wire*(.12*spec+.20*light);
         o+=c*(.052+.16*key)*exp(-29.*abs(r-.652));
         // Matte suspension, cone and the central metal dome.
         float inside=1.-smoothstep(.49,.55,r);
         float contact=1.-smoothstep(.010,.099,abs(r-.273));
         float wall=(1.-cap)*inside;
         vec3 rubber=vec3(.42,.52,.66)*(.009+.020*diffuse+.119*spec);
         o+=rubber*roll;
         o+=wall*(vec3(.007,.011,.017)*(.38+.76*diffuse)+c*(.019+.17*light));
         o+=c*wall*(.05+.13*light+.06*rise)*spec;
         o*=1.-contact*(.36+.46*rise);
         o+=cap*(vec3(.023,.031,.045)*(.29+.47*diffuse+.91*spec+.09*turn)
             +c*(.020+.06*light+.11*rise)+mix(c,vec3(1.),.32)*spec*(.037+.10*light+.22*rise));
         o+=coil*(alloy*.29+c*(.28+.42*light)+led*(.62*light+.21*rise));
         o+=led*light*roll*(.27+.29*spec);
         o+=c*light*(.32*exp(-19.*abs(r-.406))+.18*exp(-26.*abs(r-.62)));
         // A sweep inside the ring signals a fret even before a strum.
         float phase=press.y;
         float sweepRadius=mix(.125,.537,mix(phase,1.-phase,press.z));
         float energy=mix(clamp(press.w,0.,1.)*.60,1.,press.z)*motion;
         float sweep=(1.-smoothstep(.006,.040+aa,abs(r-sweepRadius)))*energy*(1.-smoothstep(.36,1.,phase));
         o+=led*sweep*.92;
         o+=c*p*.84*inside+mix(c,vec3(1.),.27)*p*cap;
         o+=ICE*wire*uVolt*(.10+.50*hash(floor(uTime*11.+vI*.4)+vI*9.));
         gl_FragColor=vec4(o,cover);
       }`, { ...clear, side: THREE.FrontSide }).renderOrder = -5;


    // The line that fills outwards as the drop comes closer.
    make(quad.clone(), `varying vec2 vC;void main(){vC=position.xy*2.;gl_Position=uBuild.y<uNow-.02||uNow<uBuild.x?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(position.x*9.4,.14,position.y*2.6)),1.);}`,
      `varying vec2 vC;void main(){float e=abs(vC.x),y=abs(vC.y),full=step(e,uBuild.w);float core=smoothstep(.16,.04,y),halo=exp(-y*4.5);gl_FragColor=vec4(mix(uLane[laneOf(vC.x*.5+.5)],vec3(1.),.6)*(core*1.9+halo*.7)*full*(.35+.65*uBuild.z),1.);}`, glow).renderOrder = -4;

    // Notes: a dark edge first so they read on any background, then the note.
    this.notes = copies(fretKey(), MAX, { iN: 4 });
    // On a guitar, notes that need no strum wear a white halo.
    this.glow = false; this.wave = 0; this.halos = copies(quad, MAX, {}).g; this.halos.setAttribute('iN', this.notes.data.iN);
    make(this.halos, mount + `attribute vec4 iN;varying vec2 vC;varying float vS;void main(){float s=(iN.y-uNow)*uSpeed;vec3 c,r,u;roadFrame(s,c,r,u);float far=1.+1.3*smoothstep(16.,210.,away(c,s));vS=s;vC=position.xy*vec2(3.7,4.6);float off=vC.y*far*socketDepth(s),x=socketX(iN.x,s,off,c);roadFrame(s+off,c,r,u);
       gl_Position=iN.w<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(c+r*(x+vC.x*far*BIG)+u*.17,1.);}`,
      `varying vec2 vC;varying float vS;void main(){
         float d=length(vC/vec2(1.,1.38))-.886;
         float aa=clamp(.54*fwidth(d),.006,.082);
         float line=1.-smoothstep(.04-aa,.073+aa,abs(d));
         gl_FragColor=vec4(vec3(2.6*line+.84*exp(-5.*abs(d)))*seen(vS,.78),1.);
       }`, glow).renderOrder = -3;
    const place = mount + `attribute vec4 iN;varying vec3 vL,vN;varying float vI,vG,vS,vR;void main(){float s=(iN.y-uNow)*uSpeed;vL=position;vI=iN.x;vG=iN.z;vS=s;vR=fract(iN.y*7.31);vec3 c,r,u;roadFrame(s,c,r,u);float far=1.+1.3*smoothstep(16.,210.,away(c,s));`;
    make(this.notes.g, place + `vec3 q=position*far*vec3(1.053*BIG,1.,1.085);q.z*=socketDepth(s);float x=socketX(iN.x,s,-q.z,c);roadFrame(s-q.z,c,r,u);vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(x+q.x)+u*(.153+q.y*.28),1.);}`,
      volt + `varying vec3 vL,vN;varying float vI,vG,vS,vR;void main(){gl_FragColor=vec4(mix(vec3(.003,.004,.013),ICE*.8,uVolt*(vG<-.5?0.:.20+.45*hash(floor(uTime*11.+vR)+vR*50.))*smoothstep(120.,50.,vS)),.96*seen(vS,.78));}`, clear).renderOrder = -2;
    make(this.notes.g, 'varying float vDrive;' + place + `
       vec3 q=position*far;q.x*=BIG;
       float radius=length(position.xz/vec2(1.,1.38));
       // uPulse.x decays as exp(-5.5*seconds since kick). A finite, causal
       // impulse lets the cone move only after the music reaches the listener.
       float age=-log(max(uPulse.x,.00001))/5.5;
       float kick=sin(31.5*age)*exp(-10.8*age)*1.62;
       float floorBass=clamp(uMusic.x-.48,-.34,.37);
       vDrive=step(.5,uFlat)*clamp(kick+.32*floorBass,-.49,1.);
       float coneWeight=1.-smoothstep(.218,.510,radius);
       q.xz*=1.+.126*vDrive*coneWeight;
       q.y+=vDrive*.165*coneWeight*far;
       q.z*=socketDepth(s);float x=socketX(iN.x,s,-q.z,c);roadFrame(s-q.z,c,r,u);vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(x+q.x)+u*(.284+q.y),1.);}`,
      volt + `varying vec3 vL,vN;varying float vI,vG,vS,vR,vDrive;void main(){vec3 c=uLane[int(vI+.5)];float top=sat(vN.y);
       vec2 p=vL.xz/vec2(1.,1.38);
       float r=length(p),theta=atan(p.y,p.x+.00001);
       float aa=clamp(.53*fwidth(r),.004,.081);
       float pix=max(fwidth(p.y),fwidth(p.x));
       float light=.5+.5*cos(theta*2.+.73);
       float rake=.5+.5*cos(theta*2.-1.33);
       float spec=pow(light,6.)+.43*pow(rake,9.);
       // A diagonal twill. Alternate bundles turn at each intersection.
       // Filter to a grey weave once a fibre gets smaller than a pixel.
       vec2 warp=vec2(p.x+p.y,p.x-p.y)*10.6;
       float crossOver=.5+.5*cos(3.14159*(floor(warp.x)+floor(warp.y)));
       float thread=mix(fract(warp.x),fract(warp.y),crossOver);
       float weave=(.35+.65*crossOver)*sin(3.14159*thread);
       weave=mix(0.,weave-.40,1.-smoothstep(.027,.056,pix));
       float cut=sin(r*166.)*(1.-smoothstep(.006,.018,aa));
       vec3 alloy=vec3(.87,.90,.98)*(.19+.34*light+.57*spec+.063*cut);
       float lip=1.-smoothstep(.009-aa,.023+aa,abs(r-.757));
       float lens=1.-smoothstep(.030-aa,.046+aa,abs(r-.692));
       float side=1.-smoothstep(.011,.028+aa,abs(vL.y+.051));
       vec3 frame=alloy*(lip+.067+.074*top)+c*(lens*(1.29+.16*light)+side*(1.-top)*1.12);
       // A deep, black surround with a narrow specular crown.
       float crown=1.-smoothstep(.001,.048+aa,abs(r-.588-.038*cos(theta+.91)));
       float rubber=.012+.018*light+.047*top+.196*crown*crown*(.15+.85*light);
       vec3 roll=vec3(.8,.88,1.)*rubber+c*(.032+.119*crown)*rake;
       roll*=.76+.24*smoothstep(.0,.024+aa,abs(r-.623));
       // Carbon bundles carry through the cone, backlit through a translucent
       // dyed diaphragm. The sheen travels outward as the driver lifts.
       float taper=smoothstep(.238,.474,r);
       float reflected=1.-smoothstep(.006,.105+aa,abs(r-.369-.116*vDrive));
       float peak=1.-smoothstep(.012,.042+aa,abs(r-.470));
       float shade=.42+.49*taper+.21*light+.18*vDrive+.12*weave;
       vec3 cone=c*(shade+.29*reflected+.33*peak);
       cone+=mix(c,vec3(1.),.27)*(.17*spec+.54*peak+.25*reflected*light);
       // Satin cap with a fine carbon twill. The weave fades before aliasing.
       float detail=1.-smoothstep(.010,.033,pix);
       vec2 local=p*vec2(1.05,1.);
       vec2 fibre=vec2(local.x+.73*local.y,local.y-.73*local.x)*30.;
       float twill=sin(TAU*fibre.x)*sin(TAU*fibre.y)*.47
         +cos(3.14159*(fibre.x-fibre.y))*.44;
       float glint=1.-smoothstep(.014,.179,length(p+vec2(.072,.13)));
       float coat=1.-smoothstep(.005,.045,abs(p.y+p.x*.46+.116+.016*vDrive));
       float turn=cos(r*375.)*(1.-smoothstep(.004,.009,aa));
       float skirt=1.-smoothstep(.004,.015+aa,abs(r-.213));
       float groove=1.-smoothstep(.006,.017+aa,abs(r-.179));
       vec3 cap=vec3(.69,.80,.94)*(.013+.065*glint+.027*detail*twill+.013*coat);
       cap+=c*(.026+.076*glint+.029*vDrive);
       cap+=alloy*skirt*(.83+.17*turn);
       cap+=c*groove*(.16+.065*vDrive+.16*spec);
       // A stamped three-bar mark. Its scale stays constant on the cap.
       vec2 mark=vec2(p.x+p.y*.25,p.y);
       float col=clamp(floor(mark.x/.064+.5),-1.,1.);
       float height=.102-.049*abs(col);
       vec2 m=abs(mark-vec2(.064*col,-.009*col))-vec2(.011,height-.012);
       float glyph=length(max(m,0.))+min(max(m.x,m.y),0.)-.009;
       float markAA=clamp(aa,.004,.022);
       float engraving=1.-smoothstep(-markAA,markAA,glyph);
       float outline=1.-smoothstep(.0,.009+markAA,glyph);
       float legible=1.-smoothstep(.031,.060,pix);
       cap*=1.-.9*outline*legible;
       vec3 badge=mix(c,vec3(.88,.95,1.),.58+.21*glint)*(.73+.26*vDrive+.24*coat);
       cap+=badge*engraving*legible;
       vec3 driver=mix(cap,cone,smoothstep(.224-aa,.237+aa,r));
       vec3 o=mix(driver,roll,smoothstep(.494-aa,.513+aa,r));
       o=mix(o,frame,smoothstep(.634-aa,.649+aa,r));
       o=mix(o,c*(.85+.76*top),smoothstep(.033,.078,aa));
       // In chaos sparks crawl over it.
       if(uVolt>0.){float k=floor(uTime*13.+vR*3.),z=abs(noise(vL.xz*vec2(2.3,3.1)+vec2(k*3.7+vR*40.,k*1.9))-.5);o+=ICE*uVolt*smoothstep(95.,30.,vS)*smoothstep(.060,.0,z)*(.15+.60*top);}
       if(vG<-.5)o=vec3(.16)*(.5+top);gl_FragColor=vec4(o,seen(vS,.78));}`, { transparent: true }).renderOrder = -1;

    // What happens when a note lands. Its target kicks (see above), the note itself bursts open, a ring runs over the road, a flame
    // shoots up and sparks fly. A perfect hit also flashes like a star. iB: lane, time, strength, a random number.
    const r = rand(33), bits = [];
    this.rings = copies(quad, BURSTS, { iB: 4 }); this.pops = copies(fretKey(), BURSTS, {}).g; this.pops.setAttribute('iB', this.rings.data.iB);
    make(this.pops, `attribute vec4 iB;varying vec3 vN,vL;varying vec4 vB;void main(){float g=uNow-iB.y,k=g/.13,e=1.-exp(-g*20.);vB=vec4(iB.x,k,iB.zw);vN=normal;vL=position;vec3 q=position*vec3(BIG*(1.+.42*e),1.-.6*min(k,1.),1.+.65*e)*(.55+.45*iB.z),c,r,u;roadFrame(-q.z,c,r,u);
       gl_Position=g<0.||k>1.||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(c+r*(laneX(iB.x)+q.x)+u*(.42+q.y+.35*e),1.);}`,
      `varying vec3 vN,vL;varying vec4 vB;void main(){float f=(1.-vB.y)*(1.-vB.y),edge=pow(1.-abs(vN.y),1.5);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.5*f*edge)*(.10+1.25*edge)*f*mix(.6,1.,uFlat),1.);}`, glow);
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=(uNow-iB.y);vC=position.xy*2.;vB=vec4(iB.x,g,iB.zw);float k=mix(1.8,3.2+2.2*iB.z,1.-exp(-g*12.));gl_Position=g<0.||g>.36||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(laneX(iB.x)+position.x*k*BIG,.2,position.y*k*.9)),1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float l=length(vC),f=1.-vB.y/.36,ring=smoothstep(.035+.07*f,.0,abs(l-.86))+.35*smoothstep(.04,.0,abs(l-.60))*step(.9,vB.z);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4((mix(c,vec3(1.),.15)*ring*1.25+c*exp(-l*l*5.)*.9*f)*f*f*(.50+.50*vB.z),1.);}`, glow);
    // The flame: bright at the target and thin above it, so the next notes stay visible behind it. The better the player does, the higher it goes.
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,life=.20+.14*iB.z;vC=vec2(position.x*2.,position.y+.5);vB=vec4(iB.x,g/life,iB.zw);vec3 p=bend(vec3(laneX(iB.x),.1,0.));float tall=(1.1+3.1*iB.z)*(1.-exp(-g*26.))*(.85+.5*uLife);p+=vec3(position.x*(1.7+.7*iB.z)*BIG,0.,0.)+uUp*(position.y+.5)*tall;gl_Position=g<0.||g>life||iB.z<.4?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float y=vC.y,f=1.-vB.y,n=noise(vec2(vC.x*2.3+vB.w*31.,y*2.6-vB.y*5.+vB.w*17.))*.65+noise(vec2(vC.x*5.+vB.w*9.,y*6.-vB.y*9.))*.35,w=(1.-y)*.85+.05,b=smoothstep(1.,.05,abs(vC.x+(n-.5)*1.3*y)/w)*(1.-y)*smoothstep(.15,.55,n+.55-y*.7)*smoothstep(.0,.20,y+.035*(1.-vC.x*vC.x)-.01);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.45,1.,b)*.8)*b*f*(1.1+1.2*vB.z)*uFlat,1.);}`, glow);
    make(this.rings.g, `attribute vec4 iB;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,k=g/.12;vC=position.xy*2.;vB=vec4(iB.x,k,iB.zw);vec3 p=bend(vec3(laneX(iB.x),.55,0.));vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p+=(R*position.x+U*position.y)*6.4*(.55+.45*min(1.,k*3.));gl_Position=g<0.||k>1.||iB.z<.9?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){vec2 a=abs(vC);float f=(1.-vB.y)*(1.-vB.y),s=exp(-a.y*42.)*exp(-a.x*3.6)+exp(-a.x*42.)*exp(-a.y*4.4)+.35*exp(-dot(vC,vC)*40.);vec3 c=uLane[int(vB.x+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.55)*s*f*1.5*uFlat,1.);}`, glow);
    // While a long note is held, its target burns and throws sparks.
    make(targets.g, `attribute float iL;varying vec2 vC;varying float vI,vF;void main(){vF=uFire[int(iL+.5)];vI=iL;vC=vec2(position.x*2.,position.y+.5);vec3 p=bend(vec3(laneX(iL),.1,0.));float tall=(2.2+.5*sin(uNow*23.+iL*2.)+1.2*uWave)*vF*(.85+.5*uLife);p+=vec3(position.x*2.5*BIG,0.,0.)+uUp*(position.y+.5)*tall;gl_Position=vF<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `varying vec2 vC;varying float vI,vF;void main(){float y=vC.y,t=uNow,n=noise(vec2(vC.x*2.1+vI*7.,y*2.4-t*7.))*.65+noise(vec2(vC.x*4.6-vI*5.,y*5.-t*12.))*.35,w=(1.-y)*.8+.05,b=smoothstep(1.,.05,abs(vC.x+(n-.5)*1.2*y)/w)*(1.-y)*smoothstep(.2,.6,n+.5-y*.7),base=exp(-dot(vec2(vC.x*1.5,y*5.),vec2(vC.x*1.5,y*5.)));vec3 c=uLane[int(vI+.5)];gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.45,1.,b)*.7+.12*base)*(b*1.35+base*.7)*vF*mix(.5,1.,uFlat),1.);}`, glow);
    for (let i = 0; i < SPARKS; i++) bits.push(r(), r(), r(), r());
    const spark = new THREE.PlaneGeometry(1, 1); this.sparks = copies(spark, BURSTS * SPARKS, { iB: 4, iR: 4 }); this.sparks.data.iR.array.forEach((_, i, a) => a[i] = bits[i % bits.length]);
    make(this.sparks.g, `attribute vec4 iB,iR;varying vec2 vC;varying vec4 vB;void main(){float g=uNow-iB.y,life=(.30+.45*iR.w)*(.45+.55*iB.z);vC=position.xy*2.;vB=vec4(iB.x,g/life,iB.zw);float rr=fract(iR.x+iB.w*7.13),ry=fract(iR.y+iB.w*3.71);vec3 v=vec3((rr-.5)*17.,5.+ry*14.,(iR.z-.3)*-11.)*(.35+.65*iB.z);vec3 p=vec3(laneX(iB.x),.4,0.)+v*g+vec3(0.,-22.*g*g,0.);
       vec2 dir=normalize(v.xy+vec2(0.,-44.*g));vec2 q=position.x*dir*(.5+.3*iR.y)+position.y*vec2(-dir.y,dir.x)*.11;gl_Position=g<0.||g>life||(iB.z<.4&&iR.w>.4)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p+vec3(q,0.),1.);}`,
      `varying vec2 vC;varying vec4 vB;void main(){float f=1.-vB.y;gl_FragColor=vec4(mix(uLane[int(vB.x+.5)],vec3(1.),.5)*smoothstep(1.,.2,length(vC))*f*2.6,1.);}`, glow);

    // The drop itself: a low wave of light leaving down the road, and a storm of sparks.
    make(new THREE.PlaneGeometry(1, 1, 24, 4), `varying vec2 vC;void main(){vC=vec2(position.x*2.,position.y*2.);float s=uDrop*230.+position.y*16.;gl_Position=uDrop>1.1||uGood<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(bend(vec3(position.x*(30.+uDrop*60.),.3,s)),1.);}`,
      `varying vec2 vC;void main(){float f=exp(-uDrop*2.6),e=exp(-vC.y*vC.y*9.)*(1.-vC.x*vC.x);vec3 c=uLane[laneOf(vC.x*.5+.5)];gl_FragColor=vec4(mix(c,vec3(1.),.4)*e*f*1.5*uFlat,1.);}`, glow);
    const storm = copies(spark, 260, { iR: 4 }); storm.data.iR.array.forEach((_, i, a) => a[i] = r()); storm.g.instanceCount = 260;
    make(storm.g, `attribute vec4 iR;varying vec2 vC;varying float vF,vL;void main(){float life=.7+iR.w*1.1,g=uDrop;vC=position.xy*2.;vF=1.-g/life;vL=floor(iR.x*(uRows-.01));float a=(iR.x-.5)*3.5;vec3 v=vec3(sin(a)*(14.+iR.y*26.),9.+iR.z*24.,-cos(a)*iR.y*34.);vec3 p=vec3((iR.x-.5)*8.,.4,0.)+v*(1.-exp(-g*2.2))/2.2*1.5+vec3(0.,-9.*g*g,0.);
       vec2 dir=normalize(v.xy*exp(-g*2.2)+vec2(0.,-12.*g));vec2 q=position.x*dir*(.45+1.1*exp(-g*4.))+position.y*vec2(-dir.y,dir.x)*.13;gl_Position=g>life||uGood<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p+vec3(q,0.),1.);}`,
      `varying vec2 vC;varying float vF,vL;void main(){gl_FragColor=vec4(mix(uLane[int(vL+.5)],vec3(1.),.12)*smoothstep(1.,.15,length(vC))*vF*2.3*uFlat,1.);}`, glow);
    this.bursts = []; this.key = new Array(LANES).fill(0); this.fire = new Array(LANES).fill(0); this.spat = new Array(LANES).fill(-9);
  }

  // Each input has its own travel and release. Fretting doesn't fire a burst.
  updateSockets(judge, now, dt) {
    this.seats.instanceCount = ROWS;
    const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const reset = this.socketJudge !== judge || now < this.socketTime - .03;
    this.socketJudge = judge;
    this.socketTime = now;
    for (let i = 0; i < LANES; i++) {
      const motion = this.u.uTouch.value[i];
      const stamp = i < ROWS ? judge.keys[i] ?? null : null;
      const down = stamp !== null;
      if (reset || i >= ROWS || (!down && !elapsed)) {
        this.socketStamp[i] = null;
        motion.set(0, 1, 0, 0);
      }
      // A changed timestamp also catches a lift and re-press between frames.
      if (stamp !== this.socketStamp[i]) {
        const replaced = down && this.socketStamp[i] !== null;
        this.socketStamp[i] = stamp;
        motion.w = replaced ? Math.min(.42, motion.x) : motion.x;
        motion.y = 0;
        motion.z = down ? 1 : 0;
      }
      const t = motion.y = Math.min(1, motion.y + elapsed / (down ? .176 : .204));
      const spring = t < 1 ? Math.exp(-6.2 * t) * (Math.cos(8.25 * t) + .27 * Math.sin(8.25 * t)) : 0;
      motion.x = motion.z + (motion.w - motion.z) * spring;
      this.key[i] = down ? 1 : Math.max(0, motion.w) * (1 - Math.min(1, t * 1.85)) ** 2;
    }
    this.u.uKeys.value = this.key;
  }

  burst(lane, t, strength) { this.bursts.push([lane, t, strength, Math.random()]); if (this.bursts.length > BURSTS) this.bursts.shift(); }

  // Copy what the judge knows into the buffers the shaders read.
  update({ now, dt, judge, drop, gateAt, calm }) {
    const u = this.u; u.uNow.value = now; if (this.behind !== this.sky.visible) { this.behind = this.sky.visible; for (const m of this.deep) m.depthTest = this.behind; } this.targets.instanceCount = ROWS; u.uWave.value = this.wave; u.uFlat.value = calm ? .35 : 1; u.uDrop.value = drop.age; u.uGood.value = drop.good ? 1 : 0;
    this.updateSockets(judge, now, dt);
    u.uPop.value.fill(0); for (const [lane, t, power] of this.bursts) if (now >= t && power > .4) u.uPop.value[lane] = Math.max(u.uPop.value[lane], power * Math.exp(-(now - t) * 11));
    u.uFire.value = this.fire = this.fire.map((v, i) => { const on = judge.holding?.[i] ? 1 : 0; if (on && Math.abs(now - this.spat[i]) > .075) { this.spat[i] = now; this.burst(i, now, .36); } return v + (on - v) * Math.min(1, dt * (on ? 20 : 10)); });
    const d = judge.showing;
    if (d) { const held = judge.state.build?.held ? 1 : 0; u.uBuild.value.set(d.start, d.t, u.uBuild.value.z + (held - u.uBuild.value.z) * Math.min(1, dt * 16), Math.min(1, Math.max(0, (now - d.start) / (d.t - d.start)))); } else u.uBuild.value.set(-9, -9, 0, 0);
    u.uGate.value = gateAt === null ? -999 : (gateAt - now) * SPEED;
    this.bolts.update({ now, dt, judge, calm, speed: SPEED, from: Math.max(0, judge.next - 12), bursts: this.bursts }); u.uVolt.value = this.bolts.volt * (calm ? .3 : 1);
    const N = this.notes.data.iN.array, H = this.holds.data.iH.array, far = now + u.uReach.value / SPEED; let n = 0, h = 0;
    for (let i = Math.max(0, judge.next - 12); i < judge.notes.length; i++) {
      const q = judge.notes[i]; if (q.t > far) break;
      if (q.hold && q.state !== 1 && q.t + q.hold > now - .3 && h < HOLDS) { const on = q.state === 2; H.set([q.lane, on ? Math.max(now, q.t) : q.t, q.t + q.hold, on ? 1 : q.state === -1 ? -1 : 0], h++ * 4); }
      if (q.state === 0 || (q.state === -1 && q.t > now - .5)) { if (n < MAX) N.set([q.lane, q.t, q.state, this.glow && q.white ? 1 : 0], n++ * 4); }
    }
    this.notes.g.instanceCount = this.halos.instanceCount = n; this.notes.data.iN.needsUpdate = true; this.holds.g.instanceCount = h; this.holds.data.iH.needsUpdate = true;
    const R = this.rings.data.iB.array, S = this.sparks.data.iB.array; this.bursts.forEach((b, i) => { R.set(b, i * 4); for (let k = 0; k < SPARKS; k++) S.set(b, (i * SPARKS + k) * 4); });
    this.rings.g.instanceCount = this.pops.instanceCount = this.bursts.length; this.sparks.g.instanceCount = this.bursts.length * SPARKS; this.rings.data.iB.needsUpdate = this.sparks.data.iB.needsUpdate = true;
  }
}
