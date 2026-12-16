"""Run real renderer/cache regression and report headless frame timings."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy"
os.environ["SDL_AUDIODRIVER"]="dummy"
import time,statistics
from pathlib import Path
import pygame
pygame.init();pygame.display.set_mode((960,540))
from deepcells.performance import ByteCache,FrameMonitor
from deepcells import sprites as SPR
from deepcells.game import Game

# LRU budget and recent entries must survive eviction.
c=ByteCache(32*32*4*2,2)
for i in range(2):c[i]=pygame.Surface((32,32),pygame.SRCALPHA)
assert c.get(0) is not None
c[2]=pygame.Surface((32,32),pygame.SRCALPHA)
assert c.get(1) is None and c.get(0) is not None
assert c.bytes<=c.budget
m=FrameMonitor()
for _ in range(120):m.record(1/30,.027)
assert m.level==2
for _ in range(480):m.record(1/60,.006)
assert m.level==0
m.record(3.,.1);assert m.level==0
assert m.stall250==1 and m.worst_frame_ms==3000 and m.worst_cpu_ms==100
# A one-second freeze must appear in diagnostics even when ignored for
# quality adaptation, rather than being hidden by the average FPS.
spike=FrameMonitor()
for _ in range(120):spike.record(1/60,.008)
spike.record(1.,.96)
assert spike.stall50==1 and spike.stall250==1
assert spike.worst_frame_ms==1000 and spike.worst_cpu_ms==960
# A brief single stall is not a quality change, but a sustained run of
# expensive late frames triggers an earlier decorative-only downgrade.
responsive=FrameMonitor();responsive.record(.07,.04);assert responsive.level==0
for _ in range(12):responsive.record(.033,.023)
assert responsive.level>=1
for _ in range(600):responsive.record(1/60,.006)
assert responsive.level==0

# Display pacing under deterministic jitter and independent simulated costs.
from deepcells.performance import RefreshGovernor,display_rates
from deepcells.vortex_routes import FramePacer
import random
assert display_rates(60)==(60,) and display_rates(144)==(60,72,144)
assert display_rates(120)==(60,120) and display_rates(90)==(60,90)
for hz in (60,75,90,120,144):
    p=FramePacer(0.,hz);rng=random.Random(hz)
    accepted=[]
    for i in range(1,hz*10+1):
        t=i/hz+rng.uniform(-.00065,.00065)
        dt=p.tick(t)
        if dt is not None:accepted.append(dt)
    assert abs(len(accepted)-hz*10)<=2,(hz,len(accepted))
    assert abs(sum(accepted)-10.)<.04,(hz,sum(accepted))
    assert max(accepted)<2.1/hz
p=FramePacer(0.);assert p.tick(1/60)
p.set_rate(144);assert p.tick(1/60+1/144)
assert p.tick(1/60+1/144+.001) is None
gov=RefreshGovernor();gov.configure(144)
for _ in range(900):
    dt=1/gov.rate;gov.record(dt,.003,dt)
assert gov.rate==144,gov.rate
for _ in range(1000):
    dt=max(1/gov.rate,.018);gov.record(dt,.018,dt)
assert gov.rate==60,gov.rate
for _ in range(1000):
    dt=1/gov.rate;gov.record(dt,.002,dt)
assert gov.rate==144
assert gov.configure(144,True)==60
assert gov.configure(60)==60
print("High refresh controller: actual elapsed time 60/75/90/120/144 Hz, native-divisor targets, promotion/overload/lock regressions.")
# Stress the actual glow function with a representative moving-light workload.
SPR._web_low_detail=False
surface=pygame.Surface((640,360))
for i in range(220):
    SPR.glow(surface,320,180,(i%256,150,90),32+(i%45)*4,.65)
assert SPR._glow_cache.bytes<=SPR._glow_cache.budget
assert len(SPR._glow_shapes)<=24
# Exercise the real world renderer in both quality modes, including minimap.
original=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:original(size,0)
g=Game()
pygame.display.set_mode=original
g.seed=1804
g.load_level(0)
g.mode="play"
g._frame_monitor=FrameMonitor()
g._show_perf=True
g.opts["light"]=True;g.opts["bloom"]=True
out=Path("performance-preview");out.mkdir(exist_ok=True)
for level in (0,2):
    g._perf_level=level;g._web_low_detail=level>0
    for _ in range(8):g.draw()
    samples=[]
    for i in range(40):
        g.real_t+=1/60
        start=time.perf_counter()
        g.draw()
        samples.append((time.perf_counter()-start)*1000)
    print("PERF real level renderer quality=%d median=%.2f ms p95=%.2f ms"%(level,statistics.median(samples),sorted(samples)[37]))
    pygame.image.save(g.screen,str(out/("level-quality-%d.png"%level)))
# Pixel equivalence for direct present and incompatible-format fallback.
from deepcells.performance import present_world
from types import SimpleNamespace
src=pygame.Surface((64,36),depth=32)
for y in range(36):
    for x in range(64):src.set_at((x,y),((x*13)%256,(y*11)%256,(x+y)*2))
dummy=SimpleNamespace(world=src)
direct=pygame.Surface((96,54),depth=32)
reference=pygame.transform.scale(src,(96,54))
assert present_world(dummy,direct)
assert pygame.image.tobytes(direct,"RGB")==pygame.image.tobytes(reference,"RGB")
other=pygame.Surface((96,54),depth=16)
old=other.copy();old.blit(reference,(0,0))
assert not present_world(dummy,other)
assert pygame.image.tobytes(other,"RGB")==pygame.image.tobytes(old,"RGB")
assert g.screen.get_size()==(960,540)
print("V23 present: byte-equivalent direct scale; original format-converting fallback.")
# Exact reveal behavior against the original ellipse, including clipped
# boundaries, hidden cells, prior discovery and a secret opening later.
from deepcells import vortex_fast as VF
import random
rng=random.Random(631)
class Room:
    w,h=180,80
    hidden={(50,40),(51,40),(52,40)}
    def secret_hidden(self,x,y):return (x,y) in self.hidden
room=Room()
def fixture():
    x=SimpleNamespace(room=room,reveal=[bytearray(room.w) for _ in range(room.h)],painted=[])
    x.paint_map_cell=lambda tx,ty:x.painted.append((tx,ty))
    return x
old,new=fixture(),fixture()
for i in range(100):
    radius=rng.choice((14,17,20,23))
    tx,ty=rng.randrange(room.w),rng.randrange(room.h)
    if i==50:room.hidden.clear()
    for y in range(max(0,ty-radius),min(room.h,ty+radius+1)):
        for x in range(max(0,tx-radius*2),min(room.w,tx+radius*2+1)):
            if old.reveal[y][x] or room.secret_hidden(x,y):continue
            if ((x-tx)/2.)**2+(y-ty)**2>radius*radius:continue
            old.reveal[y][x]=1;old.paint_map_cell(x,y)
    VF.reveal(new,radius,tx,ty)
    assert old.reveal==new.reveal and old.painted==new.painted
assert VF.visible_impact([0,0,0,0,0],(0,0),640,360)
assert not VF.visible_impact([-500,0,0,0,0],(0,0),640,360)
assert VF.visible_impact([-500,0,0,0,0,"giant_fire"],(0,0),640,360)
# Compare cached minimap pixels against the old separate primitives.
from deepcells import cartography as C
atlas=pygame.Surface((44,26),pygame.SRCALPHA)
atlas.fill((67,100,115,255),(3,4,30,18))
img=pygame.transform.scale(atlas,(188,96))
rect=(12,16,220,112);px,py,pw,ph=rect
a=pygame.Surface((250,145));a.fill((71,83,97));b=a.copy()
pygame.draw.rect(a,C.INK,rect,border_radius=7)
clip=a.get_clip();a.set_clip(rect)
for x in range(px+12,px+pw,24):pygame.draw.line(a,(22,29,40),(x,py+2),(x,py+ph-2))
for y in range(py+12,py+ph,24):pygame.draw.line(a,(22,29,40),(px+2,y),(px+pw-2,y))
a.blit(img,(px+(pw-188)//2,py+(ph-96)//2));a.set_clip(clip)
holder=SimpleNamespace()
layer=VF.minimap_backdrop(holder,atlas,"mini",(0,),rect,188,96,img)
assert VF.minimap_backdrop(holder,atlas,"mini",(0,),rect,188,96,img) is layer
b.blit(layer,(px,py))
assert pygame.image.tobytes(a,"RGB")==pygame.image.tobytes(b,"RGB")
assert VF.minimap_backdrop(holder,atlas,"mini",(1,),rect,188,96,img) is not layer
print("Exploration: 100 clipped/secret reveal cases exactly equivalent; identical minimap pixels; off-screen impact culling.")
# Combat resource prewarm: actual native atlas cache, same pixels and no
# duplicated source images. Full budget is bounded before any decode.
from deepcells import vortex_combat_smooth as CS
jobs=list(CS.warm_jobs())
assert jobs and jobs[-1][1]<=CS.WARM_BUDGET
assert any("player_atac_" in name for name,_ in jobs)
assert any("archer_attack" in name for name,_ in jobs)
for name,_ in jobs:
    cells=SPR.strip(name,128)
    assert cells and cells[0].get_parent() is SPR.load(name)
    assert cells is SPR.strip(name,128)
# Actual impact zoom path: low tier uses exact native present, high tier
# reuses its scratch image on a repeated zoom and stays within the budget.
g.punch=.035;g._perf_level=2
CS.impact_zoom(g,g.screen,960,540)
reference=pygame.transform.scale(g.world,(960,540))
assert pygame.image.tobytes(g.screen,"RGB")==pygame.image.tobytes(reference,"RGB")
g._perf_level=0
CS.impact_zoom(g,g.screen,960,540)
hits=g._combat_zoom_cache.hits
CS.impact_zoom(g,g.screen,960,540)
assert g._combat_zoom_cache.hits==hits+1
assert g._combat_zoom_cache.bytes<=g._combat_zoom_cache.budget
g.punch=0.
print("Combat prewarm:",len(jobs),"atlases;",jobs[-1][1],"decoded bytes; bounded zoom scratch reuse.")
# Ensure a frame still accepts input and updates/draws without losing the world.
g.step(1/60)
assert g.running
pygame.quit()
print("Performance tests: memory budget, hysteresis, real world rendering and frame loop passed.")
