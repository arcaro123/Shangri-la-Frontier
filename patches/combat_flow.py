"""M1: preserve short-pause inputs and sample the actual projectile path.
No new damage, reach, cooldown or invulnerability rules.
"""
import math
from collections import deque

ACTIONS=("attack","attack2","jump","dash","spell","skill")
BUFFER_WINDOW=.18
MAX_SHORT_PAUSE=.12
def clear_input(g):
    g._flow_inputs={}
    g._flow_scope=None
def capture(g):
    if g.mode!="play" or g.door_anim or g.hitstop>MAX_SHORT_PAUSE or g.player.dead:
        clear_input(g);return
    scope=(id(g.room),id(g.player))
    if getattr(g,"_flow_scope",None)!=scope:
        g._flow_inputs={};g._flow_scope=scope
    pending=g._flow_inputs
    for action in ACTIONS:
        if g.inp.pressed(action):
            # A later weapon selection replaces an earlier one.
            if action in ("attack","attack2"):
                pending.pop("attack",None);pending.pop("attack2",None)
            pending[action]=g.real_t+BUFFER_WINDOW
def consume(g):
    scope=(id(g.room),id(g.player))
    if getattr(g,"_flow_scope",None)!=scope or g.player.dead or g.mode!="play" or g.door_anim:
        clear_input(g);return
    pending=getattr(g,"_flow_inputs",{})
    current=g.inp.pressed_set
    for action,expiry in pending.items():
        if expiry<g.real_t:continue
        if action in ("attack","attack2") and ("attack" in current or "attack2" in current):continue
        current.add(action)
    clear_input(g)
def input_scope(g):
    if g.mode!="play" or g.door_anim or g.inp.pressed("pause") or g.inp.pressed("map"):
        clear_input(g)

def path(x,y,vx,vy,dt):
    # Identical endpoint to the existing semi-implicit integrator.
    # Eight-pixel samples with a strict budget for delayed frames.
    dx,dy=vx*dt,vy*dt
    count=max(1,min(20,math.ceil(math.hypot(dx,dy)/8.)))
    for i in range(1,count+1):
        q=i/count
        yield x+dx*q,y+dy*q

def remember(projectile):
    if projectile.kind in ("giant_fire","bomb","wave"):return
    trail=getattr(projectile,"_flow_trail",None)
    if trail is None:
        trail=projectile._flow_trail=deque(maxlen=6)
    if not trail or math.hypot(projectile.x-trail[-1][0],projectile.y-trail[-1][1])>=3:
        trail.append((projectile.x,projectile.y))

def draw_trail(p,s,cam):
    import pygame
    trail=getattr(p,"_flow_trail",())
    if len(trail)<2:return
    x,y=p.x-cam[0],p.y-cam[1]
    if not -80<x<s.get_width()+80 or not -80<y<s.get_height()+80:return
    from . import sprites as SPR
    if getattr(SPR,"_web_low_detail",False):return
    points=list(trail)
    color=tuple(p.color[:3])
    for i,(a,b) in enumerate(zip(points,points[1:])):
        q=(i+1)/len(points)
        c=tuple(int(v*(.20+.48*q)) for v in color)
        # No interpolation across unobserved segments, no extra collision.
        if math.hypot(b[0]-a[0],b[1]-a[1])<=26:
            pygame.draw.line(s,c,(round(a[0]-cam[0]),round(a[1]-cam[1])),
                             (round(b[0]-cam[0]),round(b[1]-cam[1])),1 if q<.55 else 2)

def allow_preempt(name,rank,old_event,old_rank,elapsed,groups):
    # Confirmed impact can replace its earlier launch cue. Still exactly one
    # effects channel; never interrupt important cues with weaker ones.
    if name==old_event or rank<=old_rank:return False
    gap=.018 if groups.get(name)=="impact" and groups.get(old_event)=="attack" else .045
    return elapsed>=gap
