"""M4: rare architectural landmarks and persistent discoveries.
Optional, deterministic, no modifications to terrain, spawn tables, portals or bosses.
"""
import random,math
from functools import lru_cache
import pygame
from .settings import TILE
from . import expedition_features as EF, longquest, chronicle, sprites as SPR

# One possible landmark per expedition, appropriate to its destination.
# Titles remain hidden from the player's journal until the first visit.
SITES={
 "routes":("Sala dels fanals perduts",(0,1),(200,158,92),
           "Una antiga estació de camins conserva els fanals que guiaven els primers viatgers.",
           "Les marques dels fanals indicaven refugis, no tresors.",
           "Restaurar els fanals",18),
 "glasshouse":("Hivernacle de la llum",(2,3),(114,194,152),
           "Sota una volta de vidre, un petit jardí ha sobreviscut a la caiguda del regne.",
           "Els cuidadors conservaven llavors per als futurs refugis.",
           "Recuperar el jardí",16),
 "observatory":("Observatori de la ressonància",(4,5),(162,153,225),
           "Un mecanisme de pedra i cristall gira al voltant d'un astre suspès.",
           "L'instrument registrava els ecos entre les vuit regions.",
           "Reactivar el mecanisme",22),
 "tides":("Arxiu de les marees",(6,7),(106,181,201),
           "Els armaris de pedra amaguen un testimoni preservat de l'antiga ciutat.",
           "L'arxiu explica com els habitants van salvar els seus records.",
           "Restaurar el testimoni",20),
}
KINDS=tuple(SITES)
def memory(meta):
    data=longquest.state(meta).setdefault("landmarks_m4",{})
    if not isinstance(data,dict):
        data={};longquest.state(meta)["landmarks_m4"]=data
    for k in ("visited","restored"):
        if not isinstance(data.get(k),list):data[k]=[]
        data[k]=list(dict.fromkeys(x for x in data[k] if isinstance(x,str) and x in SITES))
    return data

def plan(seed):
    # Stable across revisits and loading; do not touch the game's RNG stream.
    rng=random.Random(int(seed)*8261+401)
    if rng.random()>=.36:return None
    kind=rng.choice(KINDS)
    return kind,rng.choice(SITES[kind][1])

def clearance(room,x,y):
    tx,fy=int(x//TILE),int(y//TILE)
    # A full 9-tile wide and 5-tile high alcove for the 288x160 silhouette.
    if tx<5 or tx>=room.w-5 or fy<6 or fy>=room.h:return False
    if not all(room.tile(tx+d,fy)=="#" and all(room.tile(tx+d,fy-h)=="." and not room.secret_hidden(tx+d,fy-h) for h in range(1,6)) for d in range(-4,5)):return False
    if any(a["tx0"]-4<=tx<=a["tx1"]+4 and abs(y-a["floor_px"])<320 for a in room.arenas):return False
    if any(abs(x-l["x"]*TILE)<180 and abs(y-k*TILE)<210 for l in room.lifts for k in (l["high"],l["low"])):return False
    return True

def candidates(g):
    room=g.room
    spots=EF.candidates(room)
    others=g.expedition_objects
    spawns=[(x,y) for _,x,y,_ in room.spawns]+[room.start]+([room.portal] if room.portal else [])
    return [(x,y) for x,y in spots if clearance(room,x,y)
            and all(abs(x-o["x"])>300 or abs(y-o["y"])>190 for o in others)
            and all(abs(x-a)>200 or abs(y-b)>190 for a,b in spawns)]

def prepare(g):
    if g.in_hub or g.in_sanct:return
    proposal=plan(g.seed)
    if proposal is None or proposal[1]!=g.level_no:return
    kind,level=proposal
    # Saved layout chosen before the visit stays unchanged, including no-site.
    layouts=g.expedition_state.setdefault("landmarks_m4_layout",{})
    key=str(g.seed)+":"+str(level)
    if key not in layouts:
        # Legacy checkpoints keep their old world layout.
        if getattr(g,"_restoring",False):layouts[key]=None
        else:
            legal=candidates(g)
            rng=random.Random(g.seed*8191+level*31+52)
            layouts[key]=list(rng.choice(legal)) if legal else None
    pos=layouts[key]
    if not isinstance(pos,(list,tuple)) or len(pos)!=2 or not clearance(g.room,*pos):return
    x,y=pos
    g.expedition_objects.append(dict(key="m4:"+kind,kind=kind,name=SITES[kind][0],
        prop="grave",effect="event",x=x,y=y))

def visit(g,o):
    m=memory(g.meta);kind=o["kind"]
    if kind not in m["visited"]:
        m["visited"].append(kind)
        chronicle.note(g.meta,"landmark",kind)
        g.save_meta()

def resolve(g,index):
    o=g.event_selected;k=o["kind"];m=memory(g.meta);s=EF.status(g,o)
    if index==2 or s.get("done"):g.mode="play";return
    if index not in (0,1):return
    if not EF.close(g,o,85) or not g.room.line_clear(g.player.cx,g.player.cy,o["x"],o["y"]-24):
        g.mode="play";return
    if EF.nearby_enemies(g,o):
        g.event_notice="Encara hi ha enemics a prop.";return
    visit(g,o)
    if index==1:
        if k in m["restored"]:
            g.event_notice="Ja has restaurat aquest testimoni.";return
        cost=SITES[k][6]
        if g.player.cells<cost:g.event_notice="No tens prou cel·les.";return
        g.player.cells-=cost
        m["restored"].append(k);g.meta["fragments"]+=1
        chronicle.note(g.meta,"landmark_restored",k)
        if k=="routes":EF.reveal(g,o["x"],o["y"],22)
        elif k=="glasshouse":g.player.hp=min(g.player.max_hp,g.player.hp+g.player.max_hp*.25)
        elif k=="observatory":EF.reveal(g,o["x"],o["y"],18)
        else:EF.reveal(g,o["x"],o["y"],12)
        g.show_msg("Testimoni restaurat · +1 fragment",3)
    else:
        EF.reveal(g,o["x"],o["y"],8)
        g.show_msg("Descoberta anotada a la crònica",3)
    # One resolution in this expedition. A surveyed site can be restored on a
    # subsequent expedition; restored reward can never be collected twice.
    s["done"]=True
    g.mode="play";g.sfx.play("pickup");g.save_meta();g.save()

@lru_cache(maxsize=8)
def architecture(kind,restored=False):
    return SPR.load(f"art_revision/site_{kind}_{int(restored)}.png")

def world(g,o,cam):
    x,y=int(o["x"]-cam[0]),int(o["y"]-cam[1])
    s=g.screen
    if not -150<x<s.get_width()+150 or not -10<y<s.get_height()+180:return
    m=memory(g.meta);kind=o["kind"];restored=kind in m["restored"]
    im=architecture(kind,restored)
    s.blit(im,(x-144,y-160))
    # Quiet motion and illumination use the game's existing quality control.
    if getattr(g,"_perf_level",0)<2:
        c=SITES[kind][2];t=g.real_t
        SPR.glow(s,x,y-80,c,84,.34 if restored else .22)
        for i in range(4):
            px=x+round(math.sin(t*.7+i*2.1)*90);py=y-35-round((t*6+i*25)%95)
            pygame.draw.rect(s,c,(px,py,2,2))
    if abs(g.player.cx-o["x"])<220 and abs(g.player.cy-o["y"])<170:
        g.world_labels.append((o["x"],o["y"]-165,o["name"],SITES[kind][2]))

def event_draw(g):
    from .bestiary import Native
    r=Native(g.screen);o=g.event_selected;k=o["kind"];title,_,c,desc,lore,label,cost=SITES[k]
    restored=k in memory(g.meta)["restored"]
    r.rect((0,0,960,540),(16,22,31))
    r.text("LOCALITZACIÓ EXCEPCIONAL",480,21,20,(225,191,133),align="center")
    pygame.draw.rect(g.screen,(26,34,43),(30,62,302,183),border_radius=4)
    g.screen.blit(architecture(k,restored),(37,78))
    r.text(title,352,64,28,(231,224,210))
    r.wrap(desc,352,105,566,20,(180,192,201))
    r.wrap(lore,352,169,566,19,c)
    benefit={"routes":"Revela una àrea extensa","glasshouse":"Recupera un 25% de vida","observatory":"Revela una àrea de ressonància","tides":"Revela les galeries adjacents"}[k]
    rows=(("Examinar el testimoni","Anota el lloc i revela els voltants"),
          (label,"Ja restaurat" if restored else f"{cost} cel·les · +1 fragment únic · {benefit}"),
          ("Marxar","Pots tornar més endavant"))
    for i,(name,detail) in enumerate(rows):
        y=255+i*67
        r.rect((91,y,778,60),(59,55,43) if g.event_choice==i else (25,32,43),c if g.event_choice==i else (72,83,94))
        r.text(name,480,y+5,23,(223,226,228),align="center")
        r.text(detail,480,y+33,17,(159,171,183),align="center")
    r.text(getattr(g,"event_notice",""),480,465,18,(244,171,128),align="center")
    r.text("Amunt / Avall Seleccionar · Enter Confirmar · Esc Tornar",480,506,18,(159,171,183),align="center")

def journal(g):
    from .bestiary import Native
    r=Native(g.screen);m=memory(g.meta)
    r.rect((0,0,960,540),(17,24,33))
    r.text("CRÒNICA · LOCALITZACIONS EXCEPCIONALS",480,29,25,(225,191,133),align="center")
    r.text("Només es mostren els llocs que has visitat",480,67,18,(156,174,183),align="center")
    if not m["visited"]:r.text("Encara no has descobert cap localització excepcional.",480,238,23,(156,174,183),align="center")
    for j,k in enumerate(m["visited"]):
        x=39+(j%2)*447;y=104+(j//2)*180
        title,_,c,desc,lore,label,cost=SITES[k]
        r.rect((x,y,435,170),(27,35,44),c)
        im=pygame.transform.scale(architecture(k,k in m["restored"]),(144,80))
        g.screen.blit(im,(x+8,y+46))
        r.text(title,x+10,y+9,21,(228,218,191))
        r.wrap(lore,x+165,y+43,257,17,(180,191,197))
        r.text("Restaurada" if k in m["restored"] else "Descoberta",x+165,y+139,18,c)
    r.text("A / D Canviar pestanya · Esc Tornar",480,503,18,(156,174,183),align="center")

def install():
    old_prepare=EF.prepare;old_draw=EF.draw;old_activate=EF.activate
    old_resolve=EF.event_resolve;old_event_draw=EF.event_draw
    def setup(g):
        old_prepare(g);prepare(g)
    def draw(g,cam):
        original=g.expedition_objects
        special=[o for o in original if o["kind"] in SITES]
        try:
            g.expedition_objects=[o for o in original if o["kind"] not in SITES]
            old_draw(g,cam)
        finally:g.expedition_objects=original
        if not g.in_hub and not g.in_sanct:
            for o in special:world(g,o,cam)
    def activate(g,o):
        if o["kind"] not in SITES:return old_activate(g,o)
        if not EF.close(g,o,85) or not g.room.line_clear(g.player.cx,g.player.cy,o["x"],o["y"]-24):return
        visit(g,o);old_activate(g,o)
    def choose(g,index):
        if g.event_selected["kind"] in SITES:return resolve(g,index)
        return old_resolve(g,index)
    def event(g):
        if g.event_selected["kind"] in SITES:return event_draw(g)
        return old_event_draw(g)
    EF.prepare=setup;EF.draw=draw;EF.activate=activate;EF.event_resolve=choose;EF.event_draw=event
