/* Pointer input from the visible game area, including transparent HTML overlays. */
(() => {
  "use strict";
  const W=960,H=540;
  let x=-1,y=-1,held=0,pressed=0,clickX=-1,clickY=-1,seen=false;
  let snapshot=[-1,-1,0,0,0], lastDown=-Infinity;
  const canvas=()=>document.querySelector("canvas#canvas")||document.querySelector("canvas.emscripten")||document.querySelector("canvas");
  const bit=b=>b===0?1:b===1?2:b===2?4:0;
  function locate(e,c){
    const r=c.getBoundingClientRect();
    if(!r.width||!r.height)return false;
    x=Math.floor((e.clientX-r.left)*W/r.width);
    y=Math.floor((e.clientY-r.top)*H/r.height);
    return x>=0&&x<W&&y>=0&&y<H;
  }
  function move(e){const c=canvas();if(c){locate(e,c);seen=true}}
  function down(e){
    const c=canvas();
    if(!c||!locate(e,c))return;
    if(e.target&&e.target.closest&&e.target.closest("button,a,input,select,textarea"))return;
    const mask=bit(e.button);if(!mask)return;
    seen=true;
    if(held&mask)return;
    held|=mask;pressed|=mask;
    clickX=x;clickY=y;
    lastDown=performance.now();
    // Do not steal focus or capture the pointer: SDL still receives normal events.
  }
  function up(e){move(e);held&=~bit(e.button)}
  function click(e){
    // Compatibility fallback if an overlay consumes the down event.
    if(performance.now()-lastDown<300)return;
    down(e);held&=~bit(e.button);
  }
  function reset(){held=0;pressed=0;x=-1;y=-1;seen=false}
  function take(){
    snapshot=[pressed?clickX:x,pressed?clickY:y,held,pressed,seen?1:0];
    pressed=0;
    return snapshot[4];
  }
  function read(){take();return JSON.stringify(snapshot.slice(0,4))}
  for(const name of ["pointermove","mousemove"])window.addEventListener(name,move,true);
  for(const name of ["pointerdown","mousedown"])window.addEventListener(name,down,true);
  for(const name of ["pointerup","mouseup"])window.addEventListener(name,up,true);
  window.addEventListener("click",click,true);
  window.addEventListener("pointercancel",reset,true);
  window.addEventListener("blur",()=>{held=0;}); // Retain a click during fullscreen focus changes.
  document.addEventListener("visibilitychange",()=>{if(document.hidden)reset()});
  document.addEventListener("contextmenu",e=>{const c=canvas();if(c&&locate(e,c))e.preventDefault()},true);
  // Scalar getters avoid converting a JS array or JSON proxy in Python/WASM.
  window.shangriPointer={available:()=>!!canvas(),take,read,
    getX:()=>snapshot[0],getY:()=>snapshot[1],getHeld:()=>snapshot[2],getPressed:()=>snapshot[3],reset};
})();
