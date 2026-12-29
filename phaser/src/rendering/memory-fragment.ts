import type Phaser from 'phaser';

// The same chipped, violet-blue shard is used in the world and wherever
// restoration fragments are counted. It is not the green healing pickup.
export const memoryFragmentPixels=[
  '.....12......',
  '....1371.....',
  '...137531....',
  '...1455631...',
  '..13545631...',
  '..13453631...',
  '.134435561...',
  '.134455361...',
  '.123556312...',
  '..1258312....',
  '...18312.....',
  '....312......',
  '....12.......',
] as const;
const colors=[0,0x151b34,0x2d315b,0x4d557f,0x7771bd,0x9ca9f0,0xb9c9ff,0xe6eaff,0xf6c288];

export function drawMemoryFragment(g:Phaser.GameObjects.Graphics,x:number,y:number,scale=1){
  const left=Math.round(x-6.5*scale),top=Math.round(y-6.5*scale);
  memoryFragmentPixels.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      const n=Number(row[i]);
      if(n)g.fillStyle(colors[n]).fillRect(left+i*scale,top+j*scale,scale,scale);
    }
  });
}

const ns='http://www.w3.org/2000/svg';
function fragmentIcon(){
  const icon=document.createElementNS(ns,'svg');
  icon.setAttribute('viewBox','0 0 13 13');
  icon.setAttribute('aria-hidden','true');
  Object.assign(icon.style,{display:'inline-block',width:'1.1em',height:'1.1em',verticalAlign:'-.22em',marginInline:'.25em',flexShrink:'0'});
  for(let n=1;n<colors.length;n++){
    let d='';
    memoryFragmentPixels.forEach((row,y)=>{for(let x=0;x<row.length;x++)if(+row[x]===n)d+='M'+x+' '+y+'h1v1h-1z'});
    const p=document.createElementNS(ns,'path');
    p.setAttribute('d',d);p.setAttribute('fill','#'+colors[n].toString(16).padStart(6,'0'));icon.append(p);
  }
  return icon;
}

/** Preserve spoken and copyable counts, with an icon next to each explicit cost or amount. */
export function fragmentLabel(element:HTMLElement,text:string){
  const amount=/(\+?\d+)(?=\s+fragments?\b)/.exec(text);
  if(!amount){element.textContent=text;return}
  const split=amount.index+amount[0].length;
  element.replaceChildren(text.slice(0,split),fragmentIcon(),text.slice(split));
}
