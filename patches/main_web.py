"""Cooperative browser loop with measured adaptive quality, up to 60 FPS."""
import asyncio
import time
import sys
import platform
import pygame
from deepcells.game import Game, DATA_DIR
from deepcells.settings import FPS
from deepcells.persistence import restore_browser_files
from deepcells.performance import FrameMonitor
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
    due=last
    interval=1/60
    while game.running:
        if web:
            now=time.perf_counter()
            # Browser scheduling can arrive slightly early at 60 Hz.
            if now>=due-.0015 and now-last>=.010:
                elapsed=now-last
                last=now
                due=max(due+interval,now)
                game._perf_level=quality(game,monitor.level)
                game._web_low_detail=game._perf_level>0
                start=time.perf_counter()
                # Real elapsed time, capped only for severe stalls/tab suspension.
                game.step(min(elapsed,.075))
                monitor.record(elapsed,time.perf_counter()-start)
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
