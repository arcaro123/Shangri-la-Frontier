"""Experimental Pygbag entrypoint; never installed in the published build."""
import asyncio, time, sys, json, math
import pygame
import platform
from arena_reference import configure,tick,SCRIPT,REV
from deepcells.vortex_routes import FramePacer
async def main():
    g,cam=configure()
    original=g.hit_targets;contacts=0
    def hits(*a,**kw):
        nonlocal contacts
        n=original(*a,**kw);contacts+=n;return n
    g.hit_targets=hits
    actors=list(g.enemies);initial=sum(e.hp for e in actors)
    g.draw();pygame.display.flip()
    await asyncio.sleep(0)
    try:platform.window.dcLoading.ready()
    except Exception:pass
    frames=[];sim=[];draw=[];i=0
    pacer=FramePacer(time.perf_counter())
    platform.window.vortexNative.ready(REV)
    while i<len(SCRIPT):
        elapsed=pacer.tick(time.perf_counter())
        if elapsed is None:
            await asyncio.sleep(0);continue
        a=time.perf_counter();tick(g,i);b=time.perf_counter()
        g.draw();pygame.display.flip();c=time.perf_counter()
        frames.append(elapsed*1000);sim.append((b-a)*1000);draw.append((c-b)*1000);i+=1
        if i%15==0:platform.window.vortexNative.progress(i)
        await asyncio.sleep(0)
    def pct(a,p):return sorted(a)[max(0,math.ceil(p*len(a))-1)]
    report=dict(frames=len(frames),fps=1000*len(frames)/sum(frames),p50=pct(frames,.5),p95=pct(frames,.95),p99=pct(frames,.99),max=max(frames),stalls50=sum(x>50 for x in frames),stalls250=sum(x>250 for x in frames),simP95=pct(sim,.95),drawP95=pct(draw,.95),ticks=i,contacts=contacts,damageDealt=initial-sum(e.hp for e in actors),playerHp=g.player.hp,attacks=g.player.stats["atk1"]+g.player.stats["atk2"],rolls=g.player.stats["rolls"],jumps=g.player.stats["jumps"]+g.player.stats["djumps"],renderer="Pygame/Pygbag",sceneParity=False,revision=REV)
    platform.window.vortexNative.finish(json.dumps(report))
    while True:await asyncio.sleep(0)
asyncio.run(main())
