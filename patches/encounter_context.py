"""Contextual encounters layered over the existing expedition features.
Stable choices per seed/level, legacy keys retained, no changes to terrain or spawns.
"""
import random
from . import chronicle, longquest, relics
from . import expedition_features as EF

NEW_EVENTS=(
 ("cartographer","Cartògraf errant","Un mapa incomplet descansa sobre una caixa de viatge.","Consultar les marques","Comprar la cartografia","crate","lamp","pot"),
 ("spring","Font oblidada","Un petit brollador encara conserva aigua clara.","Beure de la font","Netejar el brollador","puddle","fern","crystal"),
 ("memorial","Memorial dels caminants","Les inscripcions recorden els habitants dels antics refugis.","Llegir els noms","Restaurar les inscripcions","grave","lamp","pot"),
)
NEW_INDEX={e[0]:e for e in NEW_EVENTS}
PREF=(
 ("traveler","merchant","refuge","memorial"),
 ("missing","merchant","market","cartographer"),
 ("creature","altar","traveler","spring"),
 ("refuge","library","traveler","spring"),
 ("library","chamber","altar","cartographer"),
 ("chamber","library","refuge","memorial"),
 ("chamber","missing","market","memorial"),
 ("missing","library","creature","cartographer"),
)
DETAILS={
 "cartographer":("Revela els voltants immediats","Paga 15 cel·les per descobrir una àrea més extensa"),
 "spring":("Recupera un 15% de vida","Paga 12 cel·les; les fonts futures curaran més"),
 "memorial":("Llegeix el testimoni i revela els voltants","Paga 10 cel·les per restaurar un testimoni persistent"),
 "merchant":("Recuperar un 25% de vida","Recuperar un flascó"),
 "market":("Recuperar un 25% de vida","Recuperar un flascó"),
 "traveler":("Revelar una part del mapa","Recompensa de 25 cel·les al següent refugi"),
 "altar":("Revelar una part del mapa","Perds un 15% de la vida màxima; guanyes 25 cel·les"),
 "library":("Revelar una àrea del mapa","Guanyes un fragment persistent"),
 "creature":("Observa sense emportar-te-la","La criatura t’acompanya durant aquest bioma"),
 "chamber":("Guanyes 35 cel·les si la zona és lliure","Revela els voltants sense reclamar el premi"),
 "refuge":("Recuperar un 20% de vida","Revela una part del mapa"),
 "missing":("Revela una part del mapa","Recompensa de 25 cel·les al següent refugi"),
}
CONTEXT=(
 "Les antigues galeries encara conserven marques de viatgers.",
 "Entre les vies abandonades queden provisions i eines dels miners.",
 "La vegetació cobreix els camins que unien els refugis.",
 "El gel ha conservat restes d’expedicions anteriors.",
 "Els cristalls repeteixen els ecos dels qui van creuar les coves.",
 "Els testimonis del regne es barregen amb la llum de les galeries.",
 "Les velles portes de la fortalesa oculten rastres de caravanes.",
 "Les ruïnes de la ciutat conserven objectes arrossegats per l’aigua.",
)
def memory(meta):
    a=longquest.state(meta).setdefault("encounters_v2",{})
    if not isinstance(a,dict):
        a={};longquest.state(meta)["encounters_v2"]=a
    for k in ("recent","choices","deliveries","memorials"):
        if not isinstance(a.get(k),list):a[k]=[]
    return a

def run(g):
    a=g.expedition_state.setdefault("encounters_v2",{})
    if not isinstance(a,dict):
        a={};g.expedition_state["encounters_v2"]=a
    if not isinstance(a.get("levels"),dict):a["levels"]={}
    if not isinstance(a.get("recent"),list):a["recent"]=[]
    return a

def choose(rng,level,recent,previous,exclude):
    options=[e[0] for e in EF.EVENTS if e[0] not in exclude]
    fresh=[k for k in options if k not in recent[-3:]]
    if fresh:options=fresh
    weights=[(5 if k in PREF[level] else 1)*(1 if k not in previous[-5:] else .3) for k in options]
    return rng.choices(options,weights=weights,k=1)[0]

def schedule(g,base,legacy=False):
    a=run(g);key="%s:%s"%(g.seed,g.level_no);saved=a["levels"].get(key)
    ambient=[o for o in base if o["effect"]!="event"]
    old=[o for o in base if o["effect"]=="event"]
    if isinstance(saved,list):return ambient+[dict(o) for o in saved]
    # Preserve vanilla placements for a restored legacy level or existing event state.
    if legacy:
        events=old
    else:
        rng=random.Random(g.seed*1051+g.level_no*7151+96)
        recent=a["recent"];prior=memory(g.meta)["recent"]
        spots=[(o["x"],o["y"]) for o in old]
        # Never force an encounter in an arena or hidden pocket. After two empty
        # levels, try one legal position from the original candidate generator.
        if not spots and a.get("quiet",0)>=2:
            candidates=EF.candidates(g.room);rng.shuffle(candidates)
            spots=[pos for pos in candidates if all(abs(pos[0]-o["x"])>200 or abs(pos[1]-o["y"])>110 for o in ambient)][:1]
        events=[]
        for x,y in spots[:2]:
            k=choose(rng,g.level_no,recent,prior,[o["kind"] for o in events])
            e=EF.EVENT_INDEX[k]
            events.append(dict(key=k+":0",kind=k,name=e[1],prop=e[5],effect="event",x=x,y=y))
    a["levels"][key]=[dict(o) for o in events]
    a["recent"]=(a["recent"]+[o["kind"] for o in events])[-6:]
    a["quiet"]=0 if events else min(2,a.get("quiet",0)+1)
    return ambient+events

def text(g,o):
    k=o["kind"];e=EF.EVENT_INDEX[k];a=memory(g.meta)
    title=e[1];desc=e[2]
    choices=list(e[3:5]);details=list(DETAILS[k])
    if k in ("merchant","market"):
        costs=(18,30) if k=="merchant" else (12,22)
        choices=["Medicina · %d cel·les"%relics.price(g.meta,costs[0]),"Flascó · %d cel·les"%relics.price(g.meta,costs[1])]
    if k in ("traveler","missing") and g.expedition_state.get("pending_"+k):
        details[1]="Ja tens una promesa d’aquest tipus pendent"
    if k=="missing" and "missing" in a["deliveries"]:
        title="Rastre d’una altra caravana";desc="El sarró porta la mateixa marca que el que vas retornar al refugi."
    elif k=="traveler" and "traveler" in a["deliveries"]:
        title="Un altre caminant";desc="El viatger ha sentit parlar del camí segur cap al refugi."
    elif k=="library" and longquest.state(g.meta).get("exploration_v2",{}).get("records"):
        title="Arxiu dels caminants";desc="Alguns símbols coincideixen amb els records de les cambres secretes."
    if k=="spring" and a.get("spring_restored"):
        desc="El brollador és net gràcies a una restauració anterior."
        details=["Recupera un 25% de vida","Ja has restaurat la xarxa de fonts"]
    if k=="memorial" and g.level_no in a["memorials"]:
        details[1]="Aquest testimoni ja està restaurat"
    return title,desc,choices,details

from functools import lru_cache

THEMES=("coves","mines","panta","gel","cristall","tron","fortalesa","cripta")
ACCENTS={
 "merchant":(187,143,87),"market":(187,143,87),"missing":(187,143,87),
 "altar":(169,135,210),"chamber":(169,135,210),"library":(121,160,204),
 "creature":(105,185,151),"refuge":(138,170,135),"traveler":(138,170,135),
 "cartographer":(121,160,204),"spring":(93,169,186),"memorial":(187,143,87),
}

@lru_cache(maxsize=24)
def vignette(level,kind):
    import pygame as p
    from . import sprites as SPR, sanctuary
    w,h=244,142
    s=p.Surface((w,h)).convert()
    theme=THEMES[level]
    far=SPR.load("biomes/"+theme+"_far.png",alpha=False)
    mid=SPR.load("biomes/"+theme+"_mid.png")
    # Use the real environment at a matching pixel scale, not a generated illustration.
    for layer in (far,mid):
        scale=max(w/layer.get_width(),h/layer.get_height())
        im=p.transform.scale(layer,(max(w,round(layer.get_width()*scale)),max(h,round(layer.get_height()*scale))))
        s.blit(im,((w-im.get_width())//2,(h-im.get_height())//2))
    accent=ACCENTS[kind]
    shade=p.Surface((w,h),p.SRCALPHA);shade.fill((8,13,22,85));s.blit(shade,(0,0))
    p.draw.rect(s,(24,27,34),(0,116,w,26))
    p.draw.line(s,accent,(8,117),(w-8,117),1)
    # Trim transparent padding, enlarge with nearest-neighbour scaling.
    def place(im,cx,baseline,limitw,limith):
        bb=im.get_bounding_rect()
        if not bb.w or not bb.h:return
        im=im.subsurface(bb)
        scale=min(limitw/bb.w,limith/bb.h)
        im=p.transform.scale(im,(max(1,round(bb.w*scale)),max(1,round(bb.h*scale))))
        s.blit(im,(cx-im.get_width()//2,baseline-im.get_height()))
    props=EF.EVENT_INDEX[kind][5:]
    for i,asset in enumerate(props):
        im=SPR.strip("campfire.png",52)[0] if asset=="campfire" else SPR.load("decor_"+asset+".png")
        place(im,(42,122,202)[i],118,64,68 if i!=1 else 90)
    npc={"merchant":"tarek","market":"sira","traveler":"eloi","cartographer":"eloi"}.get(kind)
    if npc:place(sanctuary.sprite(npc,"idle",0,1),122,117,68,101)
    if kind=="creature":
        p.draw.circle(s,accent,(122,60),20,1);p.draw.circle(s,(200,239,215),(122,60),8)
    if kind in ("altar","chamber","memorial"):
        p.draw.polygon(s,accent,[(122,16),(135,29),(122,42),(109,29)],2)
    if kind=="spring":
        for i in range(3):p.draw.line(s,accent,(83+i*20,112),(99+i*20,112),2)
    p.draw.rect(s,accent,(0,0,w,h),1)
    return s

# World-space stages: handcrafted pixel geometry, real NPC sprites and biome materials.
# These are decorations only: no changed tiles, collision masks, or enemy AI.
STONE=((62,71,65),(89,73,53),(48,78,59),(69,112,139),(81,62,110),(116,99,67),(102,57,58),(51,85,91))
@lru_cache(maxsize=32)
def stage(level,kind,done=False):
    import pygame as p
    from . import sprites as SPR, sanctuary
    accent=ACCENTS[kind];stone=STONE[level]
    dark=tuple(c//2 for c in stone);edge=tuple(min(255,c+38) for c in stone)
    shadow=(24,23,29);wood=(107,69,44);parchment=(218,190,135)
    light=tuple(min(255,c+42) for c in accent)
    # Draw on a fixed low-resolution grid, then scale exactly 2x.
    s=p.Surface((108,66),p.SRCALPHA)
    def rect(c,x,y,w,h):p.draw.rect(s,c,(x,y,w,h))
    def poly(c,points):p.draw.polygon(s,c,points)
    def ln(c,a,b,width=1):p.draw.line(s,c,a,b,width)
    def oval(c,x,y,w,h):p.draw.ellipse(s,c,(x,y,w,h))
    def slab(x,y,w,h):
        rect(dark,x,y,w,h);rect(stone,x+1,y+1,w-2,h-2);ln(edge,(x+1,y+1),(x+w-2,y+1))
        for yy in range(y+7,y+h,8):ln(dark,(x+1,yy),(x+w-2,yy))
    def candle(x,y):
        rect(shadow,x-3,y-2,7,3);rect(parchment,x-1,y-7,3,6)
        poly(light,[(x,y-12),(x-2,y-7),(x+2,y-7)]);rect((250,229,169),x,y-8,1,2)
    def rune(x,y):
        ln(accent,(x-3,y+3),(x,y-3));ln(accent,(x,y-3),(x+3,y+3));ln(accent,(x-2,y+1),(x+2,y+1))
    def npc(key,cx,baseline):
        im=sanctuary.sprite(key,"idle",0,1)
        bb=im.get_bounding_rect()
        if bb.w and bb.h:
            im=im.subsurface(bb);ratio=min(26/bb.w,37/bb.h)
            im=p.transform.scale(im,(max(1,round(bb.w*ratio)),max(1,round(bb.h*ratio))))
            s.blit(im,(cx-im.get_width()//2,baseline-im.get_height()))
    # Subtle coloured illumination behind the scenery. No flashing or camera changes.
    for i in range(5,0,-1):
        radius=6+i*7
        oval((*accent,7+i*2),54-radius,46-radius//2,radius*2,radius)
    # Ground runner and a coherent composition, rather than scattered props.
    poly((*dark,175),[(7,63),(18,58),(90,58),(101,63),(95,65),(13,65)])
    ln((*edge,180),(19,59),(89,59))
    if kind in ("merchant","market","cartographer"):
        # Striped canvas shelter, counter and displayed wares or a real map.
        for xx in (14,93):rect(wood,xx,18,3,43);rect(dark,xx-2,59,7,3)
        poly(shadow,[(9,23),(24,8),(83,8),(99,23)])
        poly(accent,[(11,22),(25,10),(82,10),(97,22)])
        for xx in (26,46,66,86):poly(dark,[(xx-4,10),(xx+4,10),(xx+8,22),(xx-1,22)])
        for xx in range(12,97,9):rect(accent,xx,22,6,3)
        npc("eloi" if kind=="cartographer" else ("sira" if kind=="market" else "tarek"),61,58)
        rect(wood,20,43,65,6);rect(edge,20,43,65,2);rect(dark,24,49,4,13);rect(dark,77,49,4,13)
        if kind=="cartographer":
            poly(parchment,[(26,43),(34,31),(70,31),(82,43)])
            for a,b in [((36,34),(51,38)),((51,38),(58,33)),((58,33),(73,40))]:ln((106,83,62),a,b)
            rect(accent,50,37,2,2);rect(accent,72,39,2,2);rect(parchment,24,26,10,7);rect(parchment,79,27,9,7)
        else:
            for j in range(3):
                xx=29+j*17;rect(dark,xx,36,9,7);rect(accent,xx+2,37,5,4);rect(edge,xx+3,33,3,3)
        candle(88,52)
    elif kind=="spring":
        # A masonry fountain with a central spout, basin and visible flowing water.
        slab(43,15,22,41);slab(35,51,38,10);slab(18,54,72,9)
        poly(stone,[(19,54),(27,45),(81,45),(89,54)])
        oval(dark,27,45,54,12);oval(accent,30,47,48,8);oval(light,41,49,28,2)
        poly(edge,[(40,15),(54,6),(68,15)])
        rect(dark,49,24,10,8);rect(light,51,30,6,2)
        poly(accent,[(52,32),(56,32),(59,45),(49,45)])
        ln(light,(53,33),(52,45),2)
        for xx in (16,89):ln((90,135,83),(xx,61),(xx-4,51),2);ln((113,156,91),(xx,61),(xx+4,48),2)
    elif kind in ("memorial","altar","chamber"):
        # Monument silhouette changes with the actual encounter.
        slab(17,57,74,7);slab(26,51,56,6)
        if kind=="memorial":
            poly(dark,[(36,50),(36,17),(54,5),(72,17),(72,50)])
            poly(stone,[(39,49),(39,18),(54,9),(69,18),(69,49)])
            for yy in (25,31,37,43):ln(edge,(43,yy),(65,yy))
            rune(54,18);candle(26,56);candle(82,56)
        elif kind=="altar":
            slab(42,27,24,24);slab(35,24,38,6)
            poly(accent,[(54,5),(64,17),(54,26),(44,17)])
            poly(light,[(54,8),(58,17),(54,22),(50,17)])
            rune(54,40);candle(23,57);candle(85,57)
        else:
            slab(27,16,12,35);slab(69,16,12,35)
            poly(stone,[(26,16),(40,5),(68,5),(82,16),(71,20),(64,12),(44,12),(37,20)])
            poly(dark,[(40,48),(40,33),(54,24),(68,33),(68,48)])
            poly(accent,[(54,26),(60,35),(54,44),(48,35)]);rune(54,19)
    elif kind=="library":
        for xx in (13,69):
            slab(xx,12,26,47)
            for yy in (23,36,49):
                rect(dark,xx+3,yy-9,20,10)
                for j in range(4):rect((accent,wood,parchment,edge)[j],xx+4+j*5,yy-8,3,8)
                rect(edge,xx+2,yy,22,2)
        rect(wood,43,43,22,4);rect(dark,45,47,3,14);rect(dark,60,47,3,14)
        poly(parchment,[(39,41),(46,34),(54,36),(62,34),(69,41),(54,43)])
        ln(wood,(54,36),(54,43));candle(75,51)
    elif kind in ("refuge","traveler"):
        poly(dark,[(10,58),(34,15),(66,15),(89,58)])
        poly(accent,[(13,57),(36,18),(63,18),(86,57)])
        poly(shadow,[(34,57),(50,28),(66,57)])
        ln(edge,(50,28),(50,56));rect(wood,11,57,77,3)
        if kind=="traveler":npc("eloi",75,61)
        for xx in (33,41,50):rect(wood,xx,58,8,2)
        poly(accent,[(45,58),(40,51),(47,42),(53,49),(56,58)])
        poly(light,[(45,58),(48,49),(51,58)])
    elif kind=="missing":
        # Broken caravan silhouette and its fallen banner.
        oval(dark,22,46,22,19);oval(edge,25,48,16,15);oval(dark,30,53,6,5)
        oval(dark,64,46,22,19);oval(edge,67,48,16,15);oval(dark,72,53,6,5)
        poly(wood,[(16,31),(80,38),(84,51),(24,47)]);ln(edge,(16,32),(80,39),2)
        for xx in (34,52,68):ln(dark,(xx,35),(xx+3,48),2)
        ln(wood,(70,40),(91,10),2);poly(accent,[(91,10),(73,11),(81,22),(87,20)])
        rect(parchment,43,31,12,5)
    elif kind=="creature":
        for xx,hh in ((21,24),(34,17),(74,20),(87,28)):
            poly(stone,[(xx-7,62),(xx-5,62-hh),(xx,55-hh),(xx+5,62-hh),(xx+7,62)])
            rune(xx,53)
        oval((*accent,100),37,20,34,30)
        poly(accent,[(54,23),(64,37),(59,48),(49,48),(44,37)])
        poly(light,[(54,26),(58,38),(54,43),(50,38)])
        for xx,yy in ((38,28),(69,27),(44,16),(63,17)):rect(light,xx,yy,2,2)
    if done:
        # Resolved scenery remains present, but the supernatural glimmer subsides.
        veil=p.Surface(s.get_size(),p.SRCALPHA);veil.fill((0,0,0,0))
        # No destructive alteration of the cached unresolved surface.
        s.fill((185,185,185,255),special_flags=p.BLEND_RGBA_MULT)
    return p.transform.scale(s,(216,132))

def world_stage(g,o,cam):
    import pygame as p
    from .settings import TILE
    x,y=int(o["x"]-cam[0]),int(o["y"]-cam[1])
    screen=g.screen
    if not -130<x<screen.get_width()+130 or not -20<y<screen.get_height()+150:return
    im=stage(g.level_no,o["kind"],bool(EF.status(g,o).get("done")))
    # Clip stage pixels against solid terrain on the existing tile grid.
    # This keeps the roof, walls and platforms readable in small passages.
    world_x=int(o["x"])-im.get_width()//2;world_y=int(o["y"])-im.get_height()
    for ty in range(world_y//TILE,(world_y+im.get_height()-1)//TILE+1):
        for tx in range(world_x//TILE,(world_x+im.get_width()-1)//TILE+1):
            if g.room.tile(tx,ty) in ("#","S"):continue
            ix=max(world_x,tx*TILE);iy=max(world_y,ty*TILE)
            iw=min(world_x+im.get_width(),(tx+1)*TILE)-ix
            ih=min(world_y+im.get_height(),(ty+1)*TILE)-iy
            if iw>0 and ih>0:screen.blit(im,(int(ix-cam[0]),int(iy-cam[1])),p.Rect(ix-world_x,iy-world_y,iw,ih))

def draw_world(g,cam,old_draw):
    if g.in_hub or g.in_sanct:return old_draw(g,cam)
    # Leave all original non-event decorations, NPC hints, and other features intact.
    original=g.expedition_objects
    events=[o for o in original if o.get("effect")=="event" and o.get("kind") in ACCENTS]
    for o in events:world_stage(g,o,cam)
    # Suppress the old generic event props only; avoid double-drawing boxes.
    try:
        g.expedition_objects=[o for o in original if o not in events]
        old_draw(g,cam)
    finally:g.expedition_objects=original
    for o in events:
        if not EF.status(g,o).get("done") and abs(g.player.cx-o["x"])<220 and abs(g.player.cy-o["y"])<125:
            g.world_labels.append((o["x"],o["y"]-139,o["name"],ACCENTS[o["kind"]]))

def draw(g):
    from .bestiary import Native
    r=Native(g.screen);o=g.event_selected
    title,desc,choices,details=text(g,o)
    bg=(16,22,31);gold=(229,203,149);ink=(223,226,228);muted=(159,171,183);line=(79,83,91)
    r.rect((0,0,960,540),bg)
    accent=ACCENTS[o["kind"]]
    g.screen.blit(vignette(g.level_no,o["kind"]),(32,64))
    r.text(longquest.BIOMES[g.level_no].upper()+" · TROBADA",480,22,20,gold,align="center")
    r.text(title,306,65,35,ink)
    r.wrap(desc,306,110,610,23,ink)
    r.wrap(CONTEXT[g.level_no],306,162,610,19,muted)
    for i,(label,detail) in enumerate(zip(choices+["Marxar"],details+["Pots tornar més endavant."])):
        y=215+i*82
        r.rect((100,y,760,72),(64,56,43) if g.event_choice==i else (25,32,43),gold if g.event_choice==i else line)
        r.text(label,480,y+7,24,ink,align="center")
        r.text(detail,480,y+38,18,muted,align="center")
    if getattr(g,"event_notice",""):r.text(g.event_notice,480,471,18,(248,168,132),align="center")
    r.text("Amunt / Avall Seleccionar · Enter Confirmar · Esc Tornar",480,510,19,muted,align="center")

def resolve_new(g,o,index):
    from . import achievements
    k=o["kind"];p=g.player;a=memory(g.meta);s=EF.status(g,o)
    if index==2 or s.get("done"):g.mode="play";return
    if index not in (0,1):return
    cost={"cartographer":15,"spring":12,"memorial":10}[k] if index else 0
    if index and ((k=="spring" and a.get("spring_restored")) or (k=="memorial" and g.level_no in a["memorials"])):
        g.event_notice="Aquesta restauració ja està registrada.";return
    if p.cells<cost:g.event_notice="No tens prou cel·les.";return
    if k=="spring" and index==0 and p.hp>=p.max_hp:
        g.event_notice="Ja tens tota la vida.";return
    p.cells-=cost
    if k=="cartographer":EF.reveal(g,o["x"],o["y"],22 if index else 7)
    elif k=="spring":
        if index:
            a["spring_restored"]=True
            chronicle.note(g.meta,"spring",g.level_no)
        else:p.hp=min(p.max_hp,p.hp+p.max_hp*(.25 if a.get("spring_restored") else .15))
    elif k=="memorial":
        if index:
            a["memorials"].append(g.level_no)
            chronicle.note(g.meta,"memorial",g.level_no)
        else:EF.reveal(g,o["x"],o["y"],8)
    s["done"]=True;achievements.state(g.meta)["events"]+=1
    achievements.refresh(g.meta);g.mode="play";g.save_meta();g.save()

def install():
    if getattr(EF,"_context_installed",False):return
    EF._context_installed=True
    original_events=EF.EVENTS
    EF.EVENTS=original_events+NEW_EVENTS
    EF.EVENT_INDEX.update(NEW_INDEX)
    old_prepare=EF.prepare;old_resolve=EF.event_resolve;old_refuge=EF.refuge_reward;old_draw=EF.draw
    def prepare(g):
        legacy=getattr(g,"_restoring",False) or any(k.split(":")[0] in EF.EVENT_INDEX for k in EF.record(g))
        all_events=EF.EVENTS
        try:
            EF.EVENTS=original_events
            old_prepare(g)
        finally:EF.EVENTS=all_events
        g.expedition_objects=schedule(g,g.expedition_objects,legacy)
    def resolve(g,index):
        o=g.event_selected;k=o["kind"];s=EF.status(g,o)
        if index==1 and k in ("traveler","missing") and g.expedition_state.get("pending_"+k):
            g.event_notice="Ja tens una promesa d’aquest tipus pendent.";return
        was=s.get("done",False)
        if k in NEW_INDEX:resolve_new(g,o,index)
        else:old_resolve(g,index)
        if index in (0,1) and not was and s.get("done"):
            a=memory(g.meta)
            a["recent"]=(a["recent"]+[k])[-12:]
            a["choices"]=(a["choices"]+[dict(kind=k,choice=index,biome=g.level_no)])[-64:]
            g.save_meta();g.save()
    def refuge(g):
        pending=[k for k in ("traveler","missing") if g.expedition_state.get("pending_"+k)]
        old_refuge(g)
        if pending:
            a=memory(g.meta)
            for k in pending:
                if k not in a["deliveries"]:a["deliveries"].append(k)
            g.save_meta();g.save()
    EF.prepare=prepare;EF.event_resolve=resolve;EF.refuge_reward=refuge;EF.event_draw=draw
    EF.draw=lambda g,cam:draw_world(g,cam,old_draw)
