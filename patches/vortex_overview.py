"""Read-only expedition graph and non-mutating equipment comparison."""
import pygame
from . import vortex_routes as VR, vortex_gear as GEAR, vortex_attunements as VA
from . import longquest
from .levels import NEXT, LEVELS
from .bestiary import Native
from . import interface_theme as UI
MODE="vortex_route_map"
GOLD=(224,191,127);PAPER=(225,229,234);MUTED=(156,174,189)
GREEN=(139,201,158);BLUE=(143,186,225)
POS={0:(115,235),1:(297,145),2:(297,325),3:(479,145),4:(479,325),6:(661,145),7:(661,325),5:(843,235)}
def stats(item):
    """Only unconditional item affixes. No player mutation, random draws,
    cooldown consumption or misleading assumptions about conditional effects."""
    w=dict(GEAR.WEAPONS[item["id"]])
    w["wid"]=item["id"]
    for key in item["mods"]:
        _,_,_,field,op,value,cond,_=GEAR.AFFIXES[key]
        if cond=="always" and field in ("dmg","startup","recovery") and op=="mul":w[field]*=value
    if item["q"]==4:
        if item["id"]=="bacul_foc":w["dmg"]*=.88
        if item["id"]=="tom_llamps":w["dmg"]*=.90
        if item["id"]=="gran":w["startup"]*=1.12
    from .combat_polish import balance
    balance(w,GEAR.WEAPONS[item["id"]])
    return (w["dmg"],w["startup"]+w["active"]+w["recovery"])
def map_data(g):
    path=VR.history(g)
    current=g.level_no
    if current not in path:path=path+[current]
    nexts=VR.options(g,current) if not LEVELS[current]["final"] else []
    steps={(a,b) for a,b in zip(path,path[1:])}
    nodes={n:("current" if n==current else "visited" if n in path else "next" if n in nexts else "unknown") for n in POS}
    altars=set()
    for key in VA.choices(g):
        if isinstance(key,str) and ":" in key:
            try:altars.add(int(key.rsplit(":",1)[1]))
            except ValueError:pass
    return path,steps,nodes,altars
def open_map(g):
    if getattr(g,"in_hub",True) or getattr(g,"_n4_snapshot",None) is not None:return False
    g.mode=MODE;return True
def draw(g):
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("MAPA DE L’EXPEDICIÓ",28,16,30,GOLD)
    r.text("Ruta actual · Les destinacions es trien al refugi",28,59,18,MUTED)
    path,steps,nodes,altars=map_data(g)
    for a,choices in NEXT.items():
        for b in choices:
            if a not in POS or b not in POS:continue
            color=GREEN if (a,b) in steps else BLUE if a==g.level_no and nodes[b]=="next" else (55,67,81)
            pygame.draw.line(g.screen,color,POS[a],POS[b],3 if (a,b) in steps else 2)
    for n,(x,y) in POS.items():
        status=nodes[n];c={"current":GOLD,"visited":GREEN,"next":BLUE,"unknown":(101,114,127)}[status]
        box=pygame.Rect(x-76,y-39,152,78)
        r.rect(box,(37,44,47) if status=="current" else (25,33,45),c)
        UI.text(r,longquest.BIOMES[n],x,y-30,18,c,140,"center")
        label=("Actual" if status=="current" else "Visitat" if status=="visited" else "Sortida possible" if status=="next" else "No visitat")
        r.text(label,x,y-6,14,PAPER,align="center")
        detail=("Guardià superat" if VR.completed(g,n) else "Altar activat" if n in altars else "Grau "+str(LEVELS[n]["tier"]+1))
        UI.text(r,detail,x,y+14,13,MUTED,140,"center")
    UI.text(r,"Ruta: "+" · ".join(longquest.BIOMES[n] for n in path),480,414,17,PAPER,912,"center")
    r.text("Verd: visitat · Blau: disponible · Daurat: actual",480,447,17,MUTED,align="center")
    r.text("Els altars i guardians reflecteixen el desament actual.",480,474,16,MUTED,align="center")
    r.text("Esc Tornar a la pausa",480,509,18,GOLD,align="center")
def install(Game):
    old_items,old_do=Game.menu_items,Game.do_menu
    def items(g):
        rows=old_items(g)
        if g.mode=="pause" and not getattr(g,"in_hub",True) and getattr(g,"room",None) is not None and not getattr(g,"_n4_snapshot",None) and not getattr(g,"_pause_archive",False):
            return rows[:2]+[("Mapa de l’expedició","vortex_route_map")]+rows[2:]
        return rows
    def action(g,act):
        if act=="vortex_route_map":return open_map(g)
        return old_do(g,act)
    Game.menu_items=items;Game.do_menu=action
    old_update,old_draw=Game.update,Game.draw
    def update(g,dt):
        if g.mode==MODE:
            if g.inp.pressed("m_back") or g.inp.pressed("pause"):g.mode="pause";g.menu_sel=0
            return
        return old_update(g,dt)
    def render(g):
        if g.mode==MODE:return draw(g)
        return old_draw(g)
    Game.update=update;Game.draw=render
