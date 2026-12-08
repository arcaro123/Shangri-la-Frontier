"""N4: isolated guardian practice, fixed equipment and local personal records.
A training session never writes a campaign checkpoint or grants campaign rewards.
"""
from collections import OrderedDict
from copy import deepcopy
import math,random
import pygame
from . import bestiary as B
from .settings import TILE

SEED=31749
REV="standard-v1"
TITLE="SALA DE DESAFIAMENTS"
def roster():
    from .levels import LEVELS
    from .minibosses import MINI_TYPES
    kinds={}
    for level,cfg in enumerate(LEVELS):
        for kind in cfg["bosses"]:
            cls={"boss1":"DragonBoss","boss2":"KingBoss"}.get(kind)
            if cls is None and kind in MINI_TYPES:cls=MINI_TYPES[kind].__name__
            if cls in B.INDEX:kinds.setdefault(cls,(level,kind))
    return [(key,B.INDEX[key][1],B.INDEX[key][2],*kinds[key]) for key in B.INDEX if key in kinds]
def unlocked(g,key):
    return bool(g.meta.get("bestiary",{}).get(key,{}).get("seen"))
def records(meta):
    data=meta.setdefault("longquest",{}).setdefault("challenge_n4",{})
    if not isinstance(data,dict):data={};meta["longquest"]["challenge_n4"]=data
    table=data.setdefault(REV,{})
    if not isinstance(table,dict):table={};data[REV]=table
    return table
def info(meta,key):
    row=records(meta).get(key,{})
    if not isinstance(row,dict):row={}
    def count(k):return max(0,row[k]) if type(row.get(k)) is int else 0
    return {"attempts":count("attempts"),"wins":count("wins"),"best_ms":count("best_ms")}
def fmt(ms):
    return f"{ms//60000:02d}:{(ms//1000)%60:02d}.{ms%1000//100}" if ms else "—"
def active(g):return getattr(g,"_n4_snapshot",None) is not None
def open_menu(g):
    if not g.in_hub or active(g):return
    g._n4_select=0;g._n4_result=None;g.mode="challenge_menu"
def kit(meta):
    # Fresh progression, no inherited masteries, relics, ascension or buffs.
    return {k:([] if isinstance(v,list) else {} if isinstance(v,dict) else 0 if type(v) is int else deepcopy(v)) for k,v in meta.items()}
def restore(g):
    snap=g._n4_snapshot
    t=g.real_t;running=g.running;screen=g.screen
    rng=g._n4_rng
    g.__dict__.clear();g.__dict__.update(snap)
    g.real_t=t;g.running=running;g.screen=screen
    random.setstate(rng)
    g.inp.clear()
def start(g,index):
    rows=roster()
    if active(g) or not g.in_hub or not 0<=index<len(rows):return False
    key,title,src,level,kind=rows[index]
    if not unlocked(g,key):return False
    from .game import CLASS_BY_ID
    snapshot=dict(vars(g));g._n4_snapshot=snapshot;g._n4_rng=random.getstate()
    try:
        # New mutable runtime containers before loading. Keep display, input,
        # fonts and sound; never duplicate an SDL device.
        g.meta=kit(snapshot["meta"]);g.opts=dict(snapshot["opts"]);g.opts["perma"]=False
        g.chunks=OrderedDict();g.bg_cache={};g.amb_cur=list(g.amb_cur)
        g.reset_progress(SEED);g.class_id="espadatxi"
        g.player.apply_class(CLASS_BY_ID[g.class_id]);g.meta["unlocked"]=list(g.player.weapons)
        g._n4_key=key;g._n4_index=index;g._n4_time=0.;g._n4_won=False
        g._n4_original_hp=g.player.max_hp;g._n4_started=False
        # The real level generator supplies the boss and its existing arena.
        g.load_level(level)
        boss=next((e for e in g.enemies if type(e).__name__==key and e.boss),None)
        if boss is None:raise ValueError("Arena no disponible")
        g.enemies=[boss];g._n4_boss=boss
        for field in ("chests","pickups","drops","traps","turrets","level_traps","benches","npcs","hub_objs","expedition_objects","projs","hazards"):
            setattr(g,field,[])
        g.amb=[];g.amb_active=None;g.room.portal=None;g.room.lifts=[]
        g.room.active_doors=set();g.room._lift_boss=None
        p=g.player;left,right=boss.arena
        # Find a genuine clear floor position inside the arena. Never edit tiles.
        for x in range(int(left+2*TILE),int(right-2*TILE),TILE):
            p.x=x-p.w/2;p.y=boss.floor_px-p.h
            if abs(x-boss.cx)>=100 and not any(g.room.rect_has_tile(p.rect,ch) for ch in ("#","S")):break
        else:raise ValueError("No hi ha una entrada lliure")
        p.last_safe=(p.x,p.y);p.vx=p.vy=0
        g.mode="play";g.fade=.35;g.room_title_t=0;g.iris=None
        g.update_camera(0,snap=True);g.inp.clear()
        return True
    except Exception as exc:
        restore(g);g._n4_error="No s'ha pogut preparar aquesta arena."
        # Keep the error visible in CI diagnostics; never silently lose the hub.
        print("N4 preparation:",repr(exc))
        return False
def finish(g,result):
    key=g._n4_key;elapsed=max(1,round(g._n4_time*1000));index=g._n4_index
    restore(g)
    g._n4_select=index;g.mode="challenge_menu"
    if result=="abandon":g._n4_result=None;return
    row=info(g.meta,key);row["attempts"]+=1
    if result=="win":
        row["wins"]+=1
        row["best_ms"]=min(row["best_ms"] or elapsed,elapsed)
    records(g.meta)[key]=row
    g._n4_result=(result,elapsed,key);g.save_meta()
def menu_update(g):
    inp=g.inp;rows=roster();n=len(rows)
    if inp.pressed("m_back") or inp.pressed("pause"):
        g.mode="pause";g.menu_sel=0;g._n4_result=None;return
    if not n:return
    if inp.pressed("m_down"):g._n4_select=(g._n4_select+1)%n;g._n4_result=None
    if inp.pressed("m_up"):g._n4_select=(g._n4_select-1)%n;g._n4_result=None
    if inp.pressed("attack"):
        pos=pygame.mouse.get_pos()
        for i in range(n):
            if pygame.Rect(28,108+i*44,364,40).collidepoint(pos):
                g._n4_select=i;g._n4_result=None;return
        if not pygame.Rect(472,439,436,48).collidepoint(pos):return
    elif not inp.pressed("m_ok"):return
    if unlocked(g,rows[g._n4_select][0]):start(g,g._n4_select)
def draw(g):
    from . import interface_theme as UI
    r=B.Native(g.screen);rows=roster();gold=(222,195,139);pale=(223,226,228);muted=(153,165,175);panel=(24,32,43);line=(75,84,95)
    r.rect((0,0,960,540),(16,22,31))
    r.text(TITLE,28,21,32,gold)
    r.text("Entrenament independent · equip fix · rècords personals",28,59,20,muted)
    r.text("GUARDIANS DESCOBERTS",28,87,16,gold)
    if not rows:return
    for i,(key,title,src,level,kind) in enumerate(rows):
        y=108+i*44;seen=unlocked(g,key)
        r.rect((28,y,364,40),(63,55,43) if i==g._n4_select else panel,gold if i==g._n4_select else line)
        if seen:r.portrait(src,(35,y+3,44,34))
        else:r.text("?",56,y+8,23,muted,align="center")
        UI.text(r,title if seen else "Guardià desconegut",90,y+11,21,pale if seen else muted,290)
    key,title,src,level,kind=rows[g._n4_select];seen=unlocked(g,key)
    r.rect((411,108,521,389),panel,line)
    if seen:
        r.portrait(src,(442,127,162,165))
        UI.text(r,title,619,133,26,gold,298)
        row=info(g.meta,key)
        r.text("MILLOR TEMPS",619,177,17,muted)
        r.text(fmt(row["best_ms"]),619,198,38,pale)
        r.text(f"{row['wins']} victòries / {row['attempts']} intents",619,249,21,pale)
        r.wrap("Equipament inicial d'espadatxí. Mateixa arena i regles per a tots els intents.",444,313,452,20,pale)
        result=getattr(g,"_n4_result",None)
        if result and result[2]==key:r.text(("Repte superat · " if result[0]=="win" else "Intent finalitzat · ")+fmt(result[1]),690,386,22,gold,align="center")
    else:
        r.text("?",671,159,78,muted,align="center")
        r.wrap("Descobreix aquest guardià durant una expedició per desbloquejar-ne l'entrenament.",444,276,450,21,pale)
    r.rect((472,439,436,48),(70,61,44) if seen else (38,44,51),gold if seen else line)
    r.text("Començar repte" if seen else "Encara bloquejat",690,453,23,gold if seen else muted,align="center")
    r.text(getattr(g,"_n4_error",""),480,498,17,gold,align="center")
    r.text("Amunt / Avall · Enter o clic · Esc Tornar",480,518,17,muted,align="center")
def pause_draw(g):
    r=B.Native(g.screen);r.rect((230,142,500,250),(17,24,33),(178,154,103))
    r.text("DESAFIAMENT EN PAUSA",480,165,28,(224,198,144),align="center")
    for i,label in enumerate(("Continuar","Abandonar i tornar")):
        y=227+i*60;r.rect((278,y,404,48),(64,56,44) if g.menu_sel==i else (32,40,52),(109,104,96))
        r.text(label,480,y+13,23,(223,226,228),align="center")
def pause_update(g):
    inp=g.inp
    if inp.pressed("pause") or inp.pressed("m_back"):g.mode="play";return
    if inp.pressed("m_up") or inp.pressed("m_down"):g.menu_sel=1-g.menu_sel
    selected=None
    if inp.pressed("m_ok"):selected=g.menu_sel
    elif inp.pressed("attack"):
        for i in range(2):
            if pygame.Rect(278,227+i*60,404,48).collidepoint(pygame.mouse.get_pos()):selected=i
    if selected==0:g.mode="play"
    elif selected==1:finish(g,"abandon")
def install(Game):
    for name in ("save","save_meta","save_settings","record_expedition","interact","update_ambush"):
        old=getattr(Game,name)
        def guarded(g,*a,old=old,**kw):
            if not active(g):return old(g,*a,**kw)
        setattr(Game,name,guarded)
    old_items=Game.menu_items;old_do=Game.do_menu
    def items(g):
        result=old_items(g)
        if g.mode=="pause" and g.in_hub and not active(g) and not getattr(g,"_pause_archive",False):
            return result[:2]+[("Sala de desafiaments","challenge_n4")]+result[2:]
        return result
    def action(g,act):
        if act=="challenge_n4":return open_menu(g)
        return old_do(g,act)
    Game.menu_items=items;Game.do_menu=action
    old_boss=Game.on_boss_dead
    def boss_done(g,e):
        if not active(g):return old_boss(g,e)
        if e is g._n4_boss:
            old_boss(g,e);g._n4_won=True
            g.pickups=[];g.drops=[]
    Game.on_boss_dead=boss_done
    old_update=Game.update
    def update(g,dt):
        if g.mode=="challenge_menu":return menu_update(g)
        if active(g):
            if g.mode=="pause":return pause_update(g)
            # Map, portals, inventory menus and permanent progression are disabled.
            g.inp.pressed_set.discard("map")
            if g.mode=="play" and not g.inp.pressed("pause"):
                if g._n4_boss.awake:g._n4_started=True
                if g._n4_started:g._n4_time+=min(.075,max(0.,dt))
            old_update(g,dt)
            if g._n4_won:finish(g,"win")
            elif g.player.dead or g.mode=="dead":finish(g,"loss")
            return
        return old_update(g,dt)
    Game.update=update
    old_draw=Game.draw
    def render(g):
        if g.mode=="challenge_menu":
            pygame.mouse.set_visible(True);return draw(g)
        old_draw(g)
        if active(g):
            if g.mode=="pause":pause_draw(g)
            else:
                r=B.Native(g.screen);r.rect((354,10,252,31),(20,28,37),(129,114,81))
                r.text("ENTRENAMENT · "+fmt(round(g._n4_time*1000)),480,18,19,(222,195,139),align="center")
    Game.draw=render
