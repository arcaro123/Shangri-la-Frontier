"""Frame-cached boss art from approved transparent sprites. No physics changes."""
import math
from functools import lru_cache
import pygame
from . import sprites as SPR
ROLES=("idle","walk","windup","attack","flight","land","hurt","phase","death")
N=12
CELL={"dragon":(144,120),"king":(144,144)}
# World resolution; sprite is allowed to extend past the physical body.
SIZE={"dragon":(230,192),"king":(208,208)}
@lru_cache(maxsize=7)
def sheet(kind,phase,role):
    return pygame.image.load(str(SPR.ASSETS/"boss_motion"/f"{kind}_{phase}_{role}.png")).convert_alpha()
@lru_cache(maxsize=96)
def frame(kind,role,i,phase,face):
    i=max(0,min(N-1,int(i)));cw,ch=CELL[kind]
    src=sheet(kind,phase,role).subsurface(((i%4)*cw,(i//4)*ch,cw,ch))
    out=pygame.transform.scale(src,SIZE[kind])
    return pygame.transform.flip(out,True,False) if face<0 else out
def progress(v,d):return max(0,min(N-1,int((1-v/max(.001,d))*N)))
def state(b):
    if getattr(b,"_phase_change",0)>0:return "phase",progress(b._phase_change,.95)
    if b.tele>0:return "windup",progress(b.tele,getattr(b,"_tell_duration",b.tele))
    if b.swing>0:return "attack",progress(b.swing,.42)
    until=getattr(b,"_visual_cast_until",0.)
    if until>b.t:return "attack",progress(until-b.t,.38)
    land=getattr(b,"_visual_land_until",0.)
    if land>b.t:return "land",progress(land-b.t,.40)
    if b.flash>0:return "hurt",progress(b.flash,.12)
    if not b.awake:return "idle",int(b.t*9)%N
    if b.flying or not b.on_ground:return "flight",int(b.t*(15 if abs(b.vy)>180 else 10))%N
    if abs(b.vx)>15:return "walk",int(b.t*14)%N
    return "idle",int(b.t*10)%N
def draw(b,s,cam,kind):
    role,i=state(b);phase=b.phase()
    im=frame(kind,role,i,phase,b.face)
    x=b.cx-cam[0];bottom=b.y+b.h-cam[1]+1
    w,h=im.get_size()
    yy=bottom-h*(1-11/CELL[kind][1]) if kind=="dragon" else b.cy-cam[1]-h*.47
    # Large effect remains readable without changing combat bounds.
    s.blit(im,(round(x-w/2),round(yy)))
    col=((244,182,91),(255,114,82),(146,206,255))[phase-1] if kind=="dragon" else ((176,230,221),(249,132,165),(113,216,255))[phase-1]
    if b.tele>0:
        pygame.draw.line(s,col,(round(x-20),round(b.y-cam[1]-7)),(round(x+20),round(b.y-cam[1]-7)),2)
    if phase>=2 and role in ("phase","windup","attack"):
        for j in range(5+phase):
            a=b.t*(1.8+phase*.3)+j*math.tau/(5+phase)
            r=29+phase*6+5*math.sin(b.t*4+j)
            px=x+math.cos(a)*r;py=b.cy-cam[1]+math.sin(a)*r*.8
            pygame.draw.polygon(s,col,[(round(px),round(py-3)),(round(px+2),round(py)),(round(px),round(py+3)),(round(px-2),round(py))])
class Defeat:
    def __init__(self,b):
        self.kind="dragon" if type(b).__name__=="DragonBoss" else "king"
        self.cx,self.cy,self.bottom,self.face=b.cx,b.cy,b.y+b.h,b.face
        self.phase=b.phase();self.t=0.
    @property
    def dead(self):return self.t>1.8
    def update(self,dt,g):self.t+=dt
    def draw(self,s,cam):
        i=min(N-1,int(self.t*8))
        im=frame(self.kind,"death",i,self.phase,self.face)
        w,h=im.get_size();x=self.cx-cam[0]
        y=self.bottom-cam[1]-h*(1-11/CELL[self.kind][1]) if self.kind=="dragon" else self.cy-cam[1]-h*.47
        s.blit(im,(round(x-w/2),round(y)))
