"""Shared lift cabins and safe treasure placement in the generated game."""
from .settings import TILE

def stops(lift):
    return lift.get("stops",(lift["high"],lift["low"]))

def merge(room):
    # Consecutive shafts on the same axis share a cabin. Preserve every landing.
    groups=[]
    for lift in sorted(room.lifts,key=lambda l:(l["x"],l["high"],l["low"])):
        if groups and groups[-1]["x"]==lift["x"] and lift["high"]<=groups[-1]["low"]:
            prev=groups[-1]
            prev["stops"]=sorted(set(stops(prev))|set(stops(lift)))
            prev["high"],prev["low"]=prev["stops"][0],prev["stops"][-1]
        else:
            group=dict(lift);group["stops"]=list(stops(lift))
            groups.append(group)
    room.lifts=groups

def boss_stop(room,lift):
    """Landing in the sealed boss arena, even when it has no horizontal doors."""
    boss=getattr(room,"_lift_boss",None)
    if boss is None or boss.dead or not boss.arena:return None
    lo,hi=boss.arena
    if not lo<=lift["x"]<=hi:return None
    floor=min(stops(lift),key=lambda y:abs(y-boss.floor_px))
    return floor if abs(floor-boss.floor_px)<=TILE else None

def lock_for_boss(room,player,boss):
    room._lift_boss=boss
    secure_cabins(room,player)

def secure_cabins(room,player):
    # If combat begins while a cabin is moving, return its rider to the
    # arena landing rather than trapping the rider between floors.
    for lift in room.lifts:
        floor=boss_stop(room,lift)
        if floor is None or not lift["riding"]:continue
        lift["target"]=floor
        if abs(lift["y"]-floor)<.01:
            lift["y"]=floor;lift["riding"]=False
            player.x=lift["x"]-player.w/2
            player.y=floor-player.h
            player.vx=player.vy=0
            player.on_ground=True
            player.last_safe=(player.x,player.y)

def locked_near(room,p):
    return any(boss_stop(room,l) is not None and abs(p.cx-l["x"])<=48
               and abs(p.y+p.h-boss_stop(room,l))<20 for l in room.lifts)

def near(room,p,direction=0):
    if room.active_doors or any(l["riding"] for l in room.lifts):return None
    feet=p.y+p.h
    result=[]
    for l in room.lifts:
        if boss_stop(room,l) is not None:continue
        if l["y"]!=l["target"] or abs(p.cx-l["x"])>48:continue
        floors=stops(l);idx=min(range(len(floors)),key=lambda i:abs(floors[i]-feet))
        if abs(feet-floors[idx])>=12:continue
        if direction and not 0<=idx+direction<len(floors):continue
        result.append((abs(p.cx-l["x"]),l))
    return min(result,key=lambda p:p[0])[1] if result else None

def use(room,p,direction=0):
    l=near(room,p,direction)
    if l is None:return False
    floors=stops(l)
    i=min(range(len(floors)),key=lambda i:abs(floors[i]-(p.y+p.h)))
    if not direction:direction=1 if i==0 else -1
    j=i+direction
    if not 0<=j<len(floors):return False
    # Call an empty cabin first. Only move the player when it is present.
    if abs(l["y"]-floors[i])>.01:
        l["target"]=floors[i];l["riding"]=False
    else:
        l["target"]=floors[j];l["riding"]=True
        p.x=l["x"]-p.w/2;p.y=l["y"]-p.h;p.vx=p.vy=0
    return True

def shaft(room,x,y):
    return any(abs(x-l["x"])<160 and l["high"]-96<=y<=l["low"]+32 for l in room.lifts)

def relocate_treasures(room):
    # Preserve the spawn's contents, ordering, and existing optional metadata.
    occupied=[(x,y) for _,x,y,_ in room.spawns]
    result=[]
    for i,(ch,x,y,extra) in enumerate(room.spawns):
        if ch not in ("W","H") or not shaft(room,x,y):
            result.append((ch,x,y,extra));continue
        tx,fy=int(x//TILE),round(y/TILE)
        found=None
        for radius in (12,24,48):
            candidates=[]
            for col in range(max(2,tx-radius),min(room.w-2,tx+radius+1)):
                for row in range(max(3,fy-6),min(room.h-1,fy+7)):
                    xx,yy=col*TILE+TILE/2,row*TILE
                    if shaft(room,xx,yy):continue
                    if not all(room.tile(col+d,row)=="#" and room.tile(col+d,row-1)=="." and room.tile(col+d,row-2)=="." for d in (-1,0,1)):continue
                    if any(k!=i and abs(xx-ox)<96 and abs(yy-oy)<70 for k,(ox,oy) in enumerate(occupied)):continue
                    candidates.append((abs(col-tx)+2*abs(row-fy),col,row))
            if candidates:
                _,col,row=min(candidates);found=(col*TILE+TILE/2,row*TILE);break
        if found is None:
            # Never put a treasure in the shaft if an appropriate floor is absent.
            continue
        occupied[i]=found;result.append((ch,*found,extra))
    room.spawns=result

def controls(g):
    p,r,inp=g.player,g.room,g.inp
    if not r.lift_near(p):return False
    up,down=inp.pressed("spring"),inp.pressed("brace")
    if not (up or down):return False
    inp.pressed_set.discard("spring");inp.pressed_set.discard("brace")
    if up!=down and r.use_lift(p,-1 if up else 1):
        g.sfx.play("lift")
    return True
