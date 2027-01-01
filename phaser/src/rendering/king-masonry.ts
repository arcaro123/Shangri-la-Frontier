import type Phaser from 'phaser';

/** Baked only in the King's room. Stable crusts, lime mortar and crystalline
 * grain stay put during camera zoom and don't add draw calls per stone. */
const key='king-old-masonry';
const hash=(x:number,y:number)=>{
  let n=Math.imul(x^120397,0x459ad3b)^Math.imul(y^248773,0x51983cd);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967295;
};
const blend=(a:number,b:number,q:number)=>a+(b-a)*q;
const noise=(x:number,y:number,d:number)=>{
  const X=Math.floor(x/d),Y=Math.floor(y/d),u=x/d-X,v=y/d-Y;
  return blend(blend(hash(X,Y),hash(X+1,Y),u),blend(hash(X,Y+1),hash(X+1,Y+1),u),v);
};
export function kingOldMasonry(scene:Phaser.Scene){
  if(scene.textures.exists(key))return key;
  const w=368,h=224,tex=scene.textures.createCanvas(key,w,h)!;
  const c=tex.getContext(),image=c.createImageData(w,h),pixels=image.data;
  const seams:[number,number][][]=[];
  for(let y=-6,row=0;y<h;row++){
    const dy=11+Math.floor(hash(row,17)*13);
    for(let x=-15-Math.floor(hash(row,22)*32);x<w;){
      const dx=16+Math.floor(hash(x+row,91)*29);
      const points:[number,number][]=[
        [x+hash(x,row)*4+2,y+5],[x+5+hash(row,x)*6,y+2],[x+dx-6,y+1+hash(x,4)*2],[x+dx-1,y+4],
        [x+dx-2-hash(x,12)*4,y+dy-5],[x+dx-5,y+dy-1],[x+4+hash(row,x+20)*4,y+dy-2],[x+1,y+dy-5]];
      seams.push(points);x+=dx;
    }
    y+=dy;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x), fine=hash(x,y),cloud=noise(x,y,14);
    const value=40+(cloud-.5)*16+(fine-.5)*14;
    pixels[i]=value+13;pixels[i+1]=value+7;pixels[i+2]=value+8;pixels[i+3]=255;
  }
  c.putImageData(image,0,0);
  for(const [j,poly] of seams.entries()){
    c.save();c.beginPath();poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
    const [left,top]=poly.reduce(([x,y],[a,b])=>[Math.min(x,a),Math.min(y,b)],[w,h]);
    const [right,bottom]=poly.reduce(([x,y],[a,b])=>[Math.max(x,a),Math.max(y,b)],[0,0]);
    const base=62+hash(j,65)*25;
    for(let y=Math.max(0,Math.floor(top));y<=bottom&&y<h;y++)for(let x=Math.max(0,Math.floor(left));x<=right&&x<w;x++){
      const n=noise(x+j*11,y,6),layer=noise(x*1.1+j,y*2.7,13),grain=hash(x+101*j,y);
      const pit=grain<.12?-14:grain>.94?10:0;
      const damp=Math.max(0,noise(x+410,y,23)-.46)*(y/h)*28;
      const shade=y-top<2?6:y>bottom-2?-17:0;
      const v=Math.floor(base+(n-.5)*17+(layer-.5)*11+(grain-.5)*13+pit+shade-damp);
      c.fillStyle='rgb('+(v+9)+','+(v+3)+','+(v+1)+')';c.fillRect(x,y,1,1);
    }
    c.restore();
    c.strokeStyle='rgba(25,21,24,.34)';c.lineWidth=1;c.stroke();
  }
  // Faint moisture tracks cross mortar joints; avoid a repeated tile pattern.
  for(let i=0;i<32;i++){
    const x=hash(i,59)*w,y=hash(i,179)*h,r=4+hash(i,290)*14;
    const gradient=c.createRadialGradient(x,y,0,x,y,r);gradient.addColorStop(0,'rgba(39,44,33,0.22)');gradient.addColorStop(1,'rgba(39,44,33,0)');
    c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r);
  }
  tex.refresh();return key;
}
