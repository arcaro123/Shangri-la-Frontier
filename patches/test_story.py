"""Headless rendering and progression smoke test for the published prologue."""
import os
os.environ.setdefault("SDL_VIDEODRIVER","dummy")
os.environ.setdefault("SDL_AUDIODRIVER","dummy")
from pathlib import Path
import pygame
pygame.init()
pygame.display.set_mode((960,540))
from deepcells import story
from deepcells.settings import W,H

class Sound:
    def start_story(self): pass
    def stop_story(self): pass
    def play(self,name): pass
class Input:
    action = None
    def pressed(self,a): return a==self.action
class Game:
    screen=pygame.display.get_surface()
    f_small=pygame.font.Font(None,20)
    f=pygame.font.Font(None,26)
    f_mid=pygame.font.Font(None,40)
    inp=Input()
    sfx=Sound()
    opts={}
    saved=0
    def draw_text(self,s,font,color,x,y,center=False,shadow=True,right=False):
        img=font.render(s,True,color)
        if right:x-=img.get_width()
        if center:x-=img.get_width()//2
        assert x>=0 and x+img.get_width()<=W, (s,x,img.get_width())
        self.screen.blit(img,(x,y))
    def save_settings(self):self.saved+=1

g=Game()
story.start(g)
out=Path("prologue-preview")
out.mkdir(exist_ok=True)
for n,chapter in enumerate(story.SCENES):
    g.story_scene=n
    for fraction in (0,.25,.5,.75,.98):
        g.story_elapsed=chapter[3]*fraction
        story.draw(g)
        if fraction==.75:
            pygame.image.save(g.screen,str(out/("scene-%02d.png"%(n+1))))
    g.story_elapsed=chapter[3]
    story.update(g,0)
    assert g.story_scene==n+1 or (n==len(story.SCENES)-1 and g.mode=="play")
assert g.opts["story_seen"] and g.saved==1
story.start(g)
g.inp.action="m_right"
story.update(g,0)
assert g.story_scene==1
g.inp.action="m_left"
story.update(g,0)
assert g.story_scene==0
g.inp.action="pause"
story.update(g,0)
assert g.mode=="play" and g.saved==2
pygame.quit()
print("Prologue: 30 rendered frames, all six chapter transitions, replay and skip passed.")
