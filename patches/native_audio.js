/* Native Web Audio: one music source and one effect source. */
(() => {
  "use strict";
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let unlocked = false;
  let unlocking = false;
  let preloaded = false;
  const buffers = new Map();
  const maxDecodedBytes=24*1024*1024;
  let decodedBytes=0;
  function trim(){
    for(const [path,entry] of buffers){
      if(decodedBytes<=maxDecodedBytes)break;
      if(!entry.bytes || slots.some(s=>s.wanted && s.wanted.path===path))continue;
      decodedBytes-=entry.bytes;buffers.delete(path);
    }
  }
  const slots = [0,1].map(() => ({token:0,source:null,gain:null,volume:1,wanted:null}));
  function context(){
    if(!ctx && AudioContext)ctx=new AudioContext();
    return ctx;
  }
  function load(path){
    const cached=buffers.get(path);
    if(cached){buffers.delete(path);buffers.set(path,cached);return cached.promise}
    const entry={bytes:0,promise:null};
    entry.promise=fetch(new URL("native-audio/"+path,document.baseURI))
      .then(r=>{if(!r.ok)throw Error("Audio HTTP "+r.status);return r.arrayBuffer()})
      .then(b=>context().decodeAudioData(b))
      .then(buffer=>{
        entry.bytes=buffer.length*buffer.numberOfChannels*4;
        if(buffers.get(path)===entry){decodedBytes+=entry.bytes;trim()}
        return buffer;
      });
    buffers.set(path,entry);
    entry.promise.catch(()=>{if(buffers.get(path)===entry){decodedBytes-=entry.bytes;buffers.delete(path)}});
    return entry.promise;
  }
  function silence(s){
    if(s.source){
      try{s.source.stop()}catch(_){}
      try{s.source.disconnect()}catch(_){}
      s.source=null;
    }
    if(s.gain){try{s.gain.disconnect()}catch(_){}s.gain=null}
  }
  function stop(slot){
    const s=slots[slot];if(!s)return;
    ++s.token;s.wanted=null;silence(s);trim();
  }
  async function launch(slot,wanted){
    const s=slots[slot];const token=s.token;
    if(!unlocked||!wanted||wanted.loading)return;
    wanted.loading=true;
    try{
      const audio=context();
      const buffer=await load(wanted.path);
      if(s.token!==token||s.wanted!==wanted)return;
      if(slot===1 && performance.now()-wanted.at>180){s.wanted=null;return}
      silence(s);
      const source=audio.createBufferSource(), gain=audio.createGain();
      source.buffer=buffer;source.loop=wanted.loop;
      gain.gain.value=s.volume;
      source.connect(gain);gain.connect(audio.destination);
      s.source=source;s.gain=gain;
      source.onended=()=>{
        if(s.source===source){silence(s);s.wanted=null}
      };
      source.start();
    }catch(error){
      if(s.token===token){s.wanted=null;silence(s)}
      console.warn("Shangri audio",wanted.path,error);
    }
  }
  function play(slot,path,loop,volume){
    const s=slots[slot];if(!s)return;
    if(slot===0&&s.wanted&&s.wanted.path===path&&s.wanted.loop===!!loop){
      gain(slot,volume);return;
    }
    stop(slot);s.volume=Math.max(0,Math.min(1,Number(volume)));
    s.wanted={path:String(path),loop:!!loop,at:performance.now(),loading:false};
    launch(slot,s.wanted);
  }
  function gain(slot,v){
    const s=slots[slot];if(!s)return;
    const next=Math.max(0,Math.min(1,Number(v)));
    if(Math.abs(s.volume-next)<.001)return;
    s.volume=next;
    if(s.gain)s.gain.gain.setTargetAtTime(s.volume,context().currentTime,.015);
  }
  async function unlock(){
    if(unlocking || (unlocked && ctx && ctx.state==="running"))return;
    unlocking=true;
    try{
      const audio=context();if(!audio)return;
      if(audio.state!=="running")await audio.resume();
      unlocked=audio.state==="running";
      if(!unlocked)return;
      for(let i=0;i<slots.length;i++){
        const s=slots[i];if(s.wanted&&!s.source)launch(i,s.wanted);
      }
      if(!preloaded){
        preloaded=true;
        for(const path of ["audio/roll.ogg","audio/step.ogg","audio/hit.ogg","audio/ui_confirm.ogg","audio/slash.ogg"])
          load(path).catch(()=>{});
      }
    }catch(_){}finally{unlocking=false}
  }
  for(const name of ["pointerdown","click","keydown","touchend"])window.addEventListener(name,unlock,true);
  window.addEventListener("pagehide",()=>{stop(0);stop(1)});
  window.addEventListener("pageshow",()=>{if(ctx)unlock()});
  window.shangriAudio={available:()=>!!AudioContext,play,stop,gain,
    cacheStats:()=>({entries:buffers.size,decodedBytes,budget:maxDecodedBytes})};
  // Measure actual display callbacks, not guessed device specifications.
  let measuredRefresh=60,lastRefresh=0,refreshSamples=[];
  function measureRefresh(now){
    const dt=now-lastRefresh;lastRefresh=now;
    if(document.visibilityState==="visible" && dt>=2.5 && dt<=40){
      refreshSamples.push(dt);
      if(refreshSamples.length>=60){
        const sorted=refreshSamples.slice().sort((a,b)=>a-b);
        const estimate=1000/sorted[15];
        const standards=[60,75,90,100,120,144,165,180,200,240,360];
        const nearest=standards.reduce((a,b)=>Math.abs(a-estimate)<Math.abs(b-estimate)?a:b);
        if(estimate>=55 && Math.abs(estimate-nearest)/nearest<.10)measuredRefresh=nearest;
        refreshSamples=[];
      }
    }
    requestAnimationFrame(measureRefresh);
  }
  document.addEventListener("visibilitychange",()=>{refreshSamples=[];lastRefresh=0;});
  requestAnimationFrame(measureRefresh);
  window.vortexRefresh={rate:()=>measuredRefresh};
  // Local runtime telemetry only, no network requests or player data.
  window.vortexTelemetry={latest:null,sequence:0,record(fps,cpu,p95,quality,mode,level,hub,x,gate,updateMs,drawMs,target,refresh,worstFrameMs,worstCpuMs,stall50,stall250){
    this.latest={fps:Number(fps),cpu:Number(cpu),p95:Number(p95),quality:Number(quality),
      mode:String(mode),level:Number(level),hub:Boolean(hub),x:Number(x),gate:Number(gate),
      updateMs:Number(updateMs),drawMs:Number(drawMs),target:Number(target),refresh:Number(refresh),
      worstFrameMs:Number(worstFrameMs),worstCpuMs:Number(worstCpuMs),
      stall50:Number(stall50),stall250:Number(stall250),sequence:++this.sequence};
  }};
})();
