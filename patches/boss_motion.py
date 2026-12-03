"""Frame-cached boss art from approved transparent sprites. No physics changes."""
import math
from functools import lru_cache
import pygame
from . import sprites as SPR
ROLES=("idle","idle_alt","walk","windup","attack","attack_alt","flight","land","recover","hurt","phase","death")
N=24
CELL={"dragon":(144,120),"king":(144,144)}
# World resolution; sprite is allowed to extend past the physical body.
SIZE={"dragon":(230,192),"king":(208,208)}
@lru_cache(maxsize=6)
def sheet(kind,phase,role):
    return pygame.image.load(str(SPR.ASSETS/"boss_motion"/f"{kind}_{phase}_{role}.png")).convert_alpha()
@lru_cache(maxsize=120)
def frame(kind,role,i,phase,face):
    i=max(0,min(N-1,int(i)));cw,ch=CELL[kind]
    src=sheet(kind,phase,role).subsurface(((i%4)*cw,(i//4)*ch,cw,ch))
    out=pygame.transform.scale(src,SIZE[kind])
    return pygame.transform.flip(out,True,False) if face<0 else out
def progress(v,d):return max(0,min(N-1,int((1-v/max(.001,d))*N)))
def state(b):
    # All time is simulation time; pause or repeated drawing cannot advance poses.
    t=b.t
    old=getattr(b,"_flow_sample",None)
    if old is not None and old[0]==t:return old[1]
    alt=getattr(b,"_flow_variant",0)
    cast=getattr(b,"_visual_cast_until",0.)
    land=getattr(b,"_visual_land_until",0.)
    if getattr(b,"_phase_change",0)>0:
        role="phase";i=progress(b._phase_change,.95)
    elif b.tele>0:
        role="windup"
        # Capture the timer's actual initial duration, even in short combo tells.
        last=getattr(b,"_flow_tele",0.)
        if b.tele>last+.001 or getattr(b,"_flow_role","")!="windup":
            b._flow_tele_max=max(b.tele,getattr(b,"_tell_duration",b.tele))
        i=progress(b.tele,getattr(b,"_flow_tele_max",b.tele))
    elif b.swing>0 or cast>t:
        role="attack_alt" if alt else "attack"
        remaining=max(b.swing,cast-t)
        last=getattr(b,"_flow_attack",0.)
        if remaining>last+.001 or getattr(b,"_flow_role","")!=role:b._flow_attack_max=max(.01,remaining)
        i=progress(remaining,getattr(b,"_flow_attack_max",remaining))
        b._flow_recover_until=t+.32
        b._flow_attack=remaining
    elif land>t:
        role="land";i=progress(land-t,.40)
        b._flow_recover_until=t+.28
    elif b.flash>0:
        role="hurt";i=progress(b.flash,.12)
    elif getattr(b,"_flow_recover_until",0.)>t:
        role="recover";i=progress(b._flow_recover_until-t,.32)
    else:
        moving=abs(b.vx)>15
        airborne=b.flying or not b.on_ground
        if not b.awake:role="idle"
        elif airborne and (abs(b.vx)>40 or abs(b.vy)>55 or not b.flying):role="flight"
        elif moving and not airborne:role="walk"
        else:
            cycle=int(t/3.6)
            role="idle_alt" if cycle%3==1 else "idle"
        # Continuous integrated oscillator: no restarting every second.
        last_t=getattr(b,"_flow_clock_t",t)
        dt=max(0.,min(.1,t-last_t))
        rate= (1.15+min(.8,abs(b.vx)/400)) if role=="walk" else (1.15+min(.7,abs(b.vy)/500)) if role=="flight" else (.64+.12*math.sin(t*1.7)+.09*math.sin(t*.53+1.))
        clock=getattr(b,"_flow_clock",0.)+dt*rate
        b._flow_clock=clock
        i=int(clock*N)%N
    b._flow_clock_t=t
    b._flow_tele=b.tele
    if role not in ("attack","attack_alt"):b._flow_attack=0.
    b._flow_role=role
    b._flow_sample=(t,(role,i))
    return role,i

def smooth_draw(b,s,im,x,y,role,phase):
    # A short, bounded transition between pose groups. Preserve pixel edges
    # and avoid blending across orientation or phase changes.
    t=b.t;key=(role,phase,b.face)
    prev=getattr(b,"_flow_draw_key",None)
    if prev!=key:
        b._flow_from=getattr(b,"_flow_last_image",None) if prev and prev[1:]==key[1:] else None
        b._flow_change_t=t
        b._flow_draw_key=key
    old=getattr(b,"_flow_from",None)
    k=min(1.,max(0.,(t-getattr(b,"_flow_change_t",t))/.10))
    if old is not None and k<1.:
        k=k*k*(3-2*k)
        # Keep the transition brief and never mutate cached atlas frames.
        a=old.copy();a.set_alpha(round(255*(1-k)))
        s.blit(a,(x,y))
        a=im.copy();a.set_alpha(round(255*k));s.blit(a,(x,y))
    else:
        b._flow_from=None;s.blit(im,(x,y))
    b._flow_last_image=im

def draw(b,s,cam,kind):
    role,i=state(b);phase=b.phase()
    im=frame(kind,role,i,phase,b.face)
    x=b.cx-cam[0];bottom=b.y+b.h-cam[1]+1
    w,h=im.get_size()
    yy=bottom-h*(1-11/CELL[kind][1]) if kind=="dragon" else b.cy-cam[1]-h*.47
    # Large effect remains readable without changing combat bounds.
    smooth_draw(b,s,im,round(x-w/2),round(yy),role,phase)
    col=((244,182,91),(255,114,82),(146,206,255))[phase-1] if kind=="dragon" else ((176,230,221),(249,132,165),(113,216,255))[phase-1]
    if b.tele>0:
        pygame.draw.line(s,col,(round(x-20),round(b.y-cam[1]-7)),(round(x+20),round(b.y-cam[1]-7)),2)
    if phase>=2 and role in ("phase","windup","attack","attack_alt"):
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
        i=min(N-1,int(self.t*N/1.45))
        im=frame(self.kind,"death",i,self.phase,self.face)
        w,h=im.get_size();x=self.cx-cam[0]
        y=self.bottom-cam[1]-h*(1-11/CELL[self.kind][1]) if self.kind=="dragon" else self.cy-cam[1]-h*.47
        s.blit(im,(round(x-w/2),round(y)))
