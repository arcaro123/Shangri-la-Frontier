/** Original inlaid scenery. Coordinates live inside the room's 400×200
 * art frame, never in the tile grid. These are drawn on a tile crossing,
 * not animated or recomputed for each frame. Deliberately keep the face
 * contrast lower than the walkable tiles and the actor's tells. */
export type VistaInk={
  box:(c:number,x:number,y:number,w:number,h:number,alpha?:number)=>unknown;
  shape:(c:number,a:number[],alpha?:number)=>unknown;
};
const hash=(n:number,i:number)=>(Math.imul(n^(i+83),0x45d9f3b)^Math.imul(i+29,0x27d4eb2d))>>>0;
const cap=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));

export function paintOrganicVista(a:VistaInk,kind:number,seed:number){
  const box=(c:number,x:number,y:number,w:number,h:number,alpha?:number)=>{
    const l=cap(x,0,400),t=cap(y,0,200),r=cap(x+w,0,400),b=cap(y+h,0,200);
    if(r>l&&b>t)a.box(c,l,t,r-l,b-t,alpha);
  };
  const shape=(c:number,xy:number[],alpha?:number)=>a.shape(c,xy.map((n,i)=>cap(n,0,i%2?200:400)),alpha);
  if(kind===0){
    // A flooded karst chamber: staggered shelves and water marks, with
    // worn limestone shoulders on opposite sides of a deep blue opening.
    shape(0x263e50,[8,145,22,101,49,89,63,60,101,72,131,105,163,108,184,121,
      229,110,250,79,296,63,326,82,354,87,380,112,393,147,393,192,8,192]);
    const karst=[18,146,34,107,54,102,70,76,96,81,104,101,87,107,100,131,74,130,62,151];
    shape(0x2d4758,karst,.76);
    engrave({box,shape},karst,seed,19,[0x263646,0x849292]);
    shape(0x4f616b,[16,110,32,72,59,46,93,35,111,46,81,53,70,69,55,72,53,92,42,90,30,118],.60);
    const rock=[253,124,271,111,283,88,301,79,327,90,350,94,374,130,349,125,334,109,312,115,300,103,288,118];
    shape(0x405e68,rock,.64);
    engrave({box,shape},rock,seed^0x4ab,16,[0x273c4d,0x7d9696]);
    shape(0x233d49,[8,181,31,158,68,155,93,139,112,151,143,150,155,166,205,172,244,148,
      265,159,316,150,338,137,360,149,393,174,393,194,8,194]);
    shape(0x406d75,[99,168,132,161,166,165,190,163,219,168,246,165,273,169,252,174,
      270,180,224,184,204,182,154,184,150,179,114,178],.65);
    for(let i=0;i<17;i++){
      const n=hash(seed,i),y=153+i*2,x=16+n%289,w=9+(n>>>9)%36;
      box(i%4===0?0x729695:0x496a72,x,y,w,i%6===0?2:1,i%4===0?.39:.53);
    }
    for(let i=0;i<14;i++){
      const n=hash(seed,i+40),l=i<7,x=l?20+n%67:302+n%58,y=85+(n>>>12)%51;
      box(0x889093,x,y,4+n%10,1,.29);
      box(0x202c3b,x+4,y+2,7+n%7,2,.56);
    }
    return;
  }
  if(kind===2){
    // Black alder trunks, ribbons of peeled bark, reeds at the water
    // line, and faint reflections. All the exposed roots taper into mud.
    shape(0x46594d,[10,157,48,130,105,144,133,126,180,148,220,129,247,139,281,123,338,131,390,148,390,194,10,194],.82);
    shape(0x3f584d,[12,166,62,157,119,164,159,159,208,169,242,160,287,156,334,164,391,155,391,194,12,194],.80);
    for(let i=0;i<5;i++){
      const n=hash(seed,i),x=37+i*79+n%14,t=24+(n>>>14)%13,d=i%2?1:-1,z=x+d*(9+n%10);
      const alder=[x-12,t,x+12,t,x+16,t+33,x+d*5+12,91,z+9,131,z+20,152,z+36,161,
        z+26,164,z+8,155,z-4,164,z-25,169,z-34,167,z-13,151,z-8,127,x+d*4-10,81,x-9,48];
      shape(0x263f36,alder,.97);
      shape(0x66765a,[x-7,t,x-2,t,x+4,t+33,x+d*5+2,84,z+2,126,z-1,145,z-16,157,
        z-9,135,z-6,106,x+d*4-8,83,x-6,53],.67);
      shape(0x324d41,[x,t+54,x+d*14,t+33,x+d*31,t+25,x+d*39,t+27,x+d*28,t+32,x+d*16,t+45,x+d*6,t+69],.83);
      engrave({box,shape},alder,n,8,[0x1e332e,0x7d8562]);
      for(let j=0;j<5;j++){
        const s=hash(n,j),yy=42+j*20+s%8,xx=x+(z-x)*yy/178;
        shape(0x85916b,[xx-4,yy,xx+3,yy+1,xx+1,yy+6,xx-3,yy+10],.27);
      }
    }
    shape(0x4e6755,[8,175,41,169,98,173,149,165,169,171,213,175,245,170,290,173,322,167,392,175,392,194,8,194],.66);
    for(let i=0;i<21;i++){
      const n=hash(seed,i+7),x=11+n%351,y=173+(n>>>12)%18;
      box(i%5?0x293f3a:0x9a9b70,x,y,9+n%25,1+(i%7===0?1:0),i%5?.72:.42);
      if(i%3===0){
        const w=2+n%3,h=7+(n>>>17)%16;
        shape(0x687a5d,[x,y,x+2,y-h+5,x-3,y-h,x+w,y-h+2,x+w,y],.65);
      }
    }
    return;
  }
  if(kind===3){
    // Pressure planes under glacier ice. Bands only pick out existing
    // faces; do not turn every crystal into a white danger-coloured cue.
    shape(0x306078,[7,145,42,100,89,89,122,53,148,61,181,102,220,91,254,45,282,62,313,107,352,99,391,145,391,193,9,193]);
    shape(0x497e95,[13,107,43,69,91,40,118,36,83,60,74,89,48,103,31,142,14,147],.70);
    const ice=[230,100,254,46,280,61,292,83,273,77,264,103,245,127,226,137];
    shape(0x436b83,ice,.80);
    engrave({box,shape},ice,seed^0x7cf,32,[0x2e596e,0x83a6ae]);
    shape(0x224658,[9,184,46,151,85,155,111,135,138,150,156,173,200,156,236,167,272,153,295,153,333,138,352,156,390,179,390,193,9,193]);
    for(let i=0;i<7;i++){
      const n=hash(seed,i),x=29+i*56+(n%13-6),y=30+(n>>>7)%13,tip=56+(n>>>15)%41,w=7+(n>>>11)%13;
      const len=y+tip,lean=(n>>>13)%12-6;
      shape(0x568ca3,[x-w,y+2,x+w,y,x+w-5,y+22,x+lean,len,x+lean-7,len-16,x-w+4,y+35],.83);
      shape(0x9dc3cc,[x-w+2,y+5,x-1,y+5,x+lean-2,len-7,x+lean-6,len-18,x-w+6,y+34],.61);
      shape(0x325c76,[x+2,y+11,x+w-3,y+8,x+w-7,y+39,x+lean,len,x+lean+1,len-24],.76);
      box(0x9abac1,x-w+3,y+7,w+3,1,.64);
    }
    for(let i=0;i<29;i++){
      const n=hash(seed,i+77),x=12+n%357,y=137+(n>>>10)%47;
      box(i%6===0?0x8db6bc:0x4f778d,x,y,4+n%14,i%6===0?1:2,.34);
    }
    return;
  }
  if(kind===4){
    // Amethyst grows from jointed rock, not from nine identical icons.
    // Wide dull back plates give the three mineral crowns scale.
    shape(0x3c3b62,[6,143,35,112,54,87,79,74,101,84,135,113,168,104,195,77,219,60,259,78,277,113,301,103,340,81,375,117,393,135,393,193,8,193],.90);
    shape(0x292f4d,[7,182,47,157,72,162,94,153,122,163,170,172,200,159,227,153,261,175,294,165,321,149,359,166,392,179,392,193,8,193]);
    for(let j=0;j<3;j++){
      const n=hash(seed,j+16),cx=64+j*133+(n%15-7),y=171+(n>>>10)%12;
      for(let i=0;i<5;i++){
        const s=hash(n,i),x=cx+(i-2)*14,w=6+s%9,peak=y-(i===2?78+s%19:31+s%41),lean=(i-2)*8+(s%9-4);
        const t=x+lean;
        shape(i===2?0x626299:0x414773,[x-w,y,x-w-1,y-17,t-w,peak+12,t,peak,t+w,peak+13,x+w,y]);
        shape(i===2?0x9691bd:0x7178a8,[x-w+1,y-4,x-w,y-18,t-w+1,peak+12,t,peak,t+w*.17,peak+17,x+1,y-6],.79);
        shape(0x363f6b,[x+2,y-2,t+w*.17,peak+17,t+w,peak+13,x+w,y],.70);
        if(i===2){
          shape(0xabb9d0,[t-3,peak+6,t,peak+3,t+3,peak+10,t,peak+22,t-2,peak+26],.56);
          shape(0x6b669e,[x-4,y-8,t-4,peak+40,t-1,peak+32,x+1,y-13],.77);
        }
      }
      for(let i=0;i<8;i++){
        const s=hash(n,i+46),x=cap(cx-41+s%84,10,384),b=y-4+s%11;
        shape(0x555e87,[x,b,x+2,b-2-s%6,x+6,b-3,x+8,b],.74);
      }
    }
  }
}

// Clustered inlay chips can only appear inside the facet that is cut.
function engrave(ink:VistaInk,xy:number[],seed:number,steps:number,colors:[number,number]){
  const ys=xy.filter((_,i)=>i%2),lo=Math.min(...ys)+3,hi=Math.max(...ys)-3;
  for(let i=0;i<steps;i++){
    const n=hash(seed,i+170),y=lo+n%Math.max(1,hi-lo),xs:number[]=[];
    for(let edge=0;edge<xy.length;edge+=2){
      const next=(edge+2)%xy.length,l=xy[edge+1],r=xy[next+1];
      if((l<=y&&y<r)||(r<=y&&y<l))xs.push(xy[edge]+(xy[next]-xy[edge])*(y-l)/(r-l));
    }
    xs.sort((a,b)=>a-b);
    for(let j=0;j+1<xs.length;j+=2){
      const left=Math.ceil(xs[j])+2,right=Math.floor(xs[j+1])-2;
      if(right-left<12)continue;
      const x=left+(n>>>8)%Math.max(1,right-left-7),w=Math.min(right-x,3+(n>>>19)%16);
      ink.box(colors[i%4===0?1:0],x,y,w,1,i%4===0?.37:.55);
      if(i%4===0)ink.box(colors[0],x+1,y+1,Math.max(1,w-2),1,.38);
    }
  }
}

/** Structural wear follows an existing beam, column, arch sill or sluice;
 * draw this only inside a footprint accepted by the gateway reservations. */
export function timberJoinery(a:VistaInk,left:number,right:number,top:number,base:number,seed:number){
  const {box,shape}=a,w=right-left;
  const dark=0x251e23,wood=0x765540,edge=0xa07856,metal=0xa49484;
  box(wood,left+13,top+8,w-26,3,.72);
  for(const [x,dir] of [[left,1],[right,-1]]){
    box(dark,x-5,top+22,11,7,.94);
    box(metal,x-4,top+22,9,1,.70);
    box(dark,x-4,base-23,9,7,.84);
    box(metal,x-3,base-23,7,1,.56);
    box(metal,x,top+24,2,2,.69);
    box(metal,x-1,base-21,2,2,.66);
    for(let i=0;i<6;i++){
      const n=hash(seed+x,i),y=top+35+(n%Math.max(1,base-top-56));
      box(i%2?edge:dark,x+dir*(2-i%3),y,1,3+(n>>>9)%11,.43);
    }
    shape(dark,[x-5,base-8,x+4,base-8,x+7,base,x-7,base],.70);
    box(wood,x-5,base-7,9,2,.67);
  }
  for(let i=0;i<4;i++){
    const n=hash(seed,i),x=left+14+n%Math.max(1,w-39);
    box(i%2?edge:dark,x,top+10+i%3,6+n%5,1,.47);
  }
}

export function masonryEtching(a:VistaInk,kind:number,left:number,top:number,width:number,seed:number){
  const {box,shape}=a;
  const x=left,y=top;
  if(kind===5){
    // Observatory wall in shadow: mullion, grooves and carved voussoirs
    // ground the tall niche without turning it into an exit/interaction.
    for(let i=0;i<7;i++){
      const n=hash(seed,i),r=y+32+i*15,d=3+n%5;
      for(const left of [x+8,x+width-14]){
        box(0x45323b,left,r,6,2,.84);
        box(0xba8c69,left+1,r-2,d,1,.62);
      }
    }
    for(const [l,t,w] of [[x+22,y+21,13],[x+42,y+14,11],[x+58,y+21,12]])box(0xcc9b70,l,t,w,2,.58);
    shape(0x523c48,[x+12,155,x+29,148,x+36,152,x+31,158,x+18,160],.86);
    shape(0x453a4a,[x+53,143,x+70,148,x+72,155,x+69,161,x+58,153],.82);
    box(0xb28b67,x+10,165,width-20,1,.53);
    box(0x473842,x+7,182,width-13,11,.75);
    box(0x8e695b,x+14,181,width-27,2,.52);
  }else if(kind===7){
    // Submerged basilica's grated spillway. The rust and calcite sit on
    // the same grounded frame; nothing decorates outside the reservation.
    const bottom=172,rail=x+15;
    for(let i=0;i<5;i++){
      const n=hash(seed,i),h=Math.min(14,202-(y+29+i*17)),row=y+29+i*17;
      if(row>=bottom||h<=0)continue;
      box(0x385b62,rail,row,12,h,.53);
      box(0x91a699,rail+2,row-1,8+n%3,1,.55);
      box(0x233e48,x+width-26,row+4,12,2,.72);
    }
    box(0x789687,x+35,130,35,4,.63);
    for(let i=0;i<4;i++){
      const bar=x+38+i*8;
      box(0x193743,bar,140,4,29,.91);
      box(0x668178,bar,140,1,26,.64);
    }
    for(let i=0;i<5;i++){
      const n=hash(seed,i+45),sx=x+18+n%(width-44);
      box(0x72816e,sx,173+(n>>>10)%10,6+n%11,1,.57);
    }
  }
}

/** One patch of near-wall wear, anchored to the existing wall tile. The
 * room painter decides placement and performs collision/exterior culling;
 * do not leave the tile or wrap a fake line through a tile seam. */
export function surfacePatina(a:VistaInk,theme:string,x:number,y:number,n:number){
  const {box,shape}=a;
  const u=x+6+(n>>>8)%10,v=y+9+(n>>>16)%10;
  if(theme==='mines'){
    // Split grain follows the timber, with a forged square nail.
    box(0x221b1d,u,v-4,2,14,.60);
    box(0x976e4d,u+2,v-5,1,7,.40);
    box(0x4c3b39,u+3,v+2,1,10,.70);
    if(n%3===0){
      box(0x231e21,u-3,v-8,6,6,.75);
      box(0x94867a,u-2,v-7,4,2,.61);
      box(0x64595c,u-2,v-5,4,2,.50);
    }
  }else if(theme==='panta'){
    // Needle moss hangs from a root knot, with no free-floating leaf.
    shape(0x182b29,[u-4,v,u+3,v-3,u+10,v,u+6,v+5,u-2,v+5],.67);
    shape(0x718162,[u-3,v,u+4,v-2,u+10,v,u+4,v+1,u+1,v+4,u-1,v+3],.53);
    for(let i=0;i<3;i++)box(0x617c57,u+i*2,v+3,1,3+(n>>>(i*7))%6,.4);
  }else if(theme==='cristall'||theme==='gel'){
    const c=theme==='gel'?0x7ab5c5:0x9a8dbe,d=theme==='gel'?0x33536a:0x3e4268;
    // Imbricated oblique facets are discernible even from a dark view.
    shape(d,[u-3,v+6,u-2,v+1,u+7,v-5,u+11,v-3,u+8,v+3,u+3,v+6],.58);
    shape(c,[u-2,v+4,u+6,v-4,u+9,v-3,u+2,v+3],.36);
    box(c,u+9,v-6,3,1,.35);
  }else{
    const c=theme==='fortalesa'?0xa67f72:theme==='tron'?0xb5876f:theme==='cripta'?0x819c90:0x788b91;
    const d=theme==='cripta'?0x19353b:0x1e202d;
    // Broken arris, shadow underneath, and a shallow broken diagonal.
    shape(d,[u-4,v+2,u+2,v-1,u+11,v,u+10,v+4,u+4,v+3,u+2,v+6,u-1,v+4],.48);
    shape(c,[u-4,v+1,u+1,v-1,u+11,v,u+8,v+1,u+3,v+1,u-1,v+3],.35);
    box(c,u+6,v+7,2+n%6,1,.25);
  }
}
