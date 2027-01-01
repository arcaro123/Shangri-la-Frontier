import type Phaser from 'phaser';

// Per-room depth planes, from broad far-wall colour to a shallow band
// at the foot of the wall. Values are fractions of the actual open bay.
type Plane=readonly [color:number,alpha:number,width:number,height:number,x:number,y:number,travel:number];
type Look=readonly [Plane,Plane,Plane];
export const depthLooks={
  coves:[
    [0x294e69,.36,.95,.83,.49,.43,.018], // blue rock behind dripping ledges
    [0x638d95,.24,.70,.45,.32,.54,.035],
    [0x5d8288,.21,.92,.16,.51,.89,.06],
  ],
  mines:[
    [0x553941,.27,.87,.82,.59,.45,.013], // cool violet in distant workings
    [0xb78457,.23,.69,.65,.41,.42,.025],
    [0xa27551,.14,.83,.19,.52,.86,.036],
  ],
  panta:[
    [0x366159,.44,.96,.85,.50,.49,.016], // distant wet air, distinct staggered fog banks
    [0x69917b,.40,.96,.30,.48,.67,.075],
    [0x9faf8c,.45,.93,.21,.53,.85,.105],
  ],
  gel:[
    [0x345974,.35,.92,.76,.49,.42,.012], // cold cavities under frost
    [0x8dbdcd,.27,.44,.74,.36,.43,.018],
    [0x97bccc,.27,.93,.21,.47,.86,.046],
  ],
  cristall:[
    [0x513a72,.37,.87,.78,.55,.44,.016], // reflected amethyst, not a row of lamps
    [0x8c7dcb,.25,.48,.73,.60,.45,.024],
    [0x846bb1,.20,.89,.34,.45,.77,.038],
  ],
  tron:[
    [0x573248,.32,.92,.79,.51,.41,.010], // wine shadow and a narrow stained-glass spill
    [0xde8b6a,.28,.48,.81,.39,.45,.013],
    [0xb07c64,.24,.86,.22,.52,.81,.017],
  ],
  fortalesa:[
    [0x394252,.29,.88,.86,.53,.46,.010], // cold outer masonry against warm piers
    [0xb3986d,.24,.55,.71,.56,.45,.013],
    [0x9d8b72,.16,.90,.20,.48,.84,.018],
  ],
  cripta:[
    [0x39314f,.39,.96,.88,.49,.47,.018], // blue haze under deep violet vaults
    [0x707592,.25,.72,.57,.60,.51,.036],
    [0x898eaf,.27,.92,.21,.50,.87,.058],
  ],
} as const satisfies Record<string,Look>;
type Room={left:number;right:number;top:number;floor:number;seed:number};
type Image=Phaser.GameObjects.Image;
const SIZE=64;
// The cart wall glow is -9.98; actual floor, actors and traps are higher
// still. All three layers are normal alpha, never additive to gameplay.
export const depthPlanes=[-9.995,-9.991,-9.987] as const;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export function placeDepth(room:Room,p:Plane,layer:number,time:number,quiet:boolean){
  const [color,alpha,fw,fh,u,v,drift]=p;
  const w=room.right-room.left,h=room.floor-room.top;
  const phase=room.seed*.173+layer*2.7;
  const t=quiet?0:time;
  const dx=Math.sin(t*(.36+layer*.13)+phase)*w*drift;
  const dy=Math.sin(t*.44+phase*1.7)*Math.min(5,h*.023)*layer*.4;
  const width=w*fw,height=h*fh;
  return {x:Math.round(clamp(room.left+u*w+dx,room.left+width/2,room.right-width/2)),
    y:Math.round(clamp(room.top+v*h+dy,room.top+height/2,room.floor-height/2)),
    width,height,color,alpha};
}

// Paint a small straight-alpha mask once per hue. Irregular
// contours give the long bands different bellies without visible edges.
function mask(scene:Phaser.Scene,color:number,layer:number){
  const key='bay-depth-'+color+'-'+layer;
  if(scene.textures.exists(key))return key;
  const canvas=scene.textures.createCanvas(key,SIZE,SIZE)!;
  const ctx=canvas.getContext(),image=ctx.createImageData(SIZE,SIZE),pixels=image.data;
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const u=(x+.5)*2/SIZE-1,v=(y+.5)*2/SIZE-1;
    const edge=(1-u*u)*(1-v*v);
    const contour=Math.hypot(u,v+(layer?Math.sin(u*6+layer)*.19*(1-u*u):0));
    const a=clamp(1-contour,0,1);
    const i=4*(y*SIZE+x);
    pixels[i]=color>>16;pixels[i+1]=(color>>8)&255;pixels[i+2]=color&255;
    pixels[i+3]=Math.round(255*Math.min(1,edge*2)*a*a*(3-2*a));
  }
  ctx.putImageData(image,0,0);canvas.refresh();
  return key;
}

export class BiomeDepth{
  private readonly look:Look|undefined;
  private readonly slots:Image[][]=[[],[],[]];
  constructor(private readonly scene:Phaser.Scene,theme:string){
    this.look=Object.prototype.hasOwnProperty.call(depthLooks,theme)?depthLooks[theme as keyof typeof depthLooks]:undefined;
  }
  draw(rooms:readonly Room[],time:number,quiet:boolean){
    if(!this.look)return;
    for(const [layer,p] of this.look.entries()){
      const slots=this.slots[layer];
      for(const [index,room] of rooms.entries()){
        const {x,y,width,height,alpha,color}=placeDepth(room,p,layer,time,quiet);
        const sprite=slots[index]??=this.scene.add.image(x,y,mask(this.scene,color,layer)).setDepth(depthPlanes[layer]);
        sprite.setPosition(x,y).setDisplaySize(width,height).setAlpha(alpha).setVisible(true);
      }
      for(let index=rooms.length;index<slots.length;index++)slots[index].setVisible(false);
    }
  }
}
