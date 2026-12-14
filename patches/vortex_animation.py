"""Vortex 2–3: distance-driven authored locomotion, without modifying physics.
The original frame selectors, asset files and all non-locomotion actions remain.
"""
import math
from functools import wraps

REFERENCE_SPEED = 250.
MAX_STEP = 80.
def locomoting(p):
    return (p.on_ground and abs(p.vx)>30 and not p.dead and not p.atk
            and not any(getattr(p,k,0)>0 for k in ("roll_t","stun","hurt_anim_t","heal_t")))

def advance_player(p, old_x, was_running):
    p._vortex_wall_idle = False
    if not locomoting(p):
        p._vortex_stride_clock = None
        return
    distance = abs(p.x-old_x)
    if distance<.02 and getattr(p,'hit_wall',0):
        p._vortex_stride_clock=None
        p._vortex_wall_idle=True
        return
    clock = getattr(p,"_vortex_stride_clock",None)
    if not was_running or clock is None or distance>MAX_STEP:
        clock = 0.
    else:
        clock += distance/REFERENCE_SPEED
    p._vortex_stride_clock = clock

def player_update(fn):
    @wraps(fn)
    def update(p,*a,**kw):
        x=p.x
        grounded=p.on_ground
        running=locomoting(p)
        result=fn(p,*a,**kw)
        if not grounded and p.on_ground:
            p._vortex_land_duration=max(.10,p.land_t)
        advance_player(p,x,running)
        return result
    return update

def draw_player(native,p,s,cam,bottom,blink):
    clock=getattr(p,"_vortex_stride_clock",None)
    if getattr(p,"_vortex_wall_idle",False) and locomoting(p):
        # The controller can still have a requested velocity at a solid wall.
        # Use the authored idle pose without changing the simulation velocity.
        old_vx=p.vx
        try:
            p.vx=0.
            return native(p,s,cam,bottom,blink)
        finally:
            p.vx=old_vx
    if clock is None or not locomoting(p):
        return native(p,s,cam,bottom,blink)
    old=p.anim
    try:
        p.anim=clock
        return native(p,s,cam,bottom,blink)
    finally:
        p.anim=old

def slam_pose(p,clips):
    if getattr(p,'_vortex_slam',False) and not p.on_ground:
        return 'jump',min(clips['jump']-1,12)
    return None

def landing_pose(p,clips):
    remaining=max(0.,getattr(p,'land_t',0.))
    duration=max(.10,getattr(p,'_vortex_land_duration',.18))
    if remaining<=0 or not p.on_ground:return None
    # A running landing shows the contact and compression, then blends
    # immediately back into the authored run cycle. Standing uses all poses.
    if abs(p.vx)>30 and remaining/duration<.48:return None
    q=max(0.,min(1.,remaining/duration))
    return 'jump',min(clips['jump']-1,max(0,int(q*3-.0001)))

def cycle(n,q):
    # Skip the bookend neutral poses in long authored walk strips.
    q=q%1.
    if n<=0:raise ValueError("empty animation")
    if n<=3:return min(n-1,int(q*n))
    return 1+min(n-3,int(q*(n-2)))

def enemy_sample(native,e,name,clips):
    role,idx=native(e,name,clips)
    if role=="walk" and name in ("archer","knight","golem","mage","minotaur","ogre","skeleton","spider","bat","slime"):
        if getattr(e,"_vortex_moved",None) is not None and not e.flying and e._vortex_moved<.02 and (getattr(e,'hit_wall',0) or abs(e.vx)<8):
            return "idle",int(e.t*7)%clips["idle"]
        if e.flying or math.hypot(e.vx,0)>6:
            q=getattr(e,"_vortex_flight_phase",None) if e.flying else None
            if q is None:q=getattr(e,"_full_walk",None)
            if q is not None:
                return role,cycle(clips[role],q)
    return role,idx

def enemy_update(fn):
    @wraps(fn)
    def update(e,dt,g):
        x,y=e.cx,e.cy
        result=fn(e,dt,g)
        e._vortex_moved=math.hypot(e.cx-x,e.cy-y) if e.flying else abs(e.cx-x)
        # Sample state changes in simulation, including off-screen enemies.
        if not e.dead and not e.boss:
            from . import enemy_animation_upgrade as AU
            # Wing beats must continue even when a flying enemy is braking.
            if e.flying:
                speed=math.hypot(e.vx,e.vy)
                e._vortex_flight_phase=(getattr(e,'_vortex_flight_phase',0.)+dt*(1.4+min(1.2,speed/240.)))%1.
            AU.track(e)
        return result
    return update

def install():
    from . import entities as E, enemy_animation_upgrade as AU
    E.Player.update=player_update(E.Player.update)
    E.Enemy.update=enemy_update(E.Enemy.update)
    old=AU.sample
    @wraps(old)
    def sample(e,name,clips):
        return enemy_sample(old,e,name,clips)
    AU.sample=sample
