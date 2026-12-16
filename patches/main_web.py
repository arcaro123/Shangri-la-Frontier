"""Cooperative browser loop with measured adaptive quality, adaptive 60–144 FPS."""
import asyncio
import time
import sys
import platform
import pygame
from deepcells.game import Game, DATA_DIR
from deepcells.settings import FPS
from deepcells.persistence import restore_browser_files
from deepcells.performance import FrameMonitor, RefreshGovernor
from deepcells.vortex_routes import FramePacer
from deepcells.release_polish import quality

def loading_stage(n, label):
    if sys.platform == "emscripten":
        try: platform.window.dcLoading.stage(n, label)
        except Exception: pass

async def main():
    loading_stage(35, "Preparant les dades...")
    restore_browser_files(DATA_DIR)
    loading_stage(55, "Carregant recursos...")
    game=Game()
    # Decode common combat clips at startup, one atlas per browser yield.
    # This shifts first-use work away from the first enemy attack.
    from deepcells.vortex_combat_smooth import warm_jobs, WARM_BUDGET
    if sys.platform=="emscripten":
        for name,used in warm_jobs():
            loading_stage(60+int(23*used/WARM_BUDGET),"Preparant animacions de combat...")
            await asyncio.sleep(0)
    loading_stage(85, "Preparant el refugi...")
    game.draw()
    pygame.display.flip()
    await asyncio.sleep(0)
    if sys.platform == "emscripten":
        try: platform.window.dcLoading.ready()
        except Exception: pass
    monitor=game._frame_monitor=FrameMonitor()
    web=sys.platform=="emscripten"
    last=time.perf_counter()
    pacer=FramePacer(last)
    governor=RefreshGovernor()
    next_report=last+1
    refresh=60
    game._frame_target=60
    while game.running:
        if web:
            now=time.perf_counter()
            locked=game.opts.get("fps_limit","auto")=="60"
            pacer.set_rate(governor.configure(refresh,locked))
            game._frame_target=pacer.rate
            elapsed=pacer.tick(now)
            if elapsed is not None:
                game._perf_level=quality(game,monitor.level)
                game._web_low_detail=game._perf_level>0
                start=time.perf_counter()
                # Real elapsed time, capped only for severe stalls/tab suspension.
                if game.advance_frame(min(elapsed,.075)):game.present_frame()
                monitor.record(elapsed,time.perf_counter()-start)
                governor.record(elapsed,monitor.cpu,monitor.interval)
                if now>=next_report:
                    next_report=now+1
                    try:
                        refresh=float(platform.window.vortexRefresh.rate())
                        player=getattr(game,"player",None)
                        hub=getattr(game,"in_hub",False)
                        gate=next((o["x"] for o in getattr(game,"hub_objs",()) if o.get("kind")=="play"),-1) if hub else -1
                        platform.window.vortexTelemetry.record(monitor.fps,monitor.cpu*1000,monitor.p95,game._perf_level,
                            game.mode,getattr(game,"level_no",-1),bool(hub),float(getattr(player,"cx",0)),float(gate),
                            *getattr(game,"_vortex_stage_ms",(0.,0.)),game._frame_target,refresh,
                            monitor.worst_frame_ms,monitor.worst_cpu_ms,monitor.stall50,monitor.stall250)
                    except Exception:pass
            await asyncio.sleep(0)
        else:
            elapsed=game.clock.tick(FPS)/1000.
            game._perf_level=quality(game,monitor.level)
            game._web_low_detail=game._perf_level>0
            start=time.perf_counter()
            game.step(min(elapsed,1/30))
            monitor.record(elapsed,time.perf_counter()-start)
            await asyncio.sleep(0)
    game.save()
    game.save_meta()
    pygame.quit()

asyncio.run(main())
