"""Locomotion and awareness for ordinary fantasy enemies.
Attack hitboxes, damage, boss scripts and player controls are not changed.
"""
import math
import random

LOCOMOTION=frozenset(("idle","chase","return","drift"))
TILE=32

def approach(v,target,delta):
    return min(target,v+delta) if v<target else max(target,v-delta)

def sign(x):
    return 1 if x>=0 else -1

def walking_speed(e,g,target):
    """Slow down behind a nearby ally, without moving through them by force."""
    if abs(target)<1:return target
    direction=sign(target)
    factor=1.
    from . import vortex_neighbors as VN
    source=getattr(g,"_enemy_ai_active",())
    # Enemy heights are heterogeneous; bound only the horizontal dimension.
    # A generous vertical window includes any collision-relevant body.
    radius=max(128.,(e.h+getattr(g,"_vortex_ai_max_height",0))*.35)
    for o in VN.candidates(g,e,110,radius,source):
        if o is e or o.dead or o.boss or o.flying!=e.flying:continue
        if abs(o.cy-e.cy)>max(25,(e.h+o.h)*.35):continue
        ahead=(o.cx-e.cx)*direction
        if ahead<=0 or ahead>110:continue
        spacing=(e.w+o.w)*.5+17
        if ahead<spacing:
            factor=min(factor,max(.25,ahead/max(1.,spacing)*.7))
    return target*factor

def steer(e,g,dt,previous,old_vx,old_vy):
    """Apply acceleration only to locomotion; attacks and knockback stay authored."""
    if e.boss or e.stun>0 or previous not in LOCOMOTION or e.state not in LOCOMOTION:
        return
    if not e.flying and not e.on_ground:return
    if getattr(e,"dodge_t",0)>1.48:return
    target=e.vx
    if not e.flying and abs(target)>1 and not e.safe_step(g.room,sign(target)):
        # Preserve a deliberate jump; otherwise stop before a wall or a drop.
        if e.vy>=0:
            e.vx=0.
            return
    target=walking_speed(e,g,target)
    accel=430. if e.flying else 520.
    brake=760. if not e.flying else 580.
    e.vx=approach(old_vx,target,(brake if abs(target)<abs(old_vx) or old_vx*target<0 else accel)*dt)
    if not e.flying and abs(e.vx)>1 and e.vy>=0 and not e.safe_step(g.room,sign(e.vx)):
        e.vx=0.
    if e.flying:
        e.vy=approach(old_vy,e.vy,accel*dt)

def navigate(e,g,dt,dx,dy,rx,ry,chase,patrol,tokens=2,dodgy=False):
    """Observe, investigate last known position, then resume patrol.
    Returns the same three flags as the original Enemy.nav.
    """
    room,p=g.room,g.player
    sees=e.sees_player(g,rx,ry)
    pause=max(0.,getattr(e,"_ai_pause",0.)-dt)
    e._ai_pause=pause
    if sees:
        if abs(dx)>10:e.dirx=sign(dx)
        e._ai_pause=0.
    elif e.alert_t>0 and getattr(e,"last_seen",None):
        delta=e.last_seen[0]-e.cx
        if abs(delta)<24:
            e.vx=0.;return False,False,False
        e.dirx=sign(delta)
    elif pause>0:
        e.vx=0.;return False,False,False
    elif abs(e.cx-e.home[0])>rx*.85:
        e.dirx=sign(e.home[0]-e.cx)

    # At most one dodge decision per player attack, instead of random rolls
    # every frame. This makes the behavior stable across frame rates.
    attack=getattr(p,"atk",None)
    if attack is not getattr(e,"_ai_attack_seen",None):
        e._ai_attack_seen=attack
        e._ai_dodge_ready=bool(attack and random.random()<.30)
    if (dodgy and sees and e.on_ground and e.dodge_t<=0 and attack
            and getattr(e,"_ai_dodge_ready",False) and abs(dx)<105
            and abs(dy)<65 and e.safe_step(room,-sign(dx))):
        e._ai_dodge_ready=False
        e.vx,e.vy=-sign(dx)*180,-160
        e.dodge_t=1.6;e.face=sign(dx)
        return True,True,True

    speed=chase if sees else patrol*(1.15 if e.alert_t>0 else 1.)
    # Slow down near the target rather than running on top of it.
    if sees:
        speed*=max(.30,min(1.,(abs(dx)-24)/100))
    if e.on_ground and not e.safe_step(room,e.dirx):
        ahead=e.cx+e.dirx*(e.w/2+8)
        if (sees and e.jump_cd<=0 and room.solid_px(ahead,e.cy)
                and not room.solid_px(ahead,e.y-TILE)
                and room.ground_px(ahead,e.y+e.h+4)):
            e.vy=-450;e.jump_cd=1.2
        else:
            speed=0.
            if not sees and e.alert_t<=0:
                e.dirx*=-1;e._ai_pause=.35+random.random()*.30
            elif not sees and e.alert_t>0 and getattr(e,"last_seen",None):
                # Stop repeatedly steering into an inaccessible remembered
                # position. Investigate it from the current reachable side.
                e._ai_pause=max(e._ai_pause,.28)
                e.alert_t=max(0.,e.alert_t-dt*.75)
    wait=sees and abs(dx)<220 and g.attackers(e)>=tokens
    if wait:
        # Keep some distance while another enemy attacks. Never back off a ledge.
        speed=0.
        if abs(dx)<max(65,e.w+18) and e.on_ground and e.safe_step(room,-sign(dx)):
            e.vx=-sign(dx)*patrol*.75
            e.face=sign(dx)
            return True,True,False
    elif sees and e.cool>0 and abs(dx)<max(60,e.w):
        speed=0.
    e.vx=e.dirx*speed
    if sees:
        if abs(dx)>10:e.face=sign(dx)
    else:e.face=e.dirx
    return sees,wait,False

def walk_phase(e,dt):
    # Link the existing walk cycle to actual travelled distance instead of
    # restarting it on every small velocity change.
    if e.boss:return
    if e.state not in LOCOMOTION:return
    speed=math.hypot(e.vx,e.vy) if e.flying else abs(e.vx)
    if speed<8:return
    stride=max(34.,min(96.,e.h*.92))
    rate=max(.65,min(2.35,speed/stride))
    e._walk_phase=(getattr(e,"_walk_phase",0.)+dt*rate)%1.
