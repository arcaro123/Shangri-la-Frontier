"""Cooperative browser loop: never sleep inside the SDL clock."""
import asyncio
import time
import sys
import pygame
from deepcells.game import Game, DATA_DIR
from deepcells.settings import FPS
from deepcells.persistence import restore_browser_files

async def main():
    restore_browser_files(DATA_DIR)
    game = Game()
    web=sys.platform=="emscripten"
    last=time.perf_counter()
    # The browser schedules frames. Limit web rendering to 30 FPS to leave
    # time for audio decoding/mixing and input; do not call SDL_Delay/tick.
    interval=1/30
    average=interval
    while game.running:
        if web:
            now=time.perf_counter()
            elapsed=now-last
            if elapsed+0.001>=interval:
                last=now
                average=.92*average+.08*min(elapsed,.12)
                game._web_low_detail=average>.043 if not getattr(game,'_web_low_detail',False) else average>.036
                # Cap unusually long frames, not every frame at 1/30.
                game.step(min(elapsed,0.075))
            await asyncio.sleep(0)
        else:
            game.step(min(game.clock.tick(FPS)/1000.0,1/30))
            await asyncio.sleep(0)
    game.save()
    game.save_meta()
    pygame.quit()

asyncio.run(main())
