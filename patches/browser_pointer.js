/* Convert real canvas pointer coordinates to the game's logical viewport. */
(() => {
  "use strict";
  const W=960,H=540;
  let x=-1,y=-1,held=0,pressed=0,clickX=-1,clickY=-1,click=false;
  const canvas=()=>document.querySelector("canvas#canvas")||document.querySelector("canvas.emscripten")||document.querySelector("canvas");
  const bit=b=>b===0?1:b===1?2:b===2?4:0;
  function locate(e,c){
    const r=c.getBoundingClientRect();
    if(!r.width||!r.height)return false;
    x=Math.floor((e.clientX-r.left)*W/r.width);
    y=Math.floor((e.clientY-r.top)*H/r.height);
    return x>=0&&x<W&&y>=0&&y<H;
  }
  function move(e){const c=canvas();if(c)locate(e,c)}
  function down(e){
    const c=canvas();if(!c||!locate(e,c)||!(e.target===c||c.contains(e.target)))return;
    const mask=bit(e.button);if(!mask)return;
    held|=mask;pressed|=mask;
    if(mask===1){clickX=x;clickY=y;click=true}
    try{if(c.tabIndex<0)c.tabIndex=0;c.focus({preventScroll:true})}catch(_){}
    try{c.setPointerCapture(e.pointerId)}catch(_){}
    // Leave the normal SDL/browser event and audio/fullscreen gesture intact.
  }
  function up(e){move(e);held&=~bit(e.button)}
  function reset(){held=0;pressed=0;click=false;x=-1;y=-1}
  function read(){
    const snapshot=JSON.stringify([click?clickX:x,click?clickY:y,held,pressed]);
    pressed=0;click=false;
    return snapshot;
  }
  window.addEventListener("pointermove",move,true);
  window.addEventListener("pointerdown",down,true);
  window.addEventListener("pointerup",up,true);
  window.addEventListener("pointercancel",reset,true);
  window.addEventListener("blur",reset);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)reset()});
  document.addEventListener("contextmenu",e=>{if(e.target===canvas())e.preventDefault()},true);
  window.shangriPointer={available:()=>!!canvas(),read,reset};
})();
