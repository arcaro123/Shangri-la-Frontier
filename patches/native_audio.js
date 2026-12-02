/* Native Web Audio: one music source and one effect source. */
(() => {
  "use strict";
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let unlocked = false;
  let unlocking = false;
  let preloaded = false;
  const buffers = new Map();
  const slots = [0,1].map(() => ({token:0,source:null,gain:null,volume:1,wanted:null}));
  function context(){
    if(!ctx && AudioContext)ctx=new AudioContext();
    return ctx;
  }
  function load(path){
    if(!buffers.has(path)){
      const p=fetch(new URL("native-audio/"+path,document.baseURI))
        .then(r=>{if(!r.ok)throw Error("Audio HTTP "+r.status);return r.arrayBuffer()})
        .then(b=>context().decodeAudioData(b));
      buffers.set(path,p);
      p.catch(()=>{if(buffers.get(path)===p)buffers.delete(path)});
    }
    return buffers.get(path);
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
    ++s.token;s.wanted=null;silence(s);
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
    s.volume=Math.max(0,Math.min(1,Number(v)));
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
  window.shangriAudio={available:()=>!!AudioContext,play,stop,gain};
})();
