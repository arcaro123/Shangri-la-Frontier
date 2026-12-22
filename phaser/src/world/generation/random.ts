/** The world builder in Python uses Random(integer), not the combat RNG.
 * The initial integer can span two 32-bit words even for a small seed.
 * Float draws and bounded integers consume different numbers of words. */
export class WorldRandom{
  private readonly state=new Uint32Array(624);
  private index=624;
  constructor(seed:number){
    const words=seed<2**32?[seed]:[seed>>>0,Math.floor(seed/2**32)];
    const s=this.state;
    s[0]=19650218;
    const mix=(i:number,k:number)=>Math.imul(s[i-1]^(s[i-1]>>>30),k);
    for(let i=1;i<624;i++)s[i]=mix(i,1812433253)+i;
    let i=1;
    for(let j=0;j<624;j++){
      const n=j%words.length;
      s[i]=(s[i]^mix(i,1664525))+words[n]+n;
      if(++i===624){s[0]=s[623];i=1}
    }
    for(let j=0;j<623;j++){
      s[i]=(s[i]^mix(i,1566083941))-i;
      if(++i===624){s[0]=s[623];i=1}
    }
    s[0]=0x80000000;
  }
  private word(){
    const s=this.state;
    if(this.index===624){
      for(let i=0;i<624;i++){
        const both=(s[i]&0x80000000)|(s[(i+1)%624]&0x7fffffff);
        s[i]=s[(i+397)%624]^(both>>>1)^((both&1)?0x9908b0df:0);
      }
      this.index=0;
    }
    let y=s[this.index++];
    y^=y>>>11;y^=(y<<7)&0x9d2c5680;y^=(y<<15)&0xefc60000;
    return (y^(y>>>18))>>>0;
  }
  random(){return ((this.word()>>>5)*67108864+(this.word()>>>6))/9007199254740992}
  private below(limit:number){
    if(limit<=0)throw Error('Llista buida al generador del món');
    const shift=Math.clz32(limit);
    let value;
    do value=this.word()>>>shift;while(value>=limit);
    return value;
  }
  int(lo:number,hi:number){return lo+this.below(hi-lo+1)}
  choice<T>(items:readonly T[]):T{return items[this.below(items.length)]}
  weighted<T extends [...unknown[],number]>(items:T[]):T{
    const total=items.reduce((sum,row)=>sum+Number(row.at(-1)),0);
    let draw=this.random()*total;
    for(const row of items)if((draw-=Number(row.at(-1)))<0)return row;
    return items[items.length-1];
  }
  shuffle<T>(items:T[]){
    for(let i=items.length-1;i>0;i--){
      const j=this.below(i+1);
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  // Both of the native loot pools have fewer than 21 entries.
  sample<T>(pool:T[],count:number){
    const items=pool.slice(),result:T[]=[];
    for(let i=0;i<count;i++){
      const j=this.below(items.length);
      result.push(items[j]);items[j]=items[items.length-1];items.pop();
    }
    return result;
  }
}

// Python rounds exact halves to even. This matters at the lips of ramps.
export function round(x:number){
  const floor=Math.floor(x);
  return x-floor===.5&&floor%2===0?floor:Math.round(x);
}
