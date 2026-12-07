"""M0: state-synchronised animation for the original supplied sheets and legacy enemies.
Rendering never changes combat timers, hitboxes, AI or RNG. All clocks use simulation time.
"""
import math
from . import sprites as SPR
from .animation_timing import ATTACKS,role_for,frame_for,FPS
from .archer_pose_timing import archer_pose,RELEASE_TIME
LEGACY={
    # existing strip, idle cycle, walk cycle, anticipation, action, recovery
    "Orc":("orc",(0,),(0,1),2,3,2),
    "Lizard":("lizard",(0,),(0,1),2,3,2),
    "Wolf":("wolf",(2,),(0,1),3,4,2),
    "Myconid":("myconid",(0,),(0,1),2,3,0),
    "Eye":("eye",(0,1,2),(0,1,2),3,3,1),
    "Imp":("imp",(0,1,2),(0,1,2),3,3,1),
    "Ghost":("ghost",(0,1),(0,1),2,2,1),
    "DarkElf":("darkelf",(0,),(1,2),3,3,0),
}
RANGED=("Archer","Mage","DarkElf","Imp")
LOCOMOTION=("idle","walk","chase","return","drift","patrol")
# Contact boundaries refer to the authored sprites, not to an arbitrary FPS.
CONTACT={"archer":4,"mage":6,"knight":6,"golem":6,"ogre":6,"minotaur":6,
         "skeleton":6,"spider":6,"bat":6,"slime":6}
ACTIVE={"knight":.2,"skeleton":.16,"golem":.35,"ogre":.24,
        "spider":.45,"bat":.6,"minotaur":1.3}
def clamp(v):return max(0.,min(1.,v))

def track(e):
    state=e.state;stamp=getattr(e,"_m0_state",None)
    if stamp is None or stamp[0]!=state or e.t<stamp[1]:
        prev=stamp[0] if stamp else None
        duration=max(.01,float(getattr(e,"st",0)))
        if state=="windup":duration=max(duration,getattr(e,"_windup_length",duration))
        e._m0_state=(state,e.t,duration,prev)
        # Keep phase information when a spell is released at the same tick
        # that the AI returns to idle.
    return e._m0_state

def progress(e,default):
    st,at,duration,prev=track(e)
    # Use the actual remaining state timer when present, and simulation elapsed
    # when an airborne state has no timed duration.
    if getattr(e,"st",0)>0 and duration>.011:
        return clamp(1-e.st/duration)
    return clamp((e.t-at)/max(.01,default))

def fired(e):
    e._m0_fired=e.t
    e._m0_shot_face=e.face
    e._pixel_release_until=e.t+RELEASE_TIME

def release(e):
    start=getattr(e,"_m0_fired",-1e9)
    elapsed=e.t-start
    return elapsed if 0<=elapsed<RELEASE_TIME and e.state=="idle" else None

def facing(e,role):
    return getattr(e,"_m0_shot_face",e.face) if role=="attack" and release(e) is not None else e.face

def sample(e,name,clips):
    state,at,duration,prev=track(e)
    elapsed=max(0.,e.t-at)
    role=role_for(e,name)
    # A cancelled windup cannot masquerade as an actual shot.
    shot=release(e)
    hurt=(getattr(e,"flash",0)>0 or getattr(e,"_pixel_hurt_until",0)>e.t) and (state not in ATTACKS or getattr(e,"stun",0)>0)
    if state=="bones":
        n=clips["death"];gone=max(0.,3.5-e.st)
        # Recover to a standing pose in the final portion of the revival timer.
        q=clamp(gone/.75) if e.st>.55 else clamp(e.st/.55)
        return "death",min(n-1,int(q*n))
    if hurt:
        n=clips["hurt"]
        until=getattr(e,"_pixel_hurt_until",0.)
        age=max(0.,.28-(until-e.t)) if until>e.t else max(0.,.12-e.flash)
        return "hurt",min(n-1,int(clamp(age/.28)*n))
    if name=="archer":
        idx=archer_pose(state,progress(e,.55),shot,clips["attack"])
        if idx is not None:return "attack",idx
    if shot is not None:
        n=clips["attack"];cut=min(n-1,CONTACT.get(name,n//2))
        return "attack",min(n-1,cut+int(shot/.42*(n-cut)))
    if state=="windup" and role=="attack":
        n=clips["attack"];cut=min(n-1,CONTACT.get(name,n//2))
        return role,min(cut-1,int(progress(e,.55)*cut))
    if state=="recover" and name!="slime":
        role="special" if name=="ogre" and prev=="land_attack" and "special" in clips else "attack"
        n=clips[role];start=max(0,n-4)
        return role,min(n-1,start+int(progress(e,.45)*(n-start)))
    if state in ATTACKS and role=="attack":
        n=clips["attack"];cut=min(n-1,CONTACT.get(name,n//2))
        # Reserve the final quarter for the actual recovery state.
        end=n if name in ("bat","spider","minotaur") else max(cut+1,n-3)
        return role,min(end-1,cut+int(progress(e,ACTIVE.get(name,.4))*(end-cut)))
    if role=="special":
        n=clips.get(role,0)
        if n:return role,frame_for(role,state,elapsed,n,name,e.st)
    if state in LOCOMOTION and (abs(e.vx)>6 or (e.flying and math.hypot(e.vx,e.vy)>6)):
        role="walk";n=clips[role]
        phase=getattr(e,"_walk_phase",None)
        if e.flying or phase is None:phase=(e.t*(1.55 if e.flying else 1.05))%1.
        # Avoid long neutral first/last frames freezing a walk.
        return role,1+min(max(0,n-3),int((phase%1.)*max(1,n-2))) if n>3 else int(phase*n)%n
    if role in ("attack","hurt"):
        # Old release flag may have been left by previous version. Use idle
        # unless an explicit new shot or active state justifies attack frames.
        role="idle"
    n=clips.get(role,clips["idle"])
    if role not in clips:role="idle"
    return role,frame_for(role,state,e.t if role in ("idle","walk") else elapsed,n,name,e.st)

# The two goblin atlases contain actual hurt and death frames, unlike
# the eight short legacy strips. Use all their original authored rows.
GOBLIN={"Walker":("goblin_red",58),"Charger":("goblin_orange",74)}
def goblin_pose(e):
    state=e.state;q=progress(e,.42)
    if getattr(e,"flash",0)>0 or getattr(e,"_pixel_hurt_until",0)>e.t or e.stun>0:
        age=max(0.,.28-(getattr(e,"_pixel_hurt_until",e.t)-e.t))
        return 3,min(1,int(clamp(age/.28)*2))
    if state=="dizzy":return 3,1
    if state=="windup":return 2,min(1,int(q*2))
    if state=="charge":return 1,int(e.t*18)%6
    if state=="attack":return 2,2+min(2,int(q*3))
    if state=="recover":return 2,5 if q<.55 else 0
    if abs(e.vx)>6:
        return 1,int((getattr(e,"_walk_phase",e.t*1.1)%1)*6)
    return 0,int(e.t*6)%6
def draw_goblin(e,s,cam):
    name,h=GOBLIN[type(e).__name__]
    row,col=goblin_pose(e)
    SPR.goblin(name,h).draw(s,cam,row,col,e.face,e.cx,e.y+e.h+1,"white" if e.flash>0 else None)
    if e.state=="dizzy":
        import pygame
        for i in range(3):
            a=e.t*6+i*2.1
            pygame.draw.circle(s,(255,240,120),(round(e.cx-cam[0]+math.cos(a)*16),round(e.y-cam[1]-4+math.sin(a)*4)),3)

def legacy_pose(e):
    name,idle,walk,prepare,action,recover=LEGACY[type(e).__name__]
    state,at,duration,prev=track(e)
    q=progress(e,.42)
    if getattr(e,"flash",0)>0 or getattr(e,"_pixel_hurt_until",0)>e.t or getattr(e,"stun",0)>0:
        role="hurt";idx=idle[0]
    elif state=="windup":role="windup";idx=prepare if q>.22 else idle[0]
    elif state in ATTACKS or release(e) is not None:role="attack";idx=action
    elif state=="recover":role="recover";idx=recover if q<.55 else idle[0]
    elif abs(e.vx)>6 or e.flying:role="walk";idx=walk[int(e.t*9)%len(walk)]
    else:role="idle";idx=idle[int(e.t*5)%len(idle)]
    return name,role,idx,q

def draw_legacy(e,s,cam):
    # The eight legacy species have no dedicated full sheets in the upload.
    # Preserve their exact existing art; add continuous anticipation/recovery
    # transforms and a distinct hurt pose, without claiming new drawn frames.
    from .entities import blit_strip
    import pygame
    name,role,idx,q=legacy_pose(e)
    old=SPR.ANIM[:]
    try:
        ox,oy,lean,sx,sy=old;face=e.face
        if role=="windup":
            z=math.sin(q*math.pi/2);lean=face*(2+8*z);sx*=1+.045*z;sy*=1-.09*z
        elif role=="attack":
            z=math.sin(math.pi*max(.12,q));lean=-face*(4+6*z);sx*=1+.055*z;sy*=1+.035*z
        elif role=="recover":
            lean=face*4*(1-q);sy*=1-.055*(1-q)
        elif role=="hurt":lean=-face*9;sy*=.93
        elif e.flying:
            oy+=math.sin(e.t*9)*1.5
        SPR.ANIM[:]=[ox,oy,lean,sx,sy]
        bottom=e.y+e.h+1
        if name=="eye":bottom=e.cy+18
        elif name=="imp":bottom=e.cy+24
        elif name=="ghost":bottom=e.y+e.h+14+math.sin(e.t*3)*3
        alpha=255 if name!="ghost" or e.vulnerable() else 110
        blit_strip(s,cam,name,idx,e.face,e.cx,bottom,"white" if role=="hurt" and e.flash>0 else None,alpha=alpha)
        if name in ("eye","imp","ghost"):
            c={"eye":(190,110,255),"imp":(255,120,40),"ghost":(120,160,255)}[name]
            SPR.glow(s,e.cx-cam[0],e.cy-cam[1],c,26 if name=="eye" else 36,.22)
    finally:SPR.ANIM[:]=old

class LegacyDefeat:
    """Short non-graphic defeat and dissolve using the original legacy pose."""
    def __init__(self,e):
        self.name,self.role,self.idx,_=legacy_pose(e)
        self.cx=e.cx;self.bottom=e.y+e.h+1;self.face=e.face
        self.k=e.spr_k;self.t=0.
    @property
    def dead(self):return self.t>1.10
    def update(self,dt,g):self.t+=dt
    def draw(self,s,cam):
        from .entities import STRIP
        import pygame
        fw,ox=STRIP[self.name]
        fr=SPR.strip(self.name+".png",fw)[self.idx]
        if self.face<0:fr=SPR.variant(fr,"flip")
        q=clamp(self.t/.65);fr=SPR.scaled(fr,max(.3,self.k*(1-.18*q)))
        im=pygame.transform.rotate(fr,round(-self.face*70*q/5)*5)
        if self.t>.65:im=SPR.fade(im,round(255*clamp((1.1-self.t)/.45)))
        s.blit(im,(round(self.cx-cam[0]-im.get_width()/2),round(self.bottom-cam[1]-im.get_height())))
