// Listens to a recording on the player's own computer: where its notes, beats and bars are, and where the gates belong. Made by Codex.
// Claude added the search for the tempo of the whole song, for recordings with a soft beat, and the choice of bars and gates.
// It uses nothing from outside, so it also runs on a thread of its own.
export function analyze(samples, sampleRate, progress = () => {}) {
  const seconds = samples?.length / sampleRate;
  if (!Number.isFinite(seconds) || !Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000 || seconds < 40 || seconds > 720)
    throw Error('Choose a recording between 40 seconds and 12 minutes.');
  const round = n => Math.round(n * 1000) / 1000;
  const clamp = n => Math.min(1, Math.max(0, n));
  const quantile = (v, q) => Float32Array.from(v).sort()[Math.floor(q * (v.length - 1))];
  const unreliable = () => {throw Error('No clear rhythm found. Try a recording with a stronger beat.')};
  const array = n => new Float32Array(n);
  // Two time scales. A short spectrum catches picks and drum attacks. A longer,
  // lower-rate spectrum follows individual partials between drum strokes.
  function down(signal, skip) {
    if (skip === 1) return signal;
    const out = array(Math.floor(signal.length / skip));
    for (let i = 0, j = 0; i < out.length; i++) {
      let sum = 0;
      for (let k = 0; k < skip; k++) sum += signal[j++];
      out[i] = sum / skip;
    }
    return out;
  }
  function spectra(signal, rate, size, hz, count, visit) {
    const halfN = size >> 1;
    const order = new Uint16Array(size), win = array(size), re = array(size), im = array(size);
    const sin = array(halfN), cos = array(halfN), mag = array(halfN);
    for (let i = 0; i < size; i++) {
      order[i] = (order[i>>1]>>1) | ((i&1)*halfN);
      win[i] = (2 - 2*Math.cos(2*Math.PI*i/size))/size;
      if (i < halfN) {sin[i] = -Math.sin(2*Math.PI*i/size); cos[i] = Math.cos(2*Math.PI*i/size)}
    }
    for (let f = 0; f < count; f++) {
      const origin = Math.round(f*rate/hz) - halfN;
      for (let j = 0; j < size; j++) {
        const index = origin + j;
        re[order[j]] = index >= 0 && index < signal.length ? signal[index]*win[j] : 0;
      }
      im.fill(0);
      for (let half = 1; half < size; half *= 2) {
        const step = halfN / half;
        for (let s = 0; s < size; s += 2*half) for(let i=s,k=0; i<s+half; i++,k+=step) {
          const j = i+half, x = cos[k]*re[j] - sin[k]*im[j], y = sin[k]*re[j]+cos[k]*im[j];
          re[j]=re[i]-x; im[j]=im[i]-y; re[i]+=x; im[i]+=y;
        }
      }
      for (let j=1;j<halfN;j++) mag[j]=Math.sqrt(re[j]*re[j]+im[j]*im[j]);
      visit(f,mag);
    }
  }
  const skip=Math.max(1,Math.round(sampleRate/22050)), sr=sampleRate/skip;
  const mono=down(samples,skip);
  const frames=Math.ceil(200*seconds), size=sr<14000?256:512;
  const groups = new Uint8Array(size/2);
  for (let k=1;k<groups.length;k++) {
    const hz=k*sr/size;
    groups[k]=hz<150?0:hz<350?1:hz<950?2:hz<2600?3:4;
  }
  const flux=Array.from({length:5},()=>array(frames)),power=flux.map(()=>array(frames));
  const loud=array(frames),mid=array(frames),impact=array(frames),history=[array(size/2),array(size/2)];
  const reportEvery=Math.ceil(frames/22);
  spectra(mono,sr,size,200,frames,(f,amp)=>{
    if(f%reportEvery===0)progress(.04+.40*f/frames,'Finding instrument attacks');
    const old=history[f%2];
    for (let k=1;k<amp.length-1;k++) {
      const b=groups[k], x=amp[k];
      const prev=Math.max(old[k],old[k-1]*.88,old[k+1]*.88);
      const rise=Math.max(0,x-prev);
      flux[b][f]+=rise*rise; power[b][f]+=x*x;
    }
    old.set(amp);
    mid[f]=power[1][f]+power[2][f]+power[3][f];
    loud[f]=power[0][f]+mid[f]+power[4][f];
    for(let b=0;b<5;b++) flux[b][f]=Math.sqrt(flux[b][f]);
  });
  const reference=Math.max(quantile(loud,.98),quantile(loud,.998)*.1);
  if(!(reference>1e-8))unreliable();
  // A stationary hiss can make a dense field of meaningless spectral peaks.
  // A more stable 80 ms energy contour rejects it before searching for tempo.
  const blocks=array(Math.floor(frames/16));
  for(let j=0;j<blocks.length;j++)for(let k=0;k<16;k++)blocks[j]+=loud[j*16+k];
  if(quantile(blocks,.1)>.83*quantile(blocks,.9))unreliable();
  function envelope(v) {
    const scale=Math.max(quantile(v,.96),quantile(v,.998)*.20,reference*.0001);
    const floor=Math.min(.65,Math.sqrt(quantile(v,.08)/scale)*.55);
    const out=[];let smooth=0;
    for(let f=0;f<frames;f+=8) {
      let peak=0;
      for(let j=f;j<Math.min(f+8,frames);j++)peak=Math.max(peak,v[j]);
      smooth=Math.max(clamp((Math.sqrt(peak/scale)-floor)/(1-floor)),smooth*.70);
      out.push(round(smooth));
    }
    return out;
  }
  const env={rate:25,bass:envelope(power[0]),mid:envelope(mid),high:envelope(power[4]),loud:envelope(loud)};
  const scale=flux.map(v=>Math.max(quantile(v,.97),quantile(v,.998)*.35,Math.sqrt(reference)*.012));
  for(let i=0;i<frames;i++) {
    let sum=0,top=0;
    for(let k=0;k<5;k++){
      const f=Math.min(5,flux[k][i]/scale[k]);
      sum+=f;top=Math.max(top,f);
    }
    impact[i]=.52*top+.32*sum;
  }
  const attack=array(frames),cum=new Float64Array(frames+1);
  for(let i=0;i<frames;i++) {
    attack[i]=.7*impact[i]+.15*((impact[i-1]||0)+(impact[i+1]||0));
    cum[i+1]=cum[i]+attack[i];
  }
  const peaks=[];
  for(let i=1;i<frames-2;i++) {
    if(attack[i]<attack[i-1]||attack[i]<=attack[i+1]||attack[i]<.07)continue;
    const lo=Math.max(0,i-76),hi=Math.min(frames,i+77);
    const base=(cum[hi]-cum[lo])/(hi-lo);
    let lowL=attack[i],lowR=attack[i],level=0;
    for(let j=1;j<=8;j++){
      lowL=Math.min(lowL,attack[i-j]||0); lowR=Math.min(lowR,attack[i+j]||0);
      level=Math.max(level,loud[i+j-1]||0);
    }
    const height=attack[i]-Math.max(lowL,lowR);
    const prominence=height/(.18+.86*base);
    if(level<reference*.00045||height<.073||prominence<.70||attack[i]<1.24*base)continue;
    const prior=peaks[peaks.length-1];
    if(prior&&i-prior.i<10){
      if(prior.height>=height)continue;
      peaks.pop();
    }
    peaks.push({i,height,prominence});
  }
  if(peaks.length<seconds*.5)unreliable();
  // Sub-frame timing. When there is a distinct sharp leading edge, locate it
  // on the original PCM rather than applying one constant delay to every note.
  const steps=Math.floor(seconds*1000),rms=array(steps);
  for(let i=0;i<steps;i++) {
    let sum=0;const a=Math.round(i*sr/1000),b=Math.min(mono.length,Math.round((i+1)*sr/1000));
    for(let j=a;j<b;j++)sum+=mono[j]*mono[j];
    rms[i]=Math.sqrt(sum/Math.max(1,b-a));
  }
  function refine(i){
    const a=attack[i-1],b=attack[i],c=attack[i+1];
    const time=(i+.5*(c-a)/Math.max(1e-7,2*b-a-c))*5;
    const k=Math.round(time);
    let floor=0,top=0;
    for(let j=k-24;j<k-11;j++)floor+=rms[j]||0;
    floor/=13;
    for(let j=k-7;j<k+7;j++)top=Math.max(top,rms[j]||0);
    if(top>floor*3.5){
      const threshold=Math.max(top*.145,floor*1.95);
      for(let j=Math.max(0,k-10);j<=k+3;j++)if(rms[j]>threshold&&rms[j+1]>threshold*.6)return j*.001;
    }
    return Math.max(0,time-4.5)*.001;
  }
  const pitchSkip=Math.max(1,Math.round(sr/5800)),pitchRate=sr/pitchSkip,bins=256;
  const slow=Math.ceil(100*seconds);
  const ridge=new Float32Array(4*slow),level=array(4*slow);
  spectra(down(mono,pitchSkip),pitchRate,bins*2,100,slow,(f,a)=>{
    if(f%reportEvery===0)progress(.46+.28*f/slow,'Following sustained notes');
    const base=f*4;
    for(let j=5;j<bins-1&&j*pitchRate/512<2450;j++) {
      if(a[j]<.0001||a[j]<=a[j-1]||a[j]<a[j+1]||a[j]<level[base+3])continue;
      const peak=j+.5*(a[j+1]-a[j-1])/Math.max(1e-9,2*a[j]-a[j+1]-a[j-1]);
      // Keep the bin for the harmonic change estimator, with sub-bin precision.
      let slot=base+3;
      while(slot>base&&a[j]>level[slot-1]){
        level[slot]=level[slot-1];ridge[slot]=ridge[slot-1];slot--;
      }
      level[slot]=a[j];ridge[slot]=peak;
    }
  });
  function strengthAt(f,key) {
    const tolerance=Math.max(.62,key*.030);
    for(let i=f*4;i<f*4+4;i++)if(Math.abs(ridge[i]-key)<tolerance)return level[i];
    return 0;
  }
  const peakRef=quantile(peaks.map(p=>p.height),.94),hits=[],kicks=[];
  for(let pIndex=0;pIndex<peaks.length;pIndex++){
    const p=peaks[pIndex],i=p.i,t=round(refine(i));
    const strength=clamp(Math.sqrt(p.height/peakRef)),confidence=clamp(p.prominence/2.35);
    const bass=clamp(flux[0][i]/scale[0]);
    const from=Math.min(slow-1,Math.round(t*100)+5);
    let pitch=null,hold=0,b=0,best=0;
    for(let k=0;k<5;k++)if(flux[k][i]/scale[k]>best){best=flux[k][i]/scale[k];b=k}
    // Require a new, persisting partial. A drum over a chord that was already
    // ringing cannot restart that chord. Follow it through brief masking only.
    for(let j=from*4;j<from*4+3;j++) {
      const key=ridge[j],a=level[j];
      if(!(key>0)||a<Math.sqrt(reference)*.026||a<level[from*4]*.19)continue;
      let was=0;
      for(let f=Math.max(0,from-13);f<=from-9;f++)was=Math.max(was,strengthAt(f,key));
      if(was>.57*a||strengthAt(from-1,key)<.35*a)continue;
      const bandPower=power[groups[Math.round(key*pitchRate/512*size/sr)]];
      let end=from,seen=0;
      for(let f=from+1;f<slow&&f-end<=5&&f<from+297;f++){
        // A long pitch window can bridge two quick strikes on the same fret.
        // A quiet interval in the short analysis still ends the first stroke.
        if(Math.min(bandPower[2*f-1],bandPower[2*f])<.06*a*a)break;
        const cur=strengthAt(f,key);
        if(cur>0&&cur<.20*a){
          const next=strengthAt(f+1,key);
          if(next>0&&next<.20*a)break;
        }
        if(cur>.23*a&&cur>level[4*f]*.11){end=f;seen++}
      }
      const hz=key*pitchRate/512;
      if(end-from<4||seen<.69*(end-from))continue;
      const midi=Math.round(69+12*Math.log2(hz/440));
      const duration=Math.max(0,end*.01-t-.012);
      if(pitch===null)pitch=midi;
      if(duration>=.35&&duration>hold){
        hold=round(duration);pitch=midi;b=hz<150?0:hz<375?1:hz<900?2:3;
      }
    }
    p.weight=strength**1.4*(.83+.46*bass)*(.68+.32*confidence);
    p.t=t;
    if(bass>.25&&power[0][i]>reference*.003&&(!kicks.length||t-kicks[kicks.length-1]>.11))kicks.push(t);
    hits.push({t,strength:round(strength),confidence:round(confidence),band:b,pitch,bass:round(bass),hold});
  }
  progress(.76,'Tracking tempo changes');

  // The tempo that the song as a whole repeats itself in. A soft beat that no short passage proves still shows here. A tempo is right when its
  // beat, its bar and its two bars all come back. Halves and doubles of it do too, so they speak for each other, and three notes in the time of
  // two can't win. In a waltz it is the third beat that comes back, not the second and the fourth.
  function wholeTempo() {
    const n = frames >> 1, curve = (v, ref) => { const c = new Float64Array(n + 1), out = array(n), at = i => Math.min(3, Math.max(v[2*i], v[2*i+1]) / ref); for (let i = 0; i < n; i++) c[i+1] = c[i] + at(i); for (let i = 0; i < n; i++) { const l = Math.max(0, i - 40), r = Math.min(n, i + 41); out[i] = Math.max(0, at(i) - (c[r] - c[l]) / (r - l)); } return out; };
    const all = curve(attack, 1), drum = curve(flux[0], scale[0]), A = Math.max(1e-6, quantile(all, .97)), D = Math.max(1e-6, quantile(drum, .97)), both = all.map((x, i) => Math.min(1.6, x / A) + .9 * Math.min(1.6, drum[i] / D)), mean = both.reduce((s, x) => s + x, 0) / n;
    const farthest = Math.min(n >> 1, 2100), again = array(farthest + 2); let own = 0; for (let i = 0; i < n; i++) own += (both[i] - mean) ** 2;
    for (let lag = 20; lag <= farthest; lag++) { let s = 0; for (let i = lag; i < n; i++) s += (both[i] - mean) * (both[i - lag] - mean); again[lag] = s / own * n / (n - lag); }
    const at = lag => { if (lag > farthest - 1) return 0; const i = Math.floor(lag), f = lag - i; return again[i] * (1 - f) + again[i + 1] * f; }, near = lag => Math.max(at(lag - .6), at(lag), at(lag + .6));
    const four = p => near(p) + .8 * near(2*p) + 1.3 * near(4*p) + 1.1 * near(8*p) + .25 * near(p/2) + .6 * near(16*p), three = p => near(p) + .8 * near(3*p) + 1.3 * near(6*p) + 1.1 * near(12*p) + .25 * near(p/2) + .6 * near(24*p);
    const search = f => { let found = [0, 120]; for (let k = 700; k <= 1900; k += 2) { const rate = k / 10, p = 6000 / rate, s = (f(p) + .5 * Math.max(f(p/2), f(2*p))) * Math.exp(-.5 * (Math.log2(rate / 118) / 1.3) ** 2); if (s > found[0]) found = [s, rate]; } return found; };
    const a = search(four), b = search(three), waltz = b[0] > 1.15 * a[0]; return { rate: (waltz ? b : a)[1], clear: (waltz ? b : a)[0], inBar: waltz ? 3 : 4 };
  }
  const whole = wholeTempo();
  let {period, bpm, beats, strengths, marks} = trackPulse(peaks, seconds);
  function trackPulse(onsets, duration) {
    // Estimate the local pulse every 1.5 s. Each overlapping window votes
    // for whole beat trains, so isolated fills cannot yank the tempo around.
    const hop = 1.5, radius = 4.8, windows = [];
    const hist = new Float64Array(96), mass = new Float64Array(onsets.length);
    let left = 0, right = 0;
    for (let c = hop / 2; c < duration; c += hop) {
      while (left < onsets.length && onsets[left].t < c - radius) left++;
      while (right < onsets.length && onsets[right].t < c + radius) right++;
      let total = 0, square = 0;
      for (let j = left; j < right; j++) {
        const d = (onsets[j].t - c) / radius;
        const w = mass[j] = onsets[j].weight * (1 - d*d);
        total += w; square += w*w;
      }
      if (total*total < 4*square || !total) continue;
      const candidates = [];
      for (let rate = 68; rate <= 210; rate += .5) {
        const step = 60 / rate, m = Math.round(100 * step);
        hist.fill(0, 0, m);
        for (let j = left; j < right; j++) {
          const a = (onsets[j].t - c) / step;
          const x = (a - Math.floor(a)) * m, k = Math.floor(x);
          hist[k] += mass[j] * (1 - x + k);
          hist[(k + 1) % m] += mass[j] * (x - k);
        }
        let peak = 0, phase = 0;
        for (let j = 0; j < m; j++) {
          let value = hist[j];
          for (let k = 1; k < 6; k++)
            value += (hist[(j + k) % m] + hist[(j + m - k) % m]) * (1 - k / 6);
          if (value > peak) { peak = value; phase = j; }
        }
        // Remove the average vote expected even from unrelated attacks.
        const excess = peak - 6*total/m;
        const z = excess / Math.sqrt(square * (4.06/m - 36/(m*m)));
        // Half-beat activity helps distinguish a fast march from its
        // half-time alias. Do not double a sparse ballad to fill space.
        function foldedAt(center) {
          let s = 0;
          for (let k = -6; k <= 6; k++) {
            const pos = Math.floor(center) + k;
            s += hist[(phase + pos) % m] * Math.max(0, 1 - Math.abs(pos - center)/6);
          }
          return s;
        }
        const half = foldedAt(m/2);
        const dense = Math.min(1, Math.max(0, (right-left)/9.6/2 - 1.9));
        const support = (half - 6*total/m) * Math.sqrt(step) / total;
        const slow = Math.max(0, Math.min(1, (96-rate)/10));
        const fast = Math.max(0, Math.min(1, (rate-178)/12));
        const factor = 1 - .27*dense*slow, main = excess*Math.sqrt(step)/total;
        const midWeight = .2 + Math.min(.54,Math.max(0,(rate-110)*.009));
        // Triplets can masquerade as even eighths at 1.5x tempo. Credit
        // both thirds only when both recur and the main accent stands out.
        let bonus = Math.min(.09,support) * midWeight;
        if (support < 0 && main > .08) {
          const third = Math.min(foldedAt(m/3), foldedAt(2*m/3));
          const triplet = (third - 6*total/m) * Math.sqrt(step) / total;
          if (triplet > .03 && peak > third * 1.25)
            bonus = Math.max(bonus, Math.min(.09,triplet)*.75);
        }
        const like = [.5, 1, 2].some(k => Math.abs(rate / (whole.rate * k) - 1) < .022) ? .055 : 0;
        const score = main * factor + dense * bonus - fast * .02 + like;
        candidates.push({step, c, t: c + phase*step/m, z,score});
        if (half > peak*.48 && main>0) candidates.push({step, c, t:c+(phase/m-.5)*step,
          z:z*support/main, score:support*factor+dense*Math.min(.09,main)*midWeight-fast*.02+like});
      }
      candidates.sort((a,b) => b.score - a.score);
      const short = [];
      for (const cand of candidates) {
        if (short.some(p => Math.abs(p.step - cand.step) < .019 * cand.step &&
            Math.abs((p.t-cand.t)/cand.step - Math.round((p.t-cand.t)/cand.step)) < .28)) continue;
        short.push(cand);
        if (short.length === 15) break;
      }
      windows.push(short);
    }
    // Find a globally consistent path. Cap the cost of a change so a new
    // section can start at any tempo or phase, especially after a rest.
    if (!windows.length) unreliable();
    let prev = [];
    for (const group of windows) {
      for (const cur of group) {
        let best = -Infinity;
        for (const p of prev) {
          const d = (cur.c + p.c) / 2, shift = (cur.t-d)/cur.step - (p.t-d)/p.step;
          const pace = Math.abs(Math.log(cur.step / p.step));
          const phase = Math.abs(shift - Math.round(shift));
          const cost = Math.min(.65, 1.65*pace + 1.1*phase) * hop/(cur.c-p.c);
          if (p.value - cost > best) { best = p.value - cost; cur.prev = p; }
        }
        cur.value = cur.score + (prev.length ? best : 0);
      }
      prev = group;
    }
    const path = [];
    for (let p = prev.reduce((a,b) => a.value > b.value ? a : b); p; p = p.prev) path.push(p);
    path.reverse();
    // A strongly syncopated passage may swap the beat and its offbeat.
    // Resolve these ties only for a stable tempo with corroborating attacks.
    const fastStep = path.map(p=>p.step).sort((a,b)=>a-b)[Math.floor(.28*path.length)];
    const steady = path.filter(p=>Math.abs(p.step/fastStep-1)<.012);
    if (steady.length + path.filter(p=>Math.abs(p.step/fastStep-2)<.02).length > .93*path.length) {
      const phaseError = w => w.t/fastStep - Math.round(w.t/fastStep);
      const ref = phaseError(steady[Math.floor(steady.length/2)]);
      const error = w => Math.abs(phaseError(w)-ref-Math.round(phaseError(w)-ref));
      const aligned = steady.filter(w=>error(w)<.12).length;
      const goal = aligned >= .5*steady.length ? 0 : .5;
      const lock = steady.filter(w=>Math.abs(error(w)-goal)<.12).length > .60*steady.length;
      for (let i=0;i<path.length;i++) {
        const w = path[i];
        if (!lock || (Math.abs(w.step/fastStep-2)>.02 && Math.abs(error(w)-goal)<.4)) continue;
        const alt = windows[i].find(p=>Math.abs(p.step/fastStep-1)<.012 &&
          Math.abs(error(p)-goal)<.12 && p.z>2.8 && p.score>.5*w.score);
        if (alt) path[i]=alt;
      }
    }
    const reliable = path.filter(p => p.z > 4.15);
    // A quieter pulse can still be credible if patches with no shared
    // attacks (10.5 seconds apart) independently predict the same beats.
    let stable = 0;
    for (let i = 7; i < path.length; i++) {
      const a = path[i-7], b = path[i], d = (a.c+b.c)/2;
      const delta = (a.t-d)/a.step - (b.t-d)/b.step;
      if (Math.abs(delta-Math.round(delta)) < .12 && Math.abs(a.step/b.step-1)<.025) stable++;
    }
    // Music with a soft beat seldom proves it in a few seconds. Then the song as a whole has to.
    if (reliable.length < Math.max(4, (stable > .55*windows.length ? .23 : .53)*windows.length) && whole.clear < .62) unreliable();
    const ordered = (reliable.length > 3 ? reliable : path).map(p => p.step).sort((a,b) => a-b);
    const period = ordered[Math.floor(ordered.length/2)], beats = [], strengths = [], marks = [];
    // Predict beat centers from the nearest two local grids. Interpolate
    // phase only when they agree, and anchor to an observed transient.
    let first = 0;
    for (let i = 0; i < path.length; i++) {
      const w = path[i], before = path[i-1], after = path[i+1];
      const start = before ? Math.max(w.c - hop, (before.c+w.c)/2) : Math.max(-.02,w.c-radius);
      const end = after ? Math.min(w.c + hop, (w.c+after.c)/2) : Math.min(duration,w.c+radius);
      for (let k = Math.ceil((start-w.t)/w.step); w.t+k*w.step < end; k++) {
        let target = w.t+k*w.step;
        const near = target < w.c ? before : after;
        if (near && Math.abs(near.step-w.step) < .07*w.step) {
          const shift = near.t + Math.round((target-near.t)/near.step)*near.step - target;
          if (Math.abs(shift) < .1) target += shift * (target-w.c)/(near.c-w.c);
        }
        while (first < onsets.length && onsets[first].t < target - .075) first++;
        let mark, priority = 0;
        for (let j = first; j < onsets.length && onsets[j].t <= target + .075; j++) {
          const q = onsets[j], strength = q.weight * (1 - Math.abs(q.t-target)*10);
          if (strength > priority) { mark = q; priority = strength; }
        }
        if (!mark && (!first || first === onsets.length ||
            (target-onsets[first-1].t > .85*w.step && onsets[first].t-target > .85*w.step &&
              onsets[first].t-onsets[first-1].t > 3*w.step))) continue;
        const t = round(Math.max(0, mark ? target + .55*(mark.t-target) : target));
        if (t >= duration) continue;
        const last = beats.length-1;
        if (last >= 0 && t - beats[last] < .72*w.step) {
          if (priority <= strengths[last] || t - beats[last] < .075) continue;
          beats.pop(); strengths.pop(); marks.pop();
        }
        beats.push(t); strengths.push(priority); marks.push(mark);
      }
    }
    return {period, bpm: round(60/period), beats, strengths, marks};
  }

  progress(.9,"Choosing stage changes");
  // What changes at a beat: the chord, the loudness, the color of the sound. Some beats before it against some beats after it.
  const pair = period < .375 ? 2 : 1, count = beats.length, at200 = t => Math.min(frames - 1, Math.max(0, Math.round(t * 200)));
  const chroma = Array.from({length: count}, () => array(12)), tone = Array.from({length: count}, () => array(5));
  for (let j = 0; j < count; j++) {
    const a = beats[j], b = j + 1 < count ? beats[j + 1] : Math.min(seconds, a + period);
    for (let k = Math.round(a * 100) + 2; k < Math.min(slow, Math.round(b * 100) - 1); k++) for (let i = k * 4; i < k * 4 + 4; i++)
      if (ridge[i] > 3) chroma[j][((Math.round(12 * Math.log2(ridge[i] * pitchRate / 512 / 55)) % 12) + 12) % 12] += Math.sqrt(level[i]);
    for (let c = 0; c < 5; c++) { let sum = 0; for (let f = at200(a); f < at200(b); f++) sum += power[c][f]; tone[j][c] = Math.log10(sum / Math.max(1, at200(b) - at200(a)) / reference + 1e-5); }
  }
  const sides = (list, j, wide) => { const a = array(list[0].length), b = array(list[0].length); for (let i = 1; i <= wide; i++) for (let c = 0; c < a.length; c++) { a[c] += list[Math.max(0, j - i)][c] / wide; b[c] += list[Math.min(count - 1, j + i - 1)][c] / wide; } return [a, b]; };
  const apart = (j, wide) => { const [a, b] = sides(chroma, j, wide); let dot = 0, x = 0, y = 0; for (let c = 0; c < 12; c++) { dot += a[c] * b[c]; x += a[c] ** 2; y += b[c] ** 2; } return x && y ? 1 - dot / Math.sqrt(x * y) : 0; };
  const change = beats.map((_, j) => { if (j < 4 || j > count - 4) return 0; const [a, b] = sides(tone, j, 8 * pair); let up = 0, off = 0; for (let c = 0; c < 5; c++) { up += (b[c] - a[c]) / 5; off += Math.abs(b[c] - a[c]) / 5; } return 1.4 * off + 1.2 * Math.max(0, up) + .8 * apart(j, 8 * pair); });
  // How hard the music hits at a beat: a step in loudness in every part of the sound, over two beats and over a third of a second.
  const loudness = power.map(v => { const c = new Float64Array(frames + 1), usual = Math.max(1e-12, quantile(v, .95)); for (let i = 0; i < frames; i++) c[i + 1] = c[i] + Math.log10(v[i] / usual + 1e-3); return c; });
  const step = (i, wide) => { let s = 0; for (const c of loudness) { const a = Math.max(0, i - wide), b = Math.min(frames, i + wide); if (i - a > 8 && b - i > 8) s += Math.max(-.2, Math.min(1.2, (c[b] - c[i]) / (b - i) - (c[i] - c[a]) / (i - a))); } return s; };
  const wide = Math.round(400 * period * pair), force = beats.map(t => { let top = -9; const p = at200(t); for (let j = -8; j <= 8; j++) if (p + j > 60 && p + j < frames - 60) top = Math.max(top, step(p + j, wide) + .6 * step(p + j, 60)); return Math.max(0, top); });
  const peakNear = (v, t, from, to) => { let m = 0; for (let f = at200(t) + from; f <= at200(t) + to; f++) m = Math.max(m, v[f] || 0); return m; }, kick = beats.map(t => peakNear(flux[0], t, -2, 5) / scale[0]), crash = beats.map(t => peakNear(flux[4], t, -2, 5) / scale[4]);
  // Bars: the first beat is where chords change, where the low drum is strongest and where new parts of the song begin. A band may leave out
  // a beat or add one, so the count can start again, but only when many bars in a row say so. Very fast beats count in pairs.
  const even = v => { const s = Math.max(1e-6, quantile(v, .9)); return v.map(x => Math.min(1.5, x / s)); }, long = whole.inBar * pair;
  const [C, K, H, G] = [beats.map((_, j) => apart(j, 2 * pair)), kick, crash, change].map(even), vote = C.map((c, j) => 1.5 * c + .45 * K[j] + .4 * H[j] * K[j] + .5 * G[j] + .22 * Math.min(4, force[j])), usual = vote.reduce((a, b) => a + b, 0) / count;
  let sums = Array(long).fill(0); const came = [], slip = 7.5;
  for (let j = 0; j < count; j++) { const top = Math.max(...sums), from = sums.indexOf(top), next = [], row = []; for (let q = 0; q < long; q++) { const before = (q + long - 1) % long, stays = sums[before] >= top - slip; row.push(stays ? before : from); next.push((stays ? sums[before] : top - slip) + (q ? 0 : vote[j] - usual)); } came.push(row); sums = next; }
  const downs = []; for (let j = count - 1, q = sums.indexOf(Math.max(...sums)); j >= 0; j--) { if (!q) downs.unshift(j); q = came[j][q]; }
  const place = new Map(downs.map((j, i) => [j, i]));

  // Gates open where the music hits hardest, mostly on the first beat of a new part, and not too close to each other. New parts mostly start
  // every four or eight bars, so those places count more.
  const eight = [0, 0, 0, 0, 0, 0, 0, 0]; downs.forEach((j, i) => { eight[i % 8] += G[j] ** 2 + .1 * force[j]; }); const top8 = Math.max(...eight, 1e-6), choices = [];
  for (let j = 4 * pair + 1; j < count - 8 * pair; j++) {
    const t = beats[j], i = place.get(j); if (t < 11 || t > seconds - 11) continue;
    // Somebody has to count to three before a gate, so the beats there have to be even.
    let steady = true; for (let k = j - 4 * pair + 1; k <= j; k++) { const g = beats[k] - beats[k - 1]; if (g < .7 * period || g > 1.45 * period) steady = false; } if (!steady) continue;
    choices.push({t, j, weight: .9 * G[j] + .55 * Math.min(6, force[j]) + (i === undefined ? 0 : 1.1 + .5 * (eight[i % 8] + eight[(i + 4) % 8] * .7) / top8)});
  }
  const want = Math.min(11, Math.max(2, Math.round(seconds / 23))), ideal = seconds / (want + 1), least = Math.max(12, ideal * .5); let found = [], before = [];
  for (let n = 1; n <= want; n++) { const next = []; let from = n === 1 ? {score: 0, list: []} : null, k = 0; for (let j = 0; j < choices.length; j++) { const c = choices[j]; for (; n > 1 && k < j && c.t - choices[k].t >= least; k++) if (before[k] && (!from || before[k].score > from.score)) from = before[k]; if (from) next[j] = {score: from.score + c.weight - 1.3 * ((c.t - n * ideal) / ideal) ** 2, list: [...from.list, c]}; } const won = next.reduce((a, b) => b && (!a || b.score > a.score) ? b : a, null); if (!won) break; found = won.list; before = next; }
  if (found.length < 2) unreliable();
  // A band sometimes hits a beat before or after the bar. The gate goes with the hit, and right onto its attack.
  found = found.map((c, i) => { let j = c.j; for (const d of [-2, -1, 1, 2].map(x => x * pair)) if (force[c.j + d] > force[j] + 1.3 && c.j + d > 4 * pair && !found.some((o, m) => m !== i && Math.abs(beats[c.j + d] - o.t) < 10)) j = c.j + d; return j; });
  for (const j of found) if (marks[j] && Math.abs(marks[j].t - beats[j]) < .06) beats[j] = marks[j].t;
  // The hold starts four beats before the gate. Very fast songs are tapped on every second beat, so that a gate always falls on one.
  const drops = found.map(j => { const four = (beats[j] - beats[j - 4 * pair]); return {start: round(beats[j] - Math.max(1.5, Math.min(3, four))), t: beats[j]}; });
  const bars = downs.map(j => beats[j]); for (const j of found) if (!place.has(j)) bars.push(beats[j]); bars.sort((a, b) => a - b); for (let i = bars.length - 2; i >= 0; i--) if (bars[i + 1] - bars[i] < .8 * period * pair) bars.splice(drops.some(d => d.t === bars[i]) ? i + 1 : i, 1);
  if (pair === 2) {
    const keep = new Set([...downs.flatMap(j => [0, 2, 4, 6].slice(0, long / 2).map(k => j + k)), ...found]), tapped = []; beats.forEach((t, j) => { if (keep.has(j) && (!tapped.length || t - tapped[tapped.length - 1] > 1.4 * period || found.includes(j))) { if (tapped.length && t - tapped[tapped.length - 1] <= 1.4 * period) tapped.pop(); tapped.push(t); } });
    beats = tapped; bpm = round(bpm / 2);
  }
  progress(.98,'Mapping guitar notes');
  return {seconds: round(seconds), bpm, beats, bars, kicks, drops, env, hits};
}
