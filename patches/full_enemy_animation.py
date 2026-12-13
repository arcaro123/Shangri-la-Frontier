"""Complete animation routing: display-only; keep physics, enemy identities and save IDs.
All full sheets used here already exist in the original game package.
"""
import math
from functools import lru_cache
import pygame
from . import sprites as SPR,pixel_enemies as PX,enemy_animation_upgrade as AU
BOSS_SHEETS={"CapitaBoss":"ogre","GolemBoss":"golem","SpiderQueen":"spider",
             "BlackKnight":"knight","ArchMage":"mage","GhostBoss":"mage"}
# Guardians keep distinct material colors rather than appearing as enlarged
# ordinary creatures. Alpha, frame anchor and dimensions stay identical.
MATERIAL={"CapitaBoss":(244,220,192),"GolemBoss":(206,190,239),
          "SpiderQueen":(211,238,181),"BlackKnight":(140,145,163),
          "ArchMage":(225,200,255),"GhostBoss":(176,216,255)}
def clamp(q):return max(0.,min(.999999,q))
def index(n,q):return min(n-1,int(clamp(q)*n))
def pulse(e):
    e._full_action_at=e.t
def observe_boss(e,before,old_script,old_swing,old_alpha):
    if e.tele>before+1e-5 or (before<=0<e.tele):
        e._full_tell=max(.01,e.tele)
    if e.tele<=0 and before>0 and old_script is not None and e.script is not None:
        pulse(e)
    if e.swing>old_swing+1e-5:pulse(e)
    if getattr(e,"alpha",255)!=old_alpha:e._full_fade_in=getattr(e,"alpha",255)>old_alpha

def boss_pose(e,name):
    clips=PX.INDEX[name];n=clips["attack"];cut=max(1,min(n-1,AU.CONTACT.get(name,n//2)))
    state,at,duration,prev=AU.track(e)
    age=max(0.,e.t-at)
    # The boss scripts use tele/swing, not the normal enemy state machine.
    # Special arena warnings also have a real timer in the existing engine.
    warning=getattr(e,"_special",None) or {}
    tele=max(e.tele,warning.get("warning",0.))
    if name=="mage" and getattr(e,"alpha",255)<255:
        half=clips["special"]//2
        q=getattr(e,"alpha",255)/255.
        if getattr(e,"_full_fade_in",False):return "special",half+index(clips["special"]-half,q)
        return "special",index(half,1-q)
    ogre_special=name=="ogre" and (state in ("leap","land_attack") or state=="windup" and getattr(e,"ogre_action",None)=="slam")
    if ogre_special:
        sn=clips["special"]
        if state=="windup":return "special",index(4,1-e.tele/max(.01,getattr(e,"_full_tell",e.tele)))
        if state=="leap":return "special",4+index(max(1,sn-8),age/.7)
        return "special",sn-4+index(4,age/.6)
    if tele>0:
        total=max(.01,getattr(e,"_full_tell",tele),warning.get("pulse",0.),tele)
        return "attack",index(cut,1-tele/total)
    hurt_until=getattr(e,"_pixel_hurt_until",0.)
    if hurt_until>e.t and e.swing<=0 and state not in ("charge","leap","land_attack"):
        return "hurt",index(clips["hurt"],1-(hurt_until-e.t)/.28)
    if state=="dizzy":return "hurt",min(clips["hurt"]-1,int(age*14))
    action_age=e.t-getattr(e,"_full_action_at",-100.)
    if name=="spider" and e.script is not None and not e.on_ground:
        return "attack",cut+index(n-cut,max(0.,min(1.,.5-e.vy/1500.)))
    if state=="charge":return "attack",cut+index(n-cut,(age/.8)%1.)
    if e.swing>0 or 0<=action_age<.45:
        return "attack",cut+index(n-cut,max(0.,action_age)/.45)
    if abs(e.vx)>6 or e.flying and abs(e.vy)>6:
        return "walk",int(e.t*12)%clips["walk"]
    return "idle",int(e.t*7)%clips["idle"]

@lru_cache(maxsize=180)
def material_frame(kind,name,role,idx,face,height):
    im,ax,ay,k=PX.frame(name,role,idx,face,height)
    result=im.copy()
    result.fill(MATERIAL[kind]+(255,),special_flags=pygame.BLEND_RGBA_MULT)
    return result,ax,ay,k

def draw_pose(kind,name,role,idx,face,cx,bottom,height,s,cam,alpha=255):
    fr,ax,ay,_=material_frame(kind,name,role,idx,face,height)
    if alpha<255:fr=SPR.fade(fr,alpha)
    s.blit(fr,(round(cx-cam[0]-ax),round(bottom-cam[1]-ay)))

def draw_boss(e,s,cam):
    kind=type(e).__name__;name=BOSS_SHEETS[kind]
    role,idx=boss_pose(e,name)
    draw_pose(kind,name,role,idx,e.face,e.cx,e.y+e.h+1,e.h,s,cam,getattr(e,"alpha",255))
    if kind=="GhostBoss":
        SPR.glow(s,e.cx-cam[0],e.cy-cam[1],(120,160,255),80,.24*getattr(e,"alpha",255)/255)
    if kind=="ArchMage" and e.tele>0:
        SPR.glow(s,e.cx-cam[0]+e.face*26,e.y-cam[1]+6,(190,120,255),60,.55)
    if e.state=="dizzy":
        for i in range(3):
            a=e.t*6+i*2.1
            pygame.draw.circle(s,(255,240,120),(round(e.cx-cam[0]+math.cos(a)*24),round(e.y-cam[1]+4+math.sin(a)*6)),3)

def install():
    from . import entities as E,bosses as B
    # Update the same shared mapping used for actual defeat objects and field
    # previews, rather than only overriding the live drawing.
    PX.SPECIES.update(BOSS_SHEETS)
    old_ai=B.Boss.ai
    def ai(e,dt,g):
        before,script,swing,alpha=e.tele,e.script,e.swing,getattr(e,"alpha",255)
        old_ai(e,dt,g)
        if type(e).__name__ in BOSS_SHEETS:observe_boss(e,before,script,swing,alpha)
    B.Boss.ai=ai
    old_shoot=B.Boss.shoot
    def shoot(e,*a,**kw):
        result=old_shoot(e,*a,**kw)
        if type(e).__name__ in BOSS_SHEETS:pulse(e)
        return result
    B.Boss.shoot=shoot
    old_update=E.Enemy.update
    def update(e,dt,g):
        x,y=e.cx,e.cy
        result=old_update(e,dt,g)
        if not e.dead and not e.boss:
            distance=math.hypot(e.cx-x,e.cy-y) if e.flying else abs(e.cx-x)
            if distance>.01 and distance<120:
                stride=max(28.,min(94.,e.h*.92))
                e._full_walk=(getattr(e,"_full_walk",0.)+distance/stride)%1.
        return result
    E.Enemy.update=update
    old_sample=AU.sample
    def sample(e,name,clips):
        role,idx=old_sample(e,name,clips)
        if e.state=="stagger" and "hurt" in clips:
            return "hurt",index(clips["hurt"],AU.progress(e,.6))
        if role=="walk" and e.state in AU.LOCOMOTION:
            return role,index(clips[role],getattr(e,"_full_walk",e.t*1.1)%1.)
        # Timed hurt clips must advance on the simulation clock, even when
        # an enemy has stopped moving. Keep active attack tells visible.
        if role=="hurt":
            until=getattr(e,"_pixel_hurt_until",0.)
            if until>e.t:return role,index(clips[role],1-(until-e.t)/.28)
        return role,idx
    AU.sample=sample
    old_init=PX.PixelDeath.__init__;old_draw=PX.PixelDeath.draw
    def init(self,e,name):
        old_init(self,e,name)
        self._full_boss_material=type(e).__name__ if type(e).__name__ in BOSS_SHEETS else None
    def draw(self,s,cam):
        kind=getattr(self,"_full_boss_material",None)
        if kind is None:return old_draw(self,s,cam)
        n=PX.INDEX[self.name]["death"];duration=n/PX.FPS["death"]
        idx=min(n-1,int(self.t*PX.FPS["death"]))
        alpha=max(0,min(255,int((duration+.5-self.t)*510)))
        draw_pose(kind,self.name,"death",idx,self.face,self.cx,self.bottom,self.h,s,cam,alpha)
    PX.PixelDeath.__init__=init;PX.PixelDeath.draw=draw
