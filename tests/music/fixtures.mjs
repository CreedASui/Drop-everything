// Deterministic synthetic measurement signals; no external audio or melody.
// All truth labels come from actual first sample indices, independent of the detector.
const TAU=2*Math.PI;
export function synth(name,sr=22050) {
  const duration=name==='ramp'?96:name==='step'?88:name==='mixed'?80:64;
  const x=new Float32Array(duration*sr);
  const beats=[],bars=[],events=[],breaks=[];
  let seed=123456;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
  if(['silence','steady','noise'].includes(name)) {
    if(name!=='silence')for(let i=0;i<x.length;i++)x[i]=name==='noise'?.13*rand():.2*Math.sin(TAU*463*i/sr);
    return {x,sr,name,bad:true};
  }
  function add(t,kind,amp,dur,hz=0) {
    const k=Math.round(t*sr),len=Math.round(dur*sr);
    if(k<0 || k+len>=x.length)return;
    const dtLen=name==='legato' && kind==='long'?.049:.002, isTone=kind==='long' || kind==='short' || kind==='soft' || kind==='dense';
    const carrier=(t,h)=>name==='legato' && kind==='long'?TAU*h*(t + .007*Math.sin(TAU*5.5*t)/(TAU*5.5)):TAU*h*t;
    for(let i=0;i<len;i++){
      const a=i/sr, shape=Math.min(1,(i+1)/(sr*dtLen),(len-i)/(sr*(isTone?.016:.004)));
      const y=kind==='kick' ? Math.exp(-27*a)*(.78*Math.sin(TAU*(61*a+2*(1-Math.exp(-55*a))))+.19*rand()*Math.exp(-100*a))
        :kind==='tick' ? Math.exp(-65*a)*(.7*Math.sin(TAU*1789*a)+.3*rand())
        :kind==='snare' ? Math.exp(-44*a)*(.7*rand()+.3*Math.sin(TAU*238*a))
        :(.74*Math.sin(carrier(a,hz))+.17*Math.sin(carrier(a,2*hz))+.09*Math.sin(carrier(a,3*hz)))*(kind==='long'?1-.20*a/dur:Math.exp(-a*10));
      x[k+i]+=amp*shape*y;
    }
    const exact=k/sr;
    // Simultaneous acoustic attacks count once for onset metrics.
    const existing=events.find(e=>Math.abs(e.t-exact)<.001);
    if(existing){
      if(kind==='long'){existing.hold=len/sr;existing.kind=kind}
    } else events.push({t:exact,kind,hold:kind==='long'?len/sr:0});
  }
  const offset=name==='offset'?2.13733:name==='step'?.6346:.17387;
  for(let j=0,t=offset;t<duration-.28;j++){
    const rate=name==='ramp'?95+70*Math.min(t/(duration-2),1):name==='step'?(j<80?110:158):
      name==='dense'?138:name==='offset'?127:name==='ticks'?160:name==='layered'?128:120;
    const q=60/rate;
    const silent=name==='mixed' && ((j>=32&&j<48)||(j>=96&&j<108));
    if(silent){
      if(j===32 || j===96)breaks.push([t,t+q*(j===32?16:12)]);
    }else{
      beats.push(Math.round(t*sr)/sr);if(!(j%4))bars.push(beats.at(-1));
      if(name==='repeat'||name==='underlay'||name==='neighbor'){
        // A gap shorter than one FFT window separates identical short notes.
        // The stress variants add a simultaneous tone in another or the same analysis band.
        if(name!=='repeat'&&j%4===0)add(t,'long',.155,1.62,name==='underlay'?109:461);
        for(let k=0;k<3;k++)add(t+k*q/3,'short',!k&&!(j%4)?.6:!k?.37:.21,.146,633);
      }else if(name==='ticks'){
        // Uniform short repeated attacks in the same spectral band must not count as sustained tones.
        for(let k=0;k<3;k++)add(t+k*q/3,'short',k===0?.47:.20,.091,454);
      }else if(name==='sustain'&&j%4===0&&t+1.6<duration){
        add(t,'long',.31,[1.24,.71,1.56,1.01][j/4%4],[397,587,743][j/4%3]);
      }else if(name==='sustain'&&j%4!==3){
        // Leave room after isolated sustained intervals.
        if(j%4===2)add(t+.31,'tick',.17,.04);
      }else{
        add(t,j%2?'snare':'kick',j%4?.47:.76,.125);
        if(name==='layered'&&j%4===0) add(t,'long',.27,[1.34,.84,1.59,.98][j/4%4],[329,551,719][j/4%3]);
        if(name==='legato' && j%4===1) add(t+.186,'long',.27,1.30,j%8===1?563:351);
        if(name==='mask') {
          add(t+q*.5,'soft',j%2?.033:.064,.145,j%2?618:937);
          if(j%8===0) add(t,'long',.23,1.37,460);
        } else if(name==='dense'){
          for(let k=1;k<4;k++)add(t+k*q/4+(k===2?0:.005*Math.sin(j*7+k)),'dense',k===2?.18:.115,.069,[350,747,1357][k-1]);
        }else if(name==='mixed'&&j%8===0) add(t,'long',.24,1.345,469);
        else if(name==='soft'||name==='mixed')add(t+q*.57,'soft',j%2?.033:.064,.098,j%2?618:937);
        else if(name==='layered'||name==='offset'||name==='ramp'||name==='step')add(t+q*.5,'tick',.124,.052);
      }
    }
    t+=q;
  }
  if(name==='soft'||name==='mixed')for(let i=0;i<x.length;i++)x[i]+=.001*rand();
  if(name==='mask'||name==='legato')for(let i=0;i<x.length;i++)x[i]+=(name==='legato'?.003:.009)*rand();
  events.sort((a,b)=>a.t-b.t);
  return {x,sr,name,events,beats,bars,breaks};
}
export const cases=['offset','dense','soft','sustain','layered','ticks','mixed','ramp','step','repeat','mask','legato','noise','steady','silence'];
export const stress=['underlay','neighbor'];

