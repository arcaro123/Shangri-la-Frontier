"""Bounded local platform navigation and social behaviour for fictional enemies.
Uses the actual game's swept collision routine to evaluate legal landings.
Never changes player controls, damage, or boss scripts.
"""
import math
from copy import copy
from .settings import TILE,GRAVITY,MAX_FALL
LOCO=frozenset(("idle","chase","return","drift"))
GOBLINS=frozenset(("Walker","Archer","Charger","Skeleton","Minotaur"))
def sign(x):return 1 if x>=0 else -1
def feet(e):return e.y+e.h
def allies(g,e,rx=420,ry=130):
    from . import vortex_neighbors as VN
    source=getattr(g,"_enemy_ai_active",getattr(g,"enemies",()))
    return [o for o in VN.candidates(g,e,rx,ry,source)
            if o is not e and not o.dead and not o.boss and type(o).__name__ in GOBLINS
            and abs(o.cx-e.cx)<=rx and abs(o.cy-e.cy)<=ry]
def visible(e,g):
    p=g.player
    return (not getattr(p,"dead",False) and getattr(e,"blind",0)<=0
            and abs(p.cx-e.cx)<480 and abs(p.cy-e.cy)<240
            and g.room.line_clear(e.cx,e.cy,p.cx,p.cy))
def supported(room,e):
    fy=int((feet(e)+2)//TILE)
    xs=range(math.floor((e.x+2)/TILE),math.floor((e.x+e.w-2)/TILE)+1)
    return any(room.tile(x,fy) in ("#","=") for x in xs) and not any(room.tile(x,fy)=="S" or room.tile(x,fy-1)=="S" for x in xs)
def platform(room,e):
    fy=round(feet(e)/TILE)
    if abs(feet(e)-fy*TILE)>2:return False
    xs=range(math.floor((e.x+2)/TILE),math.floor((e.x+e.w-2)/TILE)+1)
    tiles=[room.tile(x,fy) for x in xs]
    return "=" in tiles and "#" not in tiles
def trial(e,room,vx,vy,drop=False):
    """Simulate a short candidate on a copy; reject risky or blocked landings."""
    ghost=copy(e);ghost.vx=vx;ghost.vy=vy;ghost.on_ground=False
    start=feet(e);air=False;elapsed=0.
    for i in range(24):
        dt=.05;elapsed+=dt
        ghost.vx=vx
        ghost.vy=min(MAX_FALL,ghost.vy+GRAVITY*dt)
        ghost.move(dt,room,drop=drop and feet(ghost)<start+3)
        if ghost.hit_wall:
            vx=0.
        air=air or not ghost.on_ground
        if feet(ghost)>start+160:return None
        if air and ghost.on_ground:
            if supported(room,ghost) and abs(ghost.cx-e.cx)+abs(feet(ghost)-start)>20:
                return ghost.cx,ghost.cy,elapsed
            return None
        if not air and i>=8:return None
    return None
def plan(e,room,tx,ty):
    d=sign(tx-e.cx)
    base=math.hypot(tx-e.cx,(ty-e.cy)*1.25)
    heavy=e.h>=100
    speed=155 if heavy else 195
    jump=-590 if heavy else -650
    # Try a directed jump, a vertical jump and a safe descent. No teleport.
    candidates=[(d*speed,jump,False),(d*speed*.55,jump,False),(0.,jump,False)]
    if ty-e.cy>24:
        candidates.insert(0,(d*speed,0.,False))
        if platform(room,e):
            candidates.insert(0,(0.,0.,True))
            candidates.insert(1,(d*speed*.55,0.,True))
    best=None;score=base-18
    for vx,vy,drop in candidates:
        result=trial(e,room,vx,vy,drop)
        if result is None:continue
        x,y,duration=result
        # Avoid a lower landing when pursuing a higher target.
        if ty<e.cy-36 and y>e.cy+12:continue
        cost=math.hypot(tx-x,(ty-y)*1.25)+duration*9
        if cost<score:
            score=cost;best=(vx,vy,drop)
    return best
def launch(e,choice):
    vx,vy,drop=choice
    e._pursuit_motion=(vx,feet(e),drop)
    e._pursuit_air=False
    e._pursuit_elapsed=0.
    e.vx,e.vy=vx,vy
    if vx:e.face=sign(vx)
    e.on_ground=False
    e.jump_cd=max(e.jump_cd,.85)
def motion(e,dt):
    data=getattr(e,"_pursuit_motion",None)
    if not data:return False
    vx,start,drop=data
    e._pursuit_elapsed+=dt
    if not e.on_ground:e._pursuit_air=True
    if (e.on_ground and e._pursuit_air and e._pursuit_elapsed>.09) or e._pursuit_elapsed>1.5:
        e._pursuit_motion=None;e._pursuit_drop=False
        return False
    if e.hit_wall:vx=0.
    e.vx=vx
    e._pursuit_motion=(vx,start,drop)
    e._pursuit_drop=drop and feet(e)<start+3
    return True
def go(e,g,tx,ty,speed,dt,force=False):
    room=g.room;dx=tx-e.cx;dy=ty-e.cy
    if abs(dx)<15 and abs(dy)<30:
        if force:e.vx=0.
        return force
    direction=sign(dx)
    safe=e.safe_step(room,direction)
    need=abs(dy)>36 or (not safe and abs(dx)>40)
    if (need and e.on_ground and e.jump_cd<=0 and e.t>=getattr(e,"_next_path",0.)
            and getattr(g,"_pursuit_budget",3)>0):
        e._next_path=e.t+.42
        g._pursuit_budget=getattr(g,"_pursuit_budget",3)-1
        choice=plan(e,room,tx,ty)
        if choice is not None:
            launch(e,choice);e._pursuit_drop=choice[2]
            return True
    if not force:return False
    e.face=direction
    e.vx=direction*speed if safe and abs(dx)>15 else 0.
    return True
def style(e):
    if hasattr(e,"_social_style"):return e._social_style
    # Per-enemy deterministic personality, so not every goblin retreats.
    key=str(e.key)+type(e).__name__
    return ("bold","heal","rally","heal")[sum(map(ord,key))%4]
def begin_retreat(e,g):
    mode=style(e)
    if mode=="bold" or e.hp>e.max_hp*.30 or getattr(e,"_retreat_used",False):return False
    e._retreat_used=True;e._tactic="retreat";e._tactic_time=0.
    e._retreat_hp=e.hp;e._retreat_style=mode
    e._retreat_dir=-sign(g.player.cx-e.cx)
    e._rally_target=None;e.cool=max(e.cool,.5)
    if mode=="rally":
        candidates=[o for o in allies(g,e) if o.state in LOCO and o.hp>o.max_hp*.40
                    and 85<abs(o.cx-e.cx)<420 and abs(o.cy-e.cy)<130
                    and g.room.line_clear(e.cx,e.cy,o.cx,o.cy)]
        if candidates:e._rally_target=min(candidates,key=lambda o:math.hypot(o.cx-e.cx,o.cy-e.cy))
    return True
def finish(e):
    e._tactic=None;e._rally_target=None;e.cool=max(e.cool,.45)
def social(e,g,dt,sees):
    p=g.player
    if type(e).__name__ not in GOBLINS:return False
    tactic=getattr(e,"_tactic",None)
    if tactic is None and sees and e.on_ground and begin_retreat(e,g):
        tactic="retreat"
    if tactic in ("retreat","heal"):
        e._tactic_time+=dt
        distance=math.hypot(p.cx-e.cx,p.cy-e.cy)
        if e._tactic_time>5.0:
            finish(e);return False
        if e.hp<e._retreat_hp-.01:
            # Damage interrupts a recovery; it does not reset the one-use limit.
            if tactic=="heal":
                finish(e);return False
            e._retreat_hp=e.hp
        if tactic=="heal":
            e.vx=0.
            if distance<110 or not e.on_ground:
                finish(e);return False
            e._heal_elapsed+=dt
            if e._heal_elapsed>=1.35:
                e.hp=min(e.max_hp*.58,e.hp+e.max_hp*.28)
                finish(e)
                if hasattr(g,"burst"):g.burst(e.cx,e.cy,(111,216,157),5,65,2,-45,.35)
            return True
        target=getattr(e,"_rally_target",None)
        if target is not None and not target.dead:
            if abs(target.cx-e.cx)<85 and abs(target.cy-e.cy)<65 and g.room.line_clear(e.cx,e.cy,target.cx,target.cy):
                recruited=0
                for ally in sorted(allies(g,e,150,75),key=lambda o:abs(o.cx-e.cx)):
                    if recruited>=2:break
                    if ally.state not in LOCO or getattr(ally,"_tactic",None) or abs(ally.cx-e.cx)>150 or abs(ally.cy-e.cy)>75:continue
                    if not g.room.line_clear(e.cx,e.cy,ally.cx,ally.cy):continue
                    ally._rally_leader=e;ally._rally_until=ally.t+5.
                    ally.cool=max(ally.cool,.35);recruited+=1
                e._rally_until=e.t+5.
                finish(e)
                return True
            return go(e,g,target.cx,target.cy,145,dt,True)
        if e._retreat_style=="heal" and e.on_ground and distance>=165:
            e._tactic="heal";e._heal_elapsed=0.;e._retreat_hp=e.hp;e.vx=0.;return True
        if sees:e._retreat_dir=-sign(p.cx-e.cx)
        away=e._retreat_dir
        if not sees and distance>=110 and e.on_ground and e._retreat_style=="heal":
            e._tactic="heal";e._heal_elapsed=0.;e._retreat_hp=e.hp;e.vx=0.;return True
        return go(e,g,e.cx+away*170,e.cy,150,dt,True)
    leader=getattr(e,"_rally_leader",None)
    if leader is not None:
        if leader.dead or e.t>=getattr(e,"_rally_until",0.) or sees:
            e._rally_leader=None
        elif g.room.line_clear(e.cx,e.cy,leader.cx,leader.cy):
            if abs(leader.cx-e.cx)>70 or abs(leader.cy-e.cy)>40:
                return go(e,g,leader.cx,leader.cy,125,dt,True)
            e.vx=0.;return True
        else:e._rally_leader=None
    return False
def update(e,g,dt):
    if e.boss:return False
    if e.stun>0:
        e._pursuit_motion=None;e._pursuit_drop=False
        if getattr(e,"_tactic",None)=="heal":finish(e)
        return False
    if e.state not in LOCO:
        e._pursuit_motion=None;e._pursuit_drop=False
        return False
    if motion(e,dt):return True
    e._pursuit_drop=False
    p=g.player;sees=visible(e,g)
    if sees:
        first=e.alert_t<=0
        e.last_seen=(p.cx,p.cy)
        e.alert_t=max(e.alert_t,3.)
        if first and hasattr(g,'alert_nearby'):g.alert_nearby(e)
    if not e.flying and social(e,g,dt,sees):return True
    if e.flying:
        # Swoops already in progress may finish; no tracking a hidden player.
        if type(e).__name__=="Imp" and not sees:
            e.vx=max(-85,min(85,(e.home[0]-e.cx)*1.5))
            e.vy=max(-85,min(85,(e.home[1]-e.cy)*1.5));return True
        if type(e).__name__=="Flyer" and e.state=="idle" and sees and math.hypot(p.cx-e.cx,p.cy-e.cy)>250:
            e.vx=max(-150,min(150,(p.cx-e.cx)*1.3));e.vy=max(-130,min(130,(p.cy-e.cy-30)*1.3))
            return True
        return False
    if not sees:return False
    goal_y=p.y+p.h-e.h/2 if hasattr(p,"y") and hasattr(p,"h") else p.cy
    dx=p.cx-e.cx;dy=goal_y-e.cy
    if not e.on_ground:return False
    # Keep ranged units' existing firing/spacing on the same elevation.
    if type(e).__name__ in ("Archer","Mage") and abs(dy)<95:return False
    if go(e,g,p.cx,goal_y,135,dt):return True
    name=type(e).__name__
    reach={"Charger":420 if e.cool<=0 else 175,"Ogre":360,"Golem":420,"Knight":340}.get(name,999)
    if abs(dx)>reach and abs(dy)<95 and e.safe_step(g.room,sign(dx)):
        e.face=sign(dx)
        if hasattr(e,"dirx"):e.dirx=e.face
        e.vx=e.face*(72 if e.h>=100 else 110)
        return True
    return False
def indicator(e,s,cam):
    if e.boss:return
    t=getattr(e,"_tactic",None)
    if t not in ("retreat","heal") and not getattr(e,"_rally_leader",None):return
    import pygame
    x=int(e.cx-cam[0]);y=int(e.y-cam[1]-11)
    if t=="heal":
        pygame.draw.rect(s,(24,37,29),(x-7,y-7,14,14))
        pygame.draw.line(s,(124,219,161),(x-4,y),(x+4,y),2)
        pygame.draw.line(s,(124,219,161),(x,y-4),(x,y+4),2)
    elif t=="retreat":
        pygame.draw.polygon(s,(211,185,118),[(x-5,y-3),(x+5,y-3),(x,y+4)])
    else:
        pygame.draw.circle(s,(211,185,118),(x,y),3,1)
