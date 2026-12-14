"""Vortex 1–3: real assets, frame routing and non-mutating presentation."""
import os
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
import pygame
from PIL import Image
from pathlib import Path
import shutil
from types import SimpleNamespace as NS
from deepcells.game import Game
from deepcells import vortex_animation as V, entities as E, pixel_enemies as PX, enemy_animation_upgrade as AU
from deepcells import player_attack_art as A
from deepcells.weapons import WEAPONS
from deepcells.animation_timing import player_pose
p=NS(on_ground=True,vx=150,dead=False,atk=None,anim=3.,x=10.)
V.advance_player(p,0.,False);assert p._vortex_stride_clock==0.
p.x=35.;V.advance_player(p,10.,True);assert abs(p._vortex_stride_clock-.1)<1e-8
def native(p,*args):return p.anim
assert abs(V.draw_player(native,p,None,None,0,False)-.1)<1e-8 and p.anim==3.
p.hit_wall=True;V.advance_player(p,p.x,True)
assert p._vortex_wall_idle and p._vortex_stride_clock is None
assert V.draw_player(lambda p,*a:p.vx,p,None,None,0,False)==0. and p.vx==150
p.hit_wall=False;p.x+=10.;V.advance_player(p,p.x-10.,True)
assert not p._vortex_wall_idle and p._vortex_stride_clock==0.
p.on_ground=False;V.advance_player(p,35.,True);assert p._vortex_stride_clock is None
# Real authored sprint frames exclude the stop and neutral bookends.
p.on_ground=True;p.vx=180;p.facing=1;p._vortex_wall_idle=False
p._vortex_transition_t=0.;p._vortex_stride_clock=0.
run_ids=set()
for k in range(50):
    p._vortex_stride_clock=k/24
    run_ids.add(V.run_pose(p,{'run':13})[1])
assert run_ids==set(range(1,11)),run_ids
p.facing=-1;V.locomotion_transition(p,True,180,1,.016)
assert V.run_pose(p,{'run':13})==('run',11)
V.locomotion_transition(p,True,150,-1,.06)
assert V.run_pose(p,{'run':13})==('run',1)
p.vx=0;V.locomotion_transition(p,True,50,-1,.016)
assert V.run_pose(p,{'run':13})==('run',11)
V.locomotion_transition(p,True,0,-1,.12)
assert V.run_pose(p,{'run':13}) is None
for n in (1,2,3,6,12):
    ids=[V.cycle(n,i/100) for i in range(100)]
    assert min(ids)>=0 and max(ids)<n
    if n>3:assert set(ids)==set(range(1,n-1))
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.load_level(0);g.mode="play";g.fade=0.;g.iris=None
out=Path("vortex-block-preview");out.mkdir(exist_ok=True)
# Preserve original native-resolution source sheets for the art pass.
source=out/"native-player-sheets";source.mkdir(exist_ok=True)
for path in Path("assets/pixel").glob("player_*.png"):
    shutil.copyfile(path,source/path.name)
# All five new descent poses are genuinely distinct pixels at native resolution.
jump_sheet=Image.open(source/"player_jump.png").convert("RGBA")
assert jump_sheet.size==(1664,128)
descent=[jump_sheet.crop((i*128,0,(i+1)*128,128)) for i in range(8,13)]
assert len({im.tobytes() for im in descent})==5
assert all(im.getbbox() for im in descent)
assert descent[-1].getbbox()[3]>descent[0].getbbox()[3]
# The exact original apex pose has 32 visible RGB colors in this region.
# Compare the real source instead of an invented threshold (45 was invalid).
def leg_colors(frame):
    return len({p[:3] for p in frame.crop((22,65,90,116)).getdata() if p[3]>0})
apex=jump_sheet.crop((7*128,0,8*128,128))
for frame in descent:
    assert leg_colors(frame)>=leg_colors(apex)
    assert frame.getbbox()[3]<=116

idle_sheet=Image.open(source/"player_idle.png").convert("RGBA")
assert idle_sheet.size==(1152,128)
closed=idle_sheet.crop((4*128,0,5*128,128))
open_pose=idle_sheet.crop((5*128,0,6*128,128))
assert closed.crop((64,41,72,46)).tobytes()!=open_pose.crop((64,41,72,46)).tobytes()
from PIL import ImageChops
# Use a single original breathing pose as the base, so the eyelid is the
# only region that changes during this very short transition.
diff=ImageChops.difference(closed.convert("RGB"),open_pose.convert("RGB")).getbbox()
assert diff and 64<=diff[0]<diff[2]<=72 and 41<=diff[1]<diff[3]<=46,diff
assert closed.getchannel("A").tobytes()==open_pose.getchannel("A").tobytes()
assert V.idle_pose(NS(anim=3.55),{'idle':9})==('idle',3)
assert V.idle_pose(NS(anim=3.64),{'idle':9})==('idle',4)
assert V.idle_pose(NS(anim=3.73),{'idle':9})==('idle',3)
assert all(V.idle_pose(NS(anim=k*.05),{'idle':9})[1] not in (3,4) for k in range(70))
def gif(name,frames,duration=70):
    assert len(frames)>1
    frames[0].save(out/(name+".gif"),save_all=True,append_images=frames[1:],duration=duration,loop=0,disposal=2)
def snapshot(s):
    return Image.frombytes("RGB",s.get_size(),pygame.image.tobytes(s,"RGB"))
for cls in ("Archer","Knight","Golem","Mage","Minotaur","Ogre","Flyer","Spider","Slime","Skeleton"):
    e=getattr(E,cls)(480,310,("vortex",cls));name=PX.SPECIES[cls]
    e.state="idle";e.vx=85;e.vy=0;e.face=1;e.on_ground=True;e.flash=0.;e._pixel_hurt_until=0.
    surf=pygame.Surface((960,230));surf.fill((22,28,40))
    n=PX.INDEX[name]["walk"];seen=set();preview=[]
    for i in range(8):
        e._full_walk=i/8
        e.x=60+i*120-e.w/2;e.y=200-e.h
        role,idx=AU.sample(e,name,PX.INDEX[name]);assert role=="walk",(cls,role)
        assert idx==V.cycle(n,i/8),(cls,idx)
        seen.add(idx);e.render(surf,(0,0))
    assert len(seen)>=min(2,n)
    pygame.image.save(surf,str(out/(cls+"-walk.png")))
    for i in range(16):
        e._full_walk=i/16;e.x=180-e.w/2;e.y=200-e.h
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        pygame.draw.line(frame,(70,82,91),(0,201),(360,201),2)
        e.render(frame,(0,0));preview.append(snapshot(frame))
    gif(cls+"-walk",preview)
    # Render the supplied attack strip in engine coordinates. This is an
    # atlas review, separate from the AI state-machine regression.
    preview=[];clips=PX.INDEX[name];n=clips["attack"]
    for i in range(n):
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        pygame.draw.line(frame,(70,82,91),(0,201),(360,201),2)
        PX.draw_frame(frame,(0,0),name,"attack",i,1,180,201,e.h,255)
        preview.append(snapshot(frame))
    assert len({im.tobytes() for im in preview})>1,(cls,"attack")
    gif(cls+"-attack-atlas",preview)
    # Reversed walk and airborne hover have dedicated timing checks.
    if not e.flying:
        e._full_walk=.25;e.face=1;e.vx=-85
        assert AU.sample(e,name,clips)==('walk',V.cycle(clips['walk'],-.25)),cls
    if name=="bat":
        e.state="idle";e.vx=e.vy=0.;e.on_ground=False
        e._vortex_flight_phase=.25
        assert AU.sample(e,name,clips)==('walk',V.cycle(clips['walk'],.25))
        e._vortex_flight_phase=.65
        assert AU.sample(e,name,clips)==('walk',V.cycle(clips['walk'],.65))
        e.state="windup";e.st=.5
        assert AU.sample(e,name,clips)[0]=='attack'
    # All normal enemies use their real defeat object and complete atlas.
    d=PX.PixelDeath(e,name);preview=[]
    duration=clips['death']/PX.FPS['death']
    for i in range(clips['death']+1):
        d.t=min(duration,i/PX.FPS['death'])
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        d.draw(frame,(0,0));preview.append(snapshot(frame))
    gif(cls+"-defeat",preview,round(1000/PX.FPS['death']))
# Verify the existing authored attack clips are still selected and render.
p=g.player;p.on_ground=True;p.stun=0;p.roll_t=0;p.hurt_anim_t=0;p.heal_t=0
for wid in ("llanca","daga","espasa","katana","escut","bacul_gel","bacul_foc"):
    w=dict(WEAPONS[wid],wid=wid,arts=())
    p.weapons=[wid,"espasa"];p.cur=0
    surf=pygame.Surface((900,210),pygame.SRCALPHA)
    for i,q in enumerate((.05,.5,.95,1.05,1.5,2.1,2.5,2.95)):
        t=q*w["startup"] if q<1 else w["startup"]+(q-1)*w["active"] if q<2 else w["startup"]+w["active"]+(q-2)*w["recovery"]
        p.atk=dict(w=w,id=wid,t=t,last=False,dir="side",slot=0,combo=0,hit=set(),fired=False)
        idx=A.frame_index(p.atk);assert 0<=idx<A.CLIPS[A.role(wid)][0]
        if A.strip(A.clip_name(wid)) is not None:
            assert A.draw(p,surf,(p.cx-55-i*110,p.y+p.h-170),p.y+p.h+1,False)
    pygame.image.save(surf,str(out/(wid+"-attack.png")))
    preview=[]
    total=w["startup"]+w["active"]+w["recovery"]
    count=max(8,min(80,round(total*20)))
    for i in range(count):
        p.atk["t"]=total*i/count
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        pygame.draw.line(frame,(70,82,91),(0,201),(360,201),2)
        E.Player.draw(p,frame,(p.cx-180,p.y+p.h-200),g)
        preview.append(snapshot(frame))
    gif(wid+"-attack",preview,max(20,round(total/count*1000)))
# The complete three-hit authored sequence for each of the three weapons,
# including preparation, contact and recovery. No synthetic transforms.
for wid in ("daga","espasa","katana"):
    w=dict(WEAPONS[wid],wid=wid,arts=())
    p.weapons=[wid,"espasa"];p.cur=0
    frames=[]
    for combo in range(3):
        p.atk=dict(w=w,id=wid,t=0.,last=False,dir="side",slot=0,combo=combo,hit=set(),fired=False)
        total=w["startup"]+w["active"]+w["recovery"]
        for i in range(12):
            p.atk["t"]=total*i/12
            frame=pygame.Surface((360,230));frame.fill((22,28,40))
            E.Player.draw(p,frame,(p.cx-180,p.y+p.h-200),g)
            frames.append(snapshot(frame))
    gif(wid+"-three-poses",frames,50)
p.atk=None;p.vx=0;p.on_ground=True;p.roll_t=0;p.hurt_anim_t=0;p.stun=0;p.heal_t=0;p.throw_t=0
p._vortex_land_duration=.18
p.vx=180;p.land_t=.18
assert player_pose(p,PX.INDEX["player"])[0]=="jump"
p.land_t=.03
assert player_pose(p,PX.INDEX["player"])[0]=="run"
p.vx=0
surf=pygame.Surface((600,200),pygame.SRCALPHA)
landing=[]
for i,t in enumerate((.18,.12,.06,.01)):
    p.land_t=t
    role,idx=player_pose(p,PX.INDEX["player"])
    assert role=="jump"
    landing.append(idx)
    E.draw_pixel_player(p,surf,(p.cx-65-i*150,p.y+p.h-150),p.y+p.h+1,False)
assert landing[0]>landing[-1],landing
pygame.image.save(surf,str(out/"player-landing.png"))
p.land_t=0;p.jump_t=0;p._vortex_wall_idle=False
# Inspect all original motion states as real engine-rendered loops.
for motion in ("idle","run","jump","roll"):
    frames=[];selected=set();p.atk=None;p.roll_t=0.;p.on_ground=True;p.vx=0.;p.vy=0.;p.jump_t=0.;p._vortex_stride_clock=None
    count=96 if motion=="idle" else 24
    for i in range(count):
        q=i/(count-1)
        if motion=="idle":p.anim=q*3.8
        elif motion=="run":p.vx=180.;p.anim=q*1.0;p._vortex_stride_clock=p.anim
        elif motion=="jump":
            p.on_ground=False;p.vy=-680+q*1400;p.jump_t=max(0.,.16-q*.8)
        else:p.roll_t=max(.001,.34*(1-q))
        role,idx=player_pose(p,PX.INDEX["player"]);assert role==motion,(motion,role,idx)
        selected.add(idx)
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        pygame.draw.line(frame,(70,82,91),(0,201),(360,201),2)
        V.draw_player(E.draw_pixel_player,p,frame,(p.cx-180,p.y+p.h-200),p.y+p.h+1,False)
        frames.append(snapshot(frame))
    assert len(selected)>1 and len({im.tobytes() for im in frames})>1,motion
    gif("player-"+motion,frames,40 if motion=="idle" else 42 if motion in ("jump","roll") else 55)
# Preview the actual turn pose on both sides, including the authored brake.
p.on_ground=True;p.roll_t=0.;p.vx=180.;p.facing=1;p._vortex_transition_t=0.
turn_frames=[]
for j in range(16):
    old_face=p.facing
    if j==5:p.facing=-1
    V.locomotion_transition(p,True,p.vx,old_face,1/60)
    p._vortex_stride_clock=j/24
    frame=pygame.Surface((360,230));frame.fill((22,28,40))
    V.draw_player(E.draw_pixel_player,p,frame,(p.cx-180,p.y+p.h-200),p.y+p.h+1,False)
    turn_frames.append(snapshot(frame))
gif("player-turn",turn_frames,40)
p._vortex_transition_t=0.
p.roll_t=0.;p.on_ground=True;p.vx=0.;p.vy=0.;p.jump_t=0.;p._vortex_stride_clock=None
# Additional engine-rendered states: heal, hurt, skill and the complete slam.
for action in ('heal','hurt','skill','slam'):
    frames=[];selected=set()
    p.atk=None;p.roll_t=0.;p.stun=0.;p.hurt_anim_t=0.;p.heal_t=0.;p.throw_t=0.
    p._vortex_slam=False;p._vortex_slam_recovery=0.;p.land_t=0.;p.on_ground=True
    for i in range(18):
        q=i/17
        if action=='heal':p.heal_t=max(.001,.6*q)
        elif action=='hurt':p.hurt_anim_t=max(.001,.28*(1-q))
        elif action=='skill':p.throw_t=max(.001,.24*(1-q));p._vortex_throw_duration=.24
        else:
            p.on_ground=q>=.5
            p._vortex_slam=not p.on_ground
            p._vortex_slam_age=.18*q
            p._vortex_slam_recovery=max(.001,.16*(2-2*q)) if p.on_ground else 0.
        selected.add(player_pose(p,PX.INDEX['player']))
        frame=pygame.Surface((360,230));frame.fill((22,28,40))
        pygame.draw.line(frame,(70,82,91),(0,201),(360,201),2)
        E.Player.draw(p,frame,(p.cx-180,p.y+p.h-200),g)
        frames.append(snapshot(frame))
    assert len(selected)>=3,(action,selected)
    gif('player-'+action,frames,35)
p.hurt_anim_t=p.heal_t=p.throw_t=0.;p._vortex_slam=False;p._vortex_slam_recovery=0.;p.on_ground=True
g.update_camera(0,snap=True);g.draw()
pygame.image.save(g.screen,str(out/"real-room.png"))

# Verify the flight clock also follows slow-motion simulation time.
from unittest.mock import patch
bat=E.Flyer(480,310,("review","slow-bat"))
bat._vortex_flight_phase=0.;bat.vx=bat.vy=0.
@V.enemy_update
def slow_tick(e,dt,g):
    e.t+=dt*.45
slow_tick(bat,.1,g)
assert abs(bat._vortex_flight_phase-.1*.45*1.4)<1e-8
# Native AI and movement review, rather than manually assigning attack states.
# Isolated arena with real Room collision and Enemy.update; not a playthrough.
from deepcells.rooms import Room
from deepcells.settings import TILE
import json, random
random.seed(274)
room=Room("test","VORTEX test",60,14)
for y in range(14):room.grid[y]=["#" if y>=11 or x in (0,59) else "." for x in range(60)]
g.room=room
g.opts["flashes"]=False
g.player.invuln=999.
g.player.hp=g.player.max_hp=10000.
g.player.atk=None
g.player.weapons=["espasa","daga"];g.player.cur=0
g.player.on_ground=True;g.player.vx=g.player.vy=0
g.player.hurt_anim_t=g.player.stun=0.
distances={"Archer":220,"Mage":230,"Knight":78,"Golem":94,"Ogre":90,
           "Minotaur":175,"Flyer":155,"Spider":100,"Slime":150,"Skeleton":64}
results={}
for cls,distance in distances.items():
    e=getattr(E,cls)(620,11*TILE,("live-review",cls))
    e.on_ground=not e.flying;e.cool=0.;e.face=1
    g.enemies=[e];g._enemy_ai_active=[e]
    g.projs=[];g.fx=[];g.impacts=[];g.texts=[]
    p=g.player;p.x=e.cx+distance-p.w/2;p.y=11*TILE-p.h
    p.facing=-1;p.anim=0.
    name=PX.SPECIES[cls];clips=PX.INDEX[name]
    seen={};frames=[];started=False;active=False;finished=False
    for tick in range(240):
        g._pursuit_budget=3
        e.update(1/60,g)
        p.anim+=1/60
        role,idx=AU.sample(e,name,clips)
        assert role in clips and 0<=idx<clips[role],(cls,e.state,role,idx)
        seen.setdefault(e.state,set()).add((role,idx))
        if e.state=="windup":started=True
        if started and e.state!="windup" and (role in ("attack","special") or e.state in ("charge","swoop","air","leap","slam","land_attack")):active=True
        for pr in list(g.projs):
            if not pr.dead:pr.update(1/60,g)
        g.projs=[pr for pr in g.projs if not pr.dead]
        if tick%3==0:
            s=pygame.Surface((640,300));s.fill((22,28,40))
            cam=(p.cx-320,11*TILE-248)
            pygame.draw.rect(s,(40,48,54),(0,248,640,52))
            pygame.draw.line(s,(82,98,111),(0,248),(640,248),2)
            e.render(s,cam);E.Player.draw(p,s,cam,g)
            for pr in g.projs:pr.draw(s,cam)
            frames.append(snapshot(s))
        if active and tick>=90 and e.state in ("idle","chase","return","recover","dizzy") and role not in ("attack","special"):
            finished=True;break
    assert started and active,(cls,{k:sorted(v) for k,v in seen.items()})
    assert len(seen.get("windup",()))>=2,(cls,"windup animation")
    assert len({im.tobytes() for im in frames})>2
    gif(cls+"-live-ai",frames,50)
    results[cls]={"states":{k:sorted(v) for k,v in seen.items()},"ticks":tick+1,"completed_recovery":finished}
(out/"live-ai.json").write_text(json.dumps(results,indent=2))
pygame.quit()
print("VORTEX authored walk cycle and attack renderer regression passed.")
