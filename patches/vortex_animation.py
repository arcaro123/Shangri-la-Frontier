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

# The supplied 13-frame run strip includes neutral bookends and a
# separate braking pose (11). Never replay braking in a continuous sprint.
TURN_TIME=.085
STOP_TIME=.10
RUN_FRAMES=tuple(range(1,11))

def locomotion_transition(p,was_grounded,old_vx,old_face,dt):
    p._vortex_transition_t=max(0.,getattr(p,'_vortex_transition_t',0.)-dt)
    if not p.on_ground or not was_grounded or p.dead or p.atk or any(
        getattr(p,k,0)>0 for k in ('roll_t','stun','hurt_anim_t','heal_t','land_t','throw_t')):
        p._vortex_transition_t=0.
        return
    if abs(old_vx)>55 and old_face!=p.facing:
        p._vortex_transition='turn';p._vortex_transition_t=TURN_TIME
        p._vortex_stride_clock=0.
    elif abs(old_vx)>30>=abs(p.vx):
        p._vortex_transition='stop';p._vortex_transition_t=STOP_TIME
    elif abs(p.vx)>30 and getattr(p,'_vortex_transition',None)=='stop':
        p._vortex_transition_t=0.

def run_pose(p,clips):
    if not p.on_ground or getattr(p,'_vortex_wall_idle',False):return None
    t=getattr(p,'_vortex_transition_t',0.)
    mode=getattr(p,'_vortex_transition',None)
    if t>0 and mode in ('turn','stop'):
        i=11 if t>(TURN_TIME if mode=='turn' else STOP_TIME)*.45 else (1 if mode=='turn' else 12)
        return 'run',min(clips['run']-1,i)
    if abs(p.vx)>30:
        clock=getattr(p,'_vortex_stride_clock',None)
        if clock is None:clock=p.anim
        return 'run',min(clips['run']-1,RUN_FRAMES[int(max(0.,clock)*24)%len(RUN_FRAMES)])
    return None

def player_update(fn):
    @wraps(fn)
    def update(p,*a,**kw):
        x=p.x
        grounded=p.on_ground
        running=locomoting(p)
        old_vx,old_face=p.vx,p.facing
        dt=a[0] if a else kw.get('dt',0.)
        result=fn(p,*a,**kw)
        if not grounded and p.on_ground:
            p._vortex_land_duration=max(.10,p.land_t)
        advance_player(p,x,running)
        locomotion_transition(p,grounded,old_vx,old_face,dt)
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

# Blink poses are not part of the continuous breathing loop. Use them
# briefly on a deterministic, simulation-time schedule instead.
IDLE_LOOP=(0,1,2,5,6,7,8)
def idle_pose(p,clips):
    if clips['idle']!=9:return 'idle',int(p.anim*8)%clips['idle']
    age=max(0.,p.anim)
    blink=age%3.8
    if 3.52<=blink<3.76:
        return 'idle',4 if 3.58<=blink<3.70 else 3
    return 'idle',IDLE_LOOP[int(age*8)%len(IDLE_LOOP)]

def slam_pose(p,clips):
    if getattr(p,'_vortex_slam',False) and not p.on_ground:
        i=10+min(2,int(getattr(p,'_vortex_slam_age',0.)/.035))
        return 'jump',min(clips['jump']-1,i)
    recovery=getattr(p,'_vortex_slam_recovery',0.)
    if recovery>0 and p.on_ground:
        return 'jump',min(clips['jump']-1,max(0,int(recovery/.16*3-.0001)))
    return None

def skill_pose(p,clips):
    # Skill objects are released immediately by the existing game logic.
    # These are follow-through poses, not a delayed launch or duplicate action.
    duration=max(.2,getattr(p,'_vortex_throw_duration',.24))
    q=max(0.,min(.9999,1-p.throw_t/duration))
    return 'light',min(clips['light']-1,8+int(q*5))

def skill_update(fn):
    @wraps(fn)
    def use(p,i,g):
        old=p.stats.get('sk%d'%i,0)
        result=fn(p,i,g)
        if p.stats.get('sk%d'%i,0)>old:
            if p.throw_t>0:p._vortex_throw_duration=p.throw_t
            from . import vortex_attunements
            vortex_attunements.after_skill(p,i,g)
        return result
    return use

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

NORMAL_SHEETS=frozenset(("archer","knight","golem","mage","minotaur","ogre","skeleton","spider","bat","slime"))
def enemy_sample(native,e,name,clips):
    role,idx=native(e,name,clips)
    if name not in NORMAL_SHEETS or getattr(e,'boss',False):return role,idx
    # Hovering bats must still flap their wings. Only override true
    # locomotion, never an anticipation, special, hurt or defeat pose.
    phase=getattr(e,'_vortex_flight_phase',None)
    # The ogre's actual leap anticipation is .72s, not the legacy .9s.
    # Use the simulation's state clock and retain the correct landing clip.
    if name=='ogre' and role=='special' and e.state in ('windup','land_attack','recover'):
        from . import enemy_animation_upgrade as AU
        n=clips['special']
        q=min(.9999,AU.progress(e,.72 if e.state=='windup' else .28 if e.state=='land_attack' else .62))
        if e.state=='windup':return role,min(n-1,int(q*4))
        return role,max(0,n-4)+min(3,int(q*4))
    if (name=='bat' and e.flying and role=='idle' and phase is not None
            and e.state in ('idle','walk','chase','return','drift','patrol')
            and getattr(e,'stun',0)<=0 and not e.dead):
        return 'walk',cycle(clips['walk'],phase)
    # A spider lands directly into chase; finish the original recovery
    # poses while it is stationary. Never hold a pose over a new attack.
    if name=='spider' and role=='idle' and e.state=='chase' and abs(e.vx)<8:
        age=e.t-getattr(e,'_vortex_recover_at',-100.)
        if 0<=age<.20:return 'attack',min(clips['attack']-1,10+int(age/.20*3))
    if name=='slime' and role=='special' and e.state=='air' and not e.on_ground:
        # Sample the rising/falling half of the source jump poses by real velocity.
        count=max(1,clips['special']//2)
        q=max(0.,min(.9999,(e.vy+480)/960))
        return role,min(count-1,int(q*count))
    if role=="walk":
        if getattr(e,"_vortex_moved",None) is not None and not e.flying and e._vortex_moved<.02 and (getattr(e,'hit_wall',0) or abs(e.vx)<8):
            return "idle",int(e.t*7)%clips["idle"]
        if e.flying or math.hypot(e.vx,0)>6:
            q=getattr(e,"_vortex_flight_phase",None) if e.flying else None
            if q is None:q=getattr(e,"_full_walk",None)
            if q is not None:
                # During intentional retreat, keep the threat-facing pose
                # but reverse the cadence rather than moonwalking forward.
                if not e.flying and e.vx*e.face<0:q=-q
                return role,cycle(clips[role],q)
    return role,idx

def enemy_update(fn):
    @wraps(fn)
    def update(e,dt,g):
        x,y=e.cx,e.cy
        previous=e.state
        old_time=e.t
        result=fn(e,dt,g)
        elapsed=max(0.,e.t-old_time)
        if previous in ('air','drop') and e.state=='chase' and e.on_ground:
            e._vortex_recover_at=e.t
        e._vortex_moved=math.hypot(e.cx-x,e.cy-y) if e.flying else abs(e.cx-x)
        # Sample state changes in simulation, including off-screen enemies.
        if not e.dead and not e.boss:
            from . import enemy_animation_upgrade as AU
            # Wing beats must continue even when a flying enemy is braking.
            if e.flying:
                speed=math.hypot(e.vx,e.vy)
                e._vortex_flight_phase=(getattr(e,'_vortex_flight_phase',0.)+elapsed*(1.4+min(1.2,speed/240.)))%1.
            AU.track(e)
        return result
    return update

def install():
    from . import entities as E, enemy_animation_upgrade as AU
    E.Player.update=player_update(E.Player.update)
    E.Player.use_skill=skill_update(E.Player.use_skill)
    E.Enemy.update=enemy_update(E.Enemy.update)
    old=AU.sample
    @wraps(old)
    def sample(e,name,clips):
        return enemy_sample(old,e,name,clips)
    AU.sample=sample
