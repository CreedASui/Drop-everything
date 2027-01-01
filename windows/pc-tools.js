// Installed in the packaged Windows game before the controls are initialized.
function pcTools(notices) {
  'use strict';
  const app=window.chrome?.webview;
  if (!app) return;
  let devices=null, input=null, panel=null, view='', count=0, down=0, restore=null;
  let stats=null, seen=0, lowest=null, lifted=false;
  const colors=['#72ec98','#ff7771','#ffdb5c','#67baff','#ff9f4b'];
  const names=['Green','Red','Yellow','Blue','Orange'];
  const pct=v=>Math.round(Math.max(0,Math.min(1,Number(v)||0))*100)+'%';
  function paint() {
    if (!panel || view!=='F2') return;
    const $=id=>panel.getElementById(id);
    const list=devices?.list||[];
    const receiver=list.find(d=>d.vid==='0E6F'&&['0248','0249','024A'].includes(d.pid)&&d.how==='usb');
    const known=list.some(d=>d.vid==='0E6F'&&['0248','0249','024A'].includes(d.pid));
    const live=!!input?.connected;
    const raw=[stats?.main,stats?.system].filter(Boolean);
    const idle=known && !live && raw.some(p=>p.decoded>100 && p.payloadChanges===0) &&
      !raw.some(p=>p.payloadChanges>0);
    $('state').textContent=live?'Guitar connected':idle?'Waiting for a button':known?'Receiver detected':'Waiting for a guitar';
    $('state').style.color=live?colors[0]:colors[2];
    const buttonsOnly=live && input.canTilt===false;
    if(!live || buttonsOnly) { lowest=null; lifted=false; }
    else if(Number.isFinite(input.tilt) && input.tilt>=0 && input.tilt<=1) {
      lowest=Math.min(lowest??input.tilt,input.tilt);
      if(input.tilt-lowest>=.12-1e-8) lifted=true;
    }
    $('tip').textContent=buttonsOnly?'Frets and strum are available. Release the frets at gates. This input has no tilt or whammy.':
      live?(lifted?'✓ Neck lift detected. Hold at least three frets through the countdown and lift as it ends.':
        'Try a gentle lift. A rise of 12 points counts at a gate, for example from 7% to 19%.') :
      receiver && /problem|error|Device Manager code/i.test(receiver.name)?'Windows reports a device problem. Check the receiver in Device Manager.':
      stats?.focused===false?'Return to the game window to read the guitar.':
      devices?.gameInputReady===false?'Windows GameInput did not start. Close and reopen the game.':
      idle?'Only an idle reading so far. Hold green and strum while the game checks other input sources.':
      known && raw.some(p=>p.payloadChanges>0)?'The data changed. Hold green and strum to check the button mapping.':
      known && stats?.main?.samples?'Hold green, then strum once. A check mark stays on each fret you test.':
      known?'The receiver is present. Power on the guitar, press a fret and strum once.':
      'Plug the USB receiver into this PC, power on the guitar and press a fret.';
    $('list').textContent=list.length?list.map(d=>d.name+'    '+d.vid+':'+d.pid+'    '+d.how.toUpperCase()+
      (d.raw===false?' · raw not advertised':d.raw?' · raw supported':'')).join('\n'):
      devices?'No controller or supported receiver found.':'Checking controllers…';
    const describe=(name,p)=>{
      const details=p.samples?'ID '+p.id+' · '+p.copied+' bytes · '+(p.distinct==null?p.decoded+' decoded':
        p.distinct+(p.distinct===1?' reading':' readings')+' · '+p.payloadChanges+(p.payloadChanges===1?' data change':' data changes')):
        p.reads?'no raw data':'no samples · '+p.hr;
      return name+'   '+details+' · '+p.changes+(p.distinct==null?' changes':p.changes===1?' control change':' control changes')+
        (p.offsets && !live?' · bytes '+p.offsets:'');
    };
    const xbox=list.some(d=>d.vid==='0E6F' && d.pid==='0248');
    const diag=[];
    if(xbox && stats?.main) {
      diag.push(describe('Main',stats.main));
      if(stats.system) diag.push(describe('Windows',stats.system));
      if(stats.direct) diag.push('Direct  '+stats.direct+'   /   Buttons  '+stats.buttons+'   /   '+stats.runtime+'  ·  '+(stats.focused?'focused':'inactive'));
      else if(!live) diag.push((stats.focused?'Focused':'Inactive')+' · input '+stats.main.mask+
        ' · '+stats.main.described+' listed · '+stats.main.descriptorId+'/'+stats.main.descriptorSize+
        ' · read '+stats.main.reads+' · '+stats.main.hr);
    }
    if(typeof stats?.hostFocus==='boolean'){
      const where=!stats.focused?'inactive':stats.hostFocus?'host':'renderer';
      diag.push('Keyboard: '+where);
    }
    $('diag').textContent=diag.join('\n');
    $('info').textContent=(buttonsOnly?'Windows buttons':live?(stats?.source && stats.source!=='Waiting'?stats.source:'Guitar input'):!devices?'Checking…':
      devices.gameInputReady?'GameInput ready':'GameInput unavailable')+'     /     '+count+(count===1?' strum':' strums');
    for(let i=0;i<5;i++){
      const key=$('key'+i), held=live&&!!(input.frets&(1<<i));
      key.textContent=names[i]+(seen&(1<<i)?' ✓':'');
      key.style.background=held?colors[i]:'transparent';
      key.style.color=held?'#0a0a11':colors[i];
    }
    $('direction').textContent=!live||!input.strum?'Strum centered':input.strum<0?'↑ Strum up':'↓ Strum down';
    for(const key of ['tilt','whammy']){
      const value=pct(live?input[key]:0);
      $(key).style.width=value;
      if(key==='tilt') $(key).style.background=lifted?colors[0]:'';
      $(key+'Text').textContent=buttonsOnly?'N/A':value;
    }
  }
  function close() {
    if(view==='F2') {
      app.postMessage({type:'guitar-panel',open:false});
      app.postMessage({type:'guitar-check-off'});
    }
    panel?.host.remove();
    panel=null; view=''; lowest=null; lifted=false;
    if (restore) restore();
    restore=null;
    app.postMessage({type:'guitar-ready'});
  }
  function open(code) {
    if(panel) close();
    view=code;
    if(code==='F2') { seen=input?.connected?input.frets:0; count=0; }
    const holder=document.createElement('div');
    holder.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:auto;pointer-events:auto;cursor:default';
    panel=holder.attachShadow({mode:'open'});
    panel.innerHTML='<style>'+
      '*{box-sizing:border-box}section{background:#04050bed;min-height:100%;display:grid;place-items:center;font:500 clamp(14px,1.7vw,20px) system-ui;color:#f0f3ff;padding:4vh 5vw}'+
      'main{width:min(100%,780px)}header,footer{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}header{padding-bottom:15px;border-bottom:1px solid #47495a}'+
      'strong{letter-spacing:.12em;font-size:.8em}#state{font-size:clamp(1.6em,4vw,2.3em);margin:22px 0 4px;font-weight:850;letter-spacing:-.04em}p{margin:0 0 22px;color:#cbd0dd}'+
      '#keys{display:flex;gap:8px}#keys b{flex:1;text-align:center;padding:16px 0;border:2px solid;border-radius:7px;font-size:.88em}'+
      'label{display:grid;grid-template-columns:6em 1fr 3em;align-items:center;gap:14px;margin:16px 0}i{display:block;height:10px;border-radius:5px;background:#303549}i i{background:#8cc8ff;width:0}'+
      'output{text-align:right}pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font-size:.79em;color:#cbd0dd}#list{max-height:23vh;overflow:auto;border-top:1px solid #47495a;padding-top:14px}'+
      'footer{padding:16px 0 6px}button{font:inherit;color:#f6f7ff;border:1px solid #666e84;border-radius:6px;background:transparent;padding:7px 14px;cursor:pointer}button:hover{background:#323748}'+
      '#diag{margin:0;color:#9ed9ff;font-variant-numeric:tabular-nums}#list{margin-bottom:.6em;max-height:18vh}'+
      '@media(max-height:640px){section{font-size:15px;padding:2vh 4vw}#state{margin-top:10px}p,label{margin:6px 0 10px}#keys b{padding:8px 0}}'+
      '</style><section><main><header><strong>DROP EVERYTHING &nbsp; / &nbsp; WINDOWS 1.0.7</strong><button>Close · Esc</button></header>'+
      (code==='F1'?'<h2>Software licenses</h2><pre id="credits" tabindex="0" style="max-height:68vh;overflow:auto"></pre>':
      '<h1 id="state"></h1><p id="tip"></p><div id="keys">'+names.map((n,i)=>'<b id="key'+i+'" style="border-color:'+colors[i]+'">'+n+'</b>').join('')+
      '</div><footer><b id="direction"></b><span id="info"></span></footer>'+
      '<label>Neck tilt<i><i id="tilt"></i></i><output id="tiltText"></output></label>'+
      '<label>Whammy<i><i id="whammy"></i></i><output id="whammyText"></output></label><pre id="list"></pre><pre id="diag"></pre>')+
      '</main></section>';
    document.body.appendChild(holder);
    panel.querySelector('button').onclick=close;
    if(code==='F1'){
      const credits=panel.getElementById('credits');
      credits.textContent=notices; credits.focus();
    }
    // Let controls process real changes while the menu ignores test inputs.
    const hooks=window.game?.controls?.on;
    if(hooks && typeof hooks.menu==='function'){
      const previous=hooks.menu, block=()=>{};
      hooks.menu=block;
      restore=()=>{if(hooks.menu===block) hooks.menu=previous;};
    }
    paint();
    if (code==='F2') {
      app.postMessage({type:'guitar-panel',open:true});
      app.postMessage({type:'guitar-check-on'});
    }
    app.postMessage({type:'guitar-ready'});
  }
  app.addEventListener('message',e=>{
    if(e.data?.type==='guitar-diagnostics') stats=e.data;
    else if(e.data?.type==='devices') devices=e.data;
    else if(e.data?.type==='guitar') {
      input=e.data;
      if(input.connected && view==='F2') seen|=input.frets;
      const stroke=input.connected?input.strum:0;
      if(stroke&&stroke!==down) count++;
      down=stroke;
    } else return;
    paint();
  });
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.code==='F11') return;
    const hot=e.code==='F1'||e.code==='F2';
    if(!panel && (!hot || !['menu','done','paused'].includes(window.game?.mode) ||
        window.game?.controls?.capture)) return;
    e.stopImmediatePropagation();
    if(hot || e.code==='Escape') {
      e.preventDefault();
      if(!e.repeat) { if(e.code==='Escape'||e.code===view) close(); else open(e.code); }
    }
  },true);
  window.dropPcReady=true;
}
