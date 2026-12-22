"""Differential test evidence from the assembled Python candidate.
No changes to production code. Isolate geometry and attack scheduling, not AI.
"""
import json,random
from deepcells.entities import Body
from deepcells.rooms import Room
from deepcells.settings import TILE
from deepcells import sprites as SPR
def export_traces(g,out):
    r=Room("fixture","fixture",24,16)
    r.grid=[list("#"+"."*22+"#") for _ in range(16)]
    r.grid[0]=["#"]*24
    for y in range(13,16):r.grid[y]=["#"]*24
    for x in range(4,10):r.grid[8][x]="="
    for x in range(14,17):r.grid[12][x]="#"
    for y in range(5,10):r.grid[y][19]="#"
    grid=["".join(row) for row in r.grid]
    rng=random.Random(43781);cases=[]
    # Distinct geometry scenarios, including landing on '=' from above,
    # dropping, step-up, ceiling and existing embedded position.
    origins=[(6*TILE,8*TILE-44),(10*TILE,13*TILE-44),(13*TILE-24,13*TILE-44),(18*TILE-25,7*TILE),(6*TILE,9*TILE),(19*TILE+3,7*TILE)]
    for i in range(72):
        x,y=origins[i%len(origins)]
        b=Body(x,y,24,44)
        b.step_up=i%3==0;b.flying=i%5==0;b.on_ground=i%6 in (0,1,2)
        initial=dict(x=b.x,y=b.y,w=b.w,h=b.h,vx=b.vx,vy=b.vy,ground=b.on_ground,prevX=b.x,prevY=b.y,stepUp=b.step_up,flying=b.flying)
        steps=[]
        for j in range(18):
            vx=rng.choice((-450,-250,0,250,450));vy=rng.choice((-600,-210,0,180,550))
            dt=rng.choice((1/144,1/120,1/90,1/60,.035,.075));drop=(i+j)%7==0
            b.vx=vx;b.vy=vy;b.move(dt,r,drop=drop)
            steps.append(dict(vx=vx,vy=vy,dt=dt,drop=drop,expected=dict(x=b.x,y=b.y,vx=b.vx,vy=b.vy,ground=b.on_ground,hitWall=b.hit_wall,hitCeiling=b.hit_ceiling)))
        cases.append(dict(initial=initial,steps=steps))
    # Observe the actual native attack substeps through hit_targets. Returning
    # zero is intentional: isolates timing/box/damage from target-specific
    # AI, armor and mastery. Browser test still uses genuine live contacts.
    p=g.player;attacks=[];original=g.hit_targets;events=[]
    def record(box,dmg,kbx,kb,hitset,weapon=None):
        events.append(dict(box=list(box),damage=dmg,face=kbx,kb=kb))
        return 0
    g.hit_targets=record
    try:
        for wid in ("espasa","llanca","arc"):
            for face in (-1,1):
                for combo in range(3 if wid=="espasa" else 2 if wid=="llanca" else 1):
                    for hz in (60,90,120,144):
                        p.atk=None;p.ammo={};p.weapons=[wid,"arc"];p.facing=face;p.stun=p.roll_t=0.
                        p.combo_t=1. if combo else 0.;p.combo=combo-1;p.last_slot=0;g.projs=[]
                        p.start_attack(0,g.inp,g)
                        a=p.atk;assert a and a["combo"]==combo
                        weapon={k:list(v) if isinstance(v,tuple) else v for k,v in a["w"].items()}
                        weapon.update(id=wid)
                        start=dict(x=p.x,y=p.y,w=p.w,h=p.h)
                        samples=[]
                        while p.atk is not None and len(samples)<240:
                            events.clear();before=len(g.projs);p.update_attack(1/hz,g)
                            samples.append(dict(t=a["t"],finished=p.atk is None,boxes=list(events),shots=[dict(damage=pr.dmg,x=pr.x,y=pr.y,vx=pr.vx,vy=pr.vy) for pr in g.projs[before:]]))
                        assert p.atk is None
                        attacks.append(dict(weapon=weapon,combo=combo,face=face,rate=p.atk_speed,classDamage=p.dmg_mult,comboBonus=p.combo_bonus,start=start,hz=hz,samples=samples))
    finally:g.hit_targets=original;p.atk=None;p.weapons=["espasa","arc"];g.projs=[]
    (out/"native-traces.json").write_text(json.dumps(dict(tile=TILE,grid=grid,movement=cases,attacks=attacks),ensure_ascii=False))
    print("Native differential fixtures:",sum(len(c["steps"]) for c in cases),"movement steps;",len(attacks),"weapon timelines")
    # Trace the installed generator and its identity wrapper without
    # gravity or the player's combat AI. Inject only the two condition
    # flags for controlled charge/landing cases; live browser is separate.
    from deepcells.minibosses import CapitaBoss
    scripts=[];ref=g.boss
    ox=g.cam[0];oy=g.cam[1]
    for kind in ("charge","slam","swipe"):
        for health in (1.,.4):
            b=CapitaBoss(ref.cx,ref.floor_px,"parity",lvl=0);b.g=g;b.awake=True;b.arena=ref.arena
            b.hp=b.max_hp*health;b.on_ground=True;g.projs=[];g.hazards=[]
            initial=dict(x=b.x-ox,y=b.y-oy,w=b.w,h=b.h,hp=b.hp,maxHp=b.max_hp,face=b.face,armor=b.armor,vulnerability=b.vuln_mult,dmg=b.dmg,arena=[x-ox for x in b.arena])
            b.start(getattr(b,"a_"+kind)());steps=[];age=0;old=""
            for i in range(480):
                if b.state!=old:old=b.state;age=0
                else:age+=1
                b.hit_wall=int(b.state=="charge" and age>=35)
                if b.state=="leap":b.on_ground=age>=30
                wall=b.hit_wall;ground=b.on_ground;before_h=len(g.hazards);before_p=len(g.projs)
                b.t+=1/60;b.ai(1/60,g)
                steps.append(dict(wall=wall,ground=ground,state=b.state,tele=b.tele,vx=b.vx,vy=b.vy,armor=b.armor,vulnerability=b.vuln_mult,done=b.script is None,hazards=len(g.hazards)-before_h,waves=len(g.projs)-before_p))
                if b.script is None:break
            assert b.script is None
            scripts.append(dict(kind=kind,initial=initial,playerCx=g.player.cx-ox,steps=steps))
    (out/"ogre-traces.json").write_text(json.dumps(scripts))
    print("Native ogre differential:",len(scripts),"pattern sequences;",sum(len(s["steps"]) for s in scripts),"ticks")
