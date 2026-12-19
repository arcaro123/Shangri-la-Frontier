"""Profile WebGL redraws on all map entrances with ordinary keyboard input."""
import argparse, functools, json, statistics, threading, time
from pathlib import Path
from http.server import ThreadingHTTPServer
import psutil
from playwright.sync_api import sync_playwright
from check_audio import Handler

def memory():
    total=0
    for p in psutil.Process().children(recursive=True):
        try: total+=getattr(p.memory_full_info(),'pss',0)
        except (psutil.NoSuchProcess,psutil.AccessDenied): pass
    return round(total/1048576,1)

def measure(url,args):
    result=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport=dict(width=960,height=540))
        page.add_init_script('performance.setResourceTimingBufferSize(2000)')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
        for level in args.levels:
            page.goto(url+'?mon='+level+'&llavor=31749&classe=tanc&'+args.query)
            page.wait_for_function('window.vortexPreview?.ready',timeout=60000)
            load=page.evaluate('Math.round(performance.now())')
            page.wait_for_function('window.vortexPreview.tick>=60')
            page.keyboard.down('d')
            page.keyboard.down('j')
            sample=page.evaluate("""ms=>new Promise(resolve=>{
              const t0=performance.now(),tick=vortexPreview.tick,times=[],last=()=>times.length?times[times.length-1]:0;
              function frame(){
                const elapsed=performance.now()-t0;times.push(elapsed);
                if(last()>=ms)resolve({times,ticks:vortexPreview.tick-tick,bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0),resources:performance.getEntriesByType('resource').length});
                else requestAnimationFrame(frame);
              }
              requestAnimationFrame(frame)
            })""",args.ms)
            page.keyboard.up('j');page.keyboard.up('d')
            assert not errors,errors[:5]
            times=sample['times']
            dt=sorted([b-a for a,b in zip(times,times[1:])])
            assert len(dt)>5 and sample['ticks']>0
            row=dict(level=int(level),width=page.locator('canvas').first.get_attribute('width'),loadMs=load,requests=sample['resources'],MiB=round(sample['bytes']/1048576,2),ticks=sample['ticks'],frames=len(dt),
                     fps=round(1000/statistics.mean(dt),2),p95=round(dt[int(len(dt)*.95)],2),over50=sum(t>50 for t in dt),pssMiB=memory())
            result.append(row)
            print(row,flush=True)
        browser.close()
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--levels',default='01234675')
    parser.add_argument('--query',default='')
    parser.add_argument('--ms',type=int,default=4000)
    parser.add_argument('--output',type=Path,default=Path('phaser-results/campaign.json'))
    args=parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(Path('phaser/dist').resolve()))) as server:
        server.request_queue_size=64
        threading.Thread(target=server.serve_forever,daemon=True).start()
        rows=measure(f'http://127.0.0.1:{server.server_port}/',args)
        server.shutdown()
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_text(json.dumps(rows,indent=2))
