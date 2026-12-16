export class Metrics{
  frames:number[]=[];sim:number[]=[];draw:number[]=[];
  frame(dt:number,s:number,d:number){if(dt>0){this.frames.push(dt);this.sim.push(s);this.draw.push(d)}}
  report(){
    const percentile=(a:number[],p:number)=>{const sorted=[...a].sort((a,b)=>a-b);return sorted.length?sorted[Math.max(0,Math.ceil(p*sorted.length)-1)]:null};
    const sum=this.frames.reduce((a,b)=>a+b,0);
    return {frames:this.frames.length,fps:sum?1000*this.frames.length/sum:null,p50:percentile(this.frames,.5),p95:percentile(this.frames,.95),p99:percentile(this.frames,.99),max:percentile(this.frames,1),stalls50:this.frames.filter(n=>n>50).length,stalls250:this.frames.filter(n=>n>250).length,simP95:percentile(this.sim,.95),drawP95:percentile(this.draw,.95)};
  }
}
