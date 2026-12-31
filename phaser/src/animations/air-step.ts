import type Phaser from 'phaser';

/** Hand-posed lower-body cels for the second jump. The upper-body source is
 * an existing VORTEX cel: the character and the equipped weapon stay legible. */
const cels=[
 {base:4,rear:[-2,-3,27],front:[1,-4,-10],hem:[[62,66],[55,79],[47,83],[52,73]]},
 {base:5,rear:[-3,-7,44],front:[4,-8,-24],hem:[[62,66],[53,78],[42,78],[51,72]]},
 {base:6,rear:[1,-9,54],front:[7,-7,-32],hem:[[62,67],[51,74],[41,69],[52,70]]},
 {base:7,rear:[3,-7,39],front:[5,-7,-26],hem:[[63,67],[51,76],[44,73],[54,72]]},
 {base:8,rear:[2,-3,18],front:[3,-3,-12],hem:[[63,67],[57,79],[51,80],[55,74]]},
] as const;
const frameSize=128;
export const airStepKey='player_air_step';
export const airStepHands=[[99,53],[99,52],[100,51],[101,50],[102,51]] as const;
export const airStepDuration=.21;
export function airStepFrame(timeLeft:number){
  return Math.max(0,Math.min(cels.length-1,Math.floor((1-timeLeft/airStepDuration)*cels.length)));
}
function path(ctx:CanvasRenderingContext2D,p:readonly (readonly number[])[]){
  ctx.beginPath();
  p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
}
const rear=[[47,65],[57,68],[57,81],[41,109],[19,109],[18,87],[30,75]];
const front=[[65,65],[80,69],[87,82],[78,101],[66,108],[51,95],[57,81]];
export function installAirStep(textures:Phaser.Textures.TextureManager){
  if(textures.exists(airStepKey))return true;
  const source=textures.getFrame('player_jump',4);
  if(!source)return false;
  const texture=textures.createCanvas(airStepKey,frameSize*cels.length,frameSize);
  if(!texture)return false;
  const out=texture.getContext(),scratch=document.createElement('canvas'),sourceCel=document.createElement('canvas');
  scratch.width=sourceCel.width=scratch.height=sourceCel.height=frameSize;
  const cel=scratch.getContext('2d')!,original=sourceCel.getContext('2d')!;
  cels.forEach((v,i)=>{
    const f=textures.getFrame('player_jump',v.base);
    if(!f)return;
    const image=f.source.image as CanvasImageSource;
    original.clearRect(0,0,128,128);
    original.drawImage(image,f.cutX,f.cutY,128,128,0,0,128,128);
    cel.clearRect(0,0,128,128);
    cel.imageSmoothingEnabled=false;
    const leg=(polygon:number[][],anchor:number[],[dx,dy,degrees]:readonly number[])=>{
      cel.save();
      cel.translate(anchor[0]+dx,anchor[1]+dy);
      cel.rotate(degrees*Math.PI/180);
      cel.translate(-anchor[0],-anchor[1]);
      path(cel,polygon);cel.clip();cel.drawImage(sourceCel,0,0);cel.restore();
    };
    leg(rear,[48,70],v.rear);
    leg(front,[70,70],v.front);
    // Cloth has its own follow-through, drawn behind the unchanged belt.
    path(cel,[[65,64],...v.hem,[59,68]]);
    cel.fillStyle='#24151c';cel.fill();
    path(cel,[[63,66],v.hem[1],v.hem[2],[55,73],[59,68]]);
    cel.fillStyle='#792736';cel.fill();
    const [hx,hy]=v.hem[1];
    cel.fillStyle='#a03c40';cel.fillRect(hx,hy-2,3,1);
    cel.drawImage(sourceCel,0,0,128,70,0,0,128,70);
    out.drawImage(scratch,i*128,0);
    texture.add(i,0,i*128,0,128,128);
  });
  texture.refresh();
  return true;
}
