"""Vortex: tune the native controller, never inject a second jump."""
from functools import wraps
JUMP_BUFFER=.15
COYOTE=.11
DASH_BUFFER=.10
GROUND_ACCEL=3800.
GROUND_BRAKE=4400.
AIR_ACCEL=2600.

def biome_room(room):
    rid=getattr(room,"id",None)
    return isinstance(rid,int) and 0<=rid<8

def acceleration(on_ground, direction):
    return (GROUND_ACCEL if direction else GROUND_BRAKE) if on_ground else AIR_ACCEL

def clear(p):
    p._vortex_dash=0.
    p.jbuf=0.
    p.abuf=0.
    cancel_slam(p)

def cancel_if_inactive(g):
    p=g.player
    if g.mode!="play" or g.door_anim or p.dead or g.inp.pressed("pause") or g.inp.pressed("map"):
        clear(p)
        p._vortex_room=None

def dash_tick(p, inp, room, dt):
    if getattr(p,"_vortex_room",None) is not room:
        p._vortex_dash=0.
        p._vortex_room=room
    p._vortex_dash=max(0.,getattr(p,"_vortex_dash",0.)-dt)
    if p.dead or p.stun>0:
        p._vortex_dash=0.
        return False
    if inp.pressed("dash"):
        p._vortex_dash=DASH_BUFFER
    return p._vortex_dash>0

def take_dash(p):
    p._vortex_dash=0.
    # Cancel only actions queued before the new dodge. Inputs made during
    # the dodge can still be buffered by the native controller.
    p.abuf=0.
    p.lunge_t=0.
    cancel_slam(p)

SLAM_RECOVERY=.16
SLAM_RADIUS=66
SLAM_DAMAGE=18.

def cancel_slam(p):
    p._vortex_slam=False
    p._vortex_slam_age=0.
    p._vortex_slam_recovery=0.

def slam_active(p):return getattr(p,'_vortex_slam',False)

def slam_blocking(p):return slam_active(p) or getattr(p,'_vortex_slam_recovery',0.)>0

def slam_tick(p,inp,room,dt):
    if getattr(p,'_vortex_slam_room',None) is not room:
        cancel_slam(p);p._vortex_slam_room=room
    p._vortex_slam_recovery=max(0.,getattr(p,'_vortex_slam_recovery',0.)-dt)
    if p.dead or p.stun>0 or getattr(p,'hurt_anim_t',0)>0 or p.roll_t>0:
        cancel_slam(p);return
    if slam_active(p):p._vortex_slam_age=getattr(p,'_vortex_slam_age',0.)+dt
    if (not p.on_ground and not slam_blocking(p) and p.atk is None
            and not inp.pressed('dash') and inp.held('down') and inp.pressed('attack')):
        p._vortex_slam=True
        p._vortex_slam_age=0.
        p.jbuf=p.abuf=p.coyote=p.lunge_t=0.

def slam_velocity(p,max_fall):
    if slam_active(p):
        p.vx=0.
        p.vy=max_fall

def slam_land(p,g):
    if not slam_active(p):return False
    p._vortex_slam=False
    p._vortex_slam_recovery=SLAM_RECOVERY
    # One area effect on confirmed ground contact, never on a timer or draw.
    g.explode(p.cx,p.y+p.h-5,SLAM_RADIUS,SLAM_DAMAGE*max(.5,min(2.,p.dmg_mult)),('explosion',),color=(137,197,225),wid=None)
    # Game.explode already applies its own camera shake and hitstop.
    g.burst(p.cx,p.y+p.h-2,(174,210,231),12,145,2,-45,.26)
    return True

def attack_slot(p,inp):
    # The most recent intentional weapon input beats a held previous weapon.
    if p.abuf>0:return p.abuf_slot
    if inp.held('attack'):return 0
    if inp.held('attack2'):return 1
    return None

def attack_substeps(fn):
    @wraps(fn)
    def update(p,dt,g):
        attack=p.atk
        # The same bounded native substeps are retained during preparation
        # and contact. Only a strictly completed active window is eligible
        # for the cheaper recovery path; never skip its first frame.
        while dt>1e-8 and p.atk is attack and attack is not None:
            speed=max(1.,getattr(p,'atk_speed',1.))
            w=attack.get("w",{})
            t=attack.get("t",0.)
            recovering=("startup" in w and "active" in w and
                        t>w["startup"]+w["active"]+1/120 and
                        (w.get("kind")=="melee" or attack.get("fired",False)))
            step=min(dt,(1/60 if recovering else 1/120)/speed)
            fn(p,step,g)
            dt-=step
    return update
