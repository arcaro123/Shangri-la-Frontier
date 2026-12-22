export class Metrics{
  frames:number[]=[];sim:number[]=[];draw:number[]=[];ticks:number[]=[];
  frame(dt:number,s:number,d:number,tick=0){if(dt>0){this.frames.push(dt);this.sim.push(s);this.draw.push(d);this.ticks.push(tick)}}
  report(fromTick=0){
    const first=this.ticks.findIndex(t=>t>=fromTick),start=first<0?this.ticks.length:first;
    const frames=this.frames.slice(start),sim=this.sim.slice(start),draw=this.draw.slice(start);
    const percentile=(a:number[],p:number)=>{const sorted=[...a].sort((a,b)=>a-b);return sorted.length?sorted[Math.max(0,Math.ceil(p*sorted.length)-1)]:null};
    const sum=frames.reduce((a,b)=>a+b,0);
    return {frames:frames.length,fps:sum?1000*frames.length/sum:null,p50:percentile(frames,.5),p95:percentile(frames,.95),p99:percentile(frames,.99),max:percentile(frames,1),stalls50:frames.filter(n=>n>50).length,stalls250:frames.filter(n=>n>250).length,simP95:percentile(sim,.95),drawP95:percentile(draw,.95)};
  }
}
