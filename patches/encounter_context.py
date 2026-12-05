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
    old_prepare=EF.prepare;old_resolve=EF.event_resolve;old_refuge=EF.refuge_reward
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
