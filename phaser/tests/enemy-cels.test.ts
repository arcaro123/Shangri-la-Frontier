import {describe,expect,it} from 'vitest';
import {creaturePose,type CreatureCadence,type CreatureState} from '../src/animations/creature';
import {EnemyJumpFlow} from '../src/animations/enemy-jump';
import {enemyBlendMesh,enemyCelPad,enemyCellSide,enemyJumpMesh,enemySilhouette,novelEnemyCel} from '../src/animations/enemy-cel-mesh';
import {paintBossPixels} from '../src/rendering/boss-pixels';

const clips={walk:8,attack:12,death:8,idle:6,hurt:6,special:14};
const e:CreatureState={state:'chase',ground:true,vx:120,vy:0,walkPhase:.1,time:34.2,timer:0,age:0,face:1};
const base={sheet:'skeleton',ground:false,flying:false,state:'chase',age:.14,vy:-600,stun:0,pursuit:{drop:false}};
const scratch:CreatureCadence={next:-1,fraction:0};
const S=enemyCellSide,P=enemyCelPad,D=S+2*P;
function sampleImage(top=21,left=44){
  const px=new Uint8ClampedArray(S*S*4);
  for(let y=top;y<104;y++)for(let x=left;x<left+45;x++){
    px.set([40,90,120,255],(y*S+x)*4);
    if((x+y)%5===0)px.set([120,120,180,255],(y*S+x)*4);
  }
  return px;
}
const draw=(p:Uint8ClampedArray,mesh:ReturnType<typeof enemyBlendMesh>)=>{
  const output=new Uint8ClampedArray(D*D*4);
  paintBossPixels(p,S,S,output,D,P,mesh);
  return Buffer.from(output);
};

describe('actual pixel cels between authored enemy drawings',()=>{
  it('schedules one bridge in the original slot without changing the source cel or attack thresholds',()=>{
    const cases:CreatureState[]=[
      e,{...e,walkPhase:.97},{...e,state:'windup',timer:.40,visualDuration:.55},
      {...e,state:'attack',age:.1},{...e,state:'recover',age:.31},{...e,state:'dead',age:.2},
    ];
    for(const input of cases){
      const native=creaturePose('skeleton',clips,input);
      expect(creaturePose('skeleton',clips,input,undefined,scratch)).toEqual(native);
      expect(scratch.fraction).toBeGreaterThan(0);
      expect(scratch.next).toBeGreaterThanOrEqual(0);
      expect(scratch.next).not.toEqual(native.index);
    }
    const last=creaturePose('skeleton',clips,{...e,state:'dead',age:4},undefined,scratch);
    expect(last.index).toBe(7);expect(scratch.next).toBe(-1);
  });

  it('renders a distinct midpoint without blending opacity or colors',()=>{
    const a=sampleImage(),b=sampleImage(25,51),pa=enemySilhouette(a),pb=enemySilhouette(b);
    const res=draw(a,enemyBlendMesh(pa,pb));
    expect(res.equals(draw(a,enemyBlendMesh(pa,pa)))).toBe(false);
    expect(res.equals(draw(b,enemyBlendMesh(pb,pb)))).toBe(false);
    expect(novelEnemyCel(new Uint8ClampedArray(res),a)).toBe(true);
    expect(novelEnemyCel(new Uint8ClampedArray(res),b)).toBe(true);
    expect(novelEnemyCel(new Uint8ClampedArray(draw(a,enemyBlendMesh(pa,pa))),a)).toBe(false);
    const colors=new Set<string>();
    for(let i=0;i<res.length;i+=4)colors.add(res.subarray(i,i+4).join());
    expect(colors).toEqual(new Set(['0,0,0,0','40,90,120,255','120,120,180,255']));
  });

  it('shows all jump stages on real routes/attacks, not on flight, knockback or drops',()=>{
    const flow=new EnemyJumpFlow();
    const jump=[-600,-310,10,360,600].map(vy=>flow.sample({...base,vy},1/60,false));
    expect(jump.map(x=>x?.cel)).toEqual([0,1,2,3,4]);
    expect(jump.map(x=>x?.stage)).toEqual(['takeoff','rise','apex','descent','descent']);
    expect(flow.sample({...base,ground:true},1/60,false)?.stage).toBe('landing');
    for(let i=0;i<10;i++)flow.sample({...base,ground:true},1/60,false);
    expect(flow.sample({...base,ground:true},1/60,false)).toBeUndefined();
    for(const cond of [{pursuit:{drop:true}},{flying:true},{stun:.1},{state:'hurt'}]){
      expect(new EnemyJumpFlow().sample({...base,...cond},1/60,false)).toBeUndefined();
    }
    for(const [sheet,state] of [['slime','air'],['spider','air'],['ogre','leap']]){
      expect(new EnemyJumpFlow().sample({...base,sheet,state,pursuit:undefined},1/60,false)?.style).toBe(sheet);
    }
    const ogre=new EnemyJumpFlow();
    const leap={...base,sheet:'ogre',state:'leap',pursuit:undefined};
    const impact={...leap,ground:true,state:'land_attack'};
    expect(ogre.sample(impact,1/60,false)).toBeUndefined();
    expect(ogre.sample(leap,1/60,false)?.stage).toBe('takeoff');
    expect(ogre.sample(impact,1/60,false)?.stage).toBe('landing');
    expect(new EnemyJumpFlow().sample(base,1/60,true)).toBeUndefined();
  });

  it('creates distinct leap, tuck and landing reconstruction without folding the grid',()=>{
    const pixels=sampleImage(),shape=enemySilhouette(pixels);
    for(const style of ['armored','light','spider','slime','ogre'] as const){
      const frames=[0,2,5].map(cel=>enemyJumpMesh({cel,stage:'apex',style},shape,64));
      expect(new Set(frames.map(f=>draw(pixels,f).toString('base64'))).size).toBe(3);
      const land=draw(pixels,frames[2]);
      let foot=-1;
      for(let y=D-1;y>=0&&foot<0;y--)for(let x=0;x<D;x++)if(land[(y*D+x)*4+3]){foot=y;break}
      expect(foot).toBe(shape.bottom+P);
      for(const f of frames)for(const [a,b,c] of f.grid.faces){
        const [p,q,r]=[f.posed[a],f.posed[b],f.posed[c]];
        expect((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])).toBeGreaterThan(125);
      }
    }
  });
});
