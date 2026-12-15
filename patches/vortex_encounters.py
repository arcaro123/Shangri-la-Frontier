"""V16/V17: eight contextual events layered on existing encounter sites.
A versioned modern run can exchange one ordinary encounter for a new one.
Stable placement, no new collision, independent RNG, bounded history.
"""
import random
from functools import lru_cache
import pygame
from . import expedition_features as EF, encounter_context as C
from . import vortex_routes as VR
from . import interface_theme as UI
from .bestiary import Native
KEY="vortex_encounters_v2"
PREFIX="v2:"
# title, scene, NPC, accent, description, two options (label,cost,effect,amount)
SPECS={
 "caravan":("Caravana aturada","missing","tarek",(219,175,111),"Una caravana espera provisions per reprendre el camí.",
   (("Compartir provisions",20,"trade",15),("Consultar la ruta",0,"reveal",12))),
 "survey":("Estudi dels passatges","cartographer","iora",(135,191,220),"La cartògrafa ha trobat un camí marcat amb símbols antics.",
   (("Finançar els mapes",18,"route",20),("Anotar les marques",0,"reveal",8))),
 "garden":("Jardí adormit","spring","luma",(141,204,157),"Sota la pedra creix una petita reserva de plantes.",
   (("Preparar una infusió",0,"heal",12),("Enviar llavors al refugi",16,"garden",1))),
 "archive":("Biblioteca tancada","library","orun",(179,158,222),"Un arxiver intenta recuperar un llibre que ha quedat oblidat.",
   (("Recuperar el llibre",20,"archive",1),("Llegir els fragments",0,"reveal",10))),
 "workshop":("Taller itinerant","merchant","bram",(215,160,119),"Un artesà ha deixat eines i una taula de treball.",
   (("Ajudar a reparar el taller",22,"forge",25),("Recollir les restes",0,"cells",12))),
 "camp":("Campament silenciós","refuge","eloi",(172,201,164),"Els caminants han deixat un petit campament amb provisions.",
   (("Descansar una estona",0,"heal",15),("Preparar provisions",18,"flask",1))),
 "signal":("Senyal de la Fractura","altar","ves",(184,144,234),"El cristall vibra amb una ressonància que encara no coneixes.",
   (("Estudiar la ressonància",24,"route",28),("Cartografiar el senyal",0,"reveal",14))),
 "courier":("Missatger extraviat","traveler","neri",(210,186,128),"Un missatge del santuari espera que algú el porti al següent refugi.",
   (("Portar el missatge",0,"delivery",26),("Compartir el mapa",0,"reveal",9))),
}
REGIONS=(("caravan","survey","camp"),("workshop","caravan","courier"),("garden","camp","courier"),("camp","survey","archive"),("signal","archive","survey"),("archive","signal","workshop"),("caravan","workshop","courier"),("archive","garden","signal"))
GOLD=(229,203,149);PAPER=(223,226,228);MUTED=(159,171,183)
def permanent(meta):
    root=meta.setdefault("longquest",{})
    data=root.get(KEY)
    if not isinstance(data,dict):data={};root[KEY]=data
    for key in ("discoveries","aid"):
        if not isinstance(data.get(key),list):data[key]=[]
    return data
def run(g):
    data=g.expedition_state.get(KEY)
    if not isinstance(data,dict):data={};g.expedition_state[KEY]=data
    if not isinstance(data.get("plans"),dict):data["plans"]={}
    if not isinstance(data.get("recent"),list):data["recent"]=[]
    if not isinstance(data.get("benefits"),dict):data["benefits"]={}
    return data
def active(g):
    return VR.variation(g) and not getattr(g,"_n4_snapshot",None) and not g.in_hub and not g.in_sanct
def kind(o):
    k=o.get("kind","")
    return k[len(PREFIX):] if isinstance(k,str) and k.startswith(PREFIX) and k[len(PREFIX):] in SPECS else None
def schedule(g):
    if not active(g):return
    s=run(g);key="%s:%s"%(g.seed,g.level_no)
    events=g.expedition_objects
    if key not in s["plans"]:
        s["plans"][key]=None
        if getattr(g,"_restoring",False):return
        ordinary=[o for o in events if o.get("effect")=="event" and o.get("kind") in C.DETAILS]
        rng=random.Random(int(g.seed)*65537+g.level_no*953+101)
        if not ordinary or rng.random()>.64:return
        old=rng.choice(ordinary)
        options=[k for k in SPECS if k not in s["recent"][-3:]]
        preferred=REGIONS[g.level_no]
        known=permanent(g.meta)["discoveries"]
        k=rng.choices(options,weights=[(4 if x in preferred else 1)*(1 if x not in known else .6) for x in options],k=1)[0]
        s["plans"][key]=dict(old_key=old["key"],kind=k,x=old["x"],y=old["y"])
        s["recent"]=(s["recent"]+[k])[-5:]
    plan=s["plans"][key]
    if not isinstance(plan,dict) or plan.get("kind") not in SPECS:return
    k=plan["kind"];old=next((o for o in events if o["key"]==plan.get("old_key") and o["x"]==plan.get("x") and o["y"]==plan.get("y")),None)
    if old is None:return
    if EF.status(g,old).get("done"):return
    spec=SPECS[k]
    new=dict(old,key=PREFIX+k+":0",kind=PREFIX+k,name=spec[0])
    g.expedition_objects=[new if o is old else o for o in events]
def benefit(g,k):
    n=run(g)["benefits"].get(k,0)
    return min(100,max(0,n)) if type(n) is int else 0
def consume(g,k):
    n=benefit(g,k)
    run(g)["benefits"].pop(k,None)
    return n
def add(g,k,n):
    run(g)["benefits"][k]=max(benefit(g,k),n)
def describe(effect,n):
    return {"trade":"Descompte de %d cel·les a la pròxima compra"%n,
      "route":"+%d cel·les a la pròxima ruta"%n,"heal":"Recupera un %d%% de vida"%n,
      "reveal":"Descobreix els voltants","garden":"Ajuda el jardí del santuari",
      "archive":"Aporta un testimoni a l’arxiu","forge":"Descompte de %d cel·les a la pròxima forja"%n,
      "cells":"+%d cel·les"%n,"flask":"+%d flascó"%n,"delivery":"+%d cel·les al refugi"%n}[effect]
def valid(g,o):
    return active(g) and not g.player.dead and any(o is a or o==a for a in EF.objects(g)) and EF.close(g,o,85) and g.room.line_clear(g.player.cx,g.player.cy,o["x"],o["y"]-24) and not EF.nearby_enemies(g,o) and not g.room.active_doors and g.amb_active is None
def activate(g,o):
    if not valid(g,o) or EF.status(g,o).get("done"):return
    g.event_selected=o;g.event_choice=0;g.event_notice="";g.mode="expedition_event"
def resolve(g,i):
    o=g.event_selected;k=kind(o)
    if i==2 or EF.status(g,o).get("done"):g.mode="play";return
    if i not in (0,1) or not valid(g,o):return
    title,scene,npc,color,desc,options=SPECS[k]
    label,cost,effect,n=options[i];p=g.player;meta=permanent(g.meta)
    if p.cells<cost:g.event_notice="No tens prou cel·les.";return
    if effect=="heal" and p.hp>=p.max_hp:g.event_notice="Ja tens tota la vida.";return
    if effect=="flask" and p.flasks>=p.max_flasks:g.event_notice="Ja tens tots els flascons.";return
    if effect in ("trade","route","forge","delivery") and benefit(g,effect):g.event_notice="Ja tens una recompensa pendent d’aquest tipus.";return
    if effect in ("garden","archive") and effect in meta["aid"]:g.event_notice="Aquesta ajuda ja està registrada.";return
    p.cells-=cost
    if effect=="heal":p.hp=min(p.max_hp,p.hp+p.max_hp*n/100)
    elif effect=="cells":p.cells+=n
    elif effect=="flask":p.flasks=min(p.max_flasks,p.flasks+n)
    elif effect=="reveal":EF.reveal(g,o["x"],o["y"],n)
    elif effect in ("garden","archive"):
        meta["aid"].append(effect)
        if effect=="archive":g.meta["fragments"]+=1
        else:p.hp=min(p.max_hp,p.hp+p.max_hp*.1)
    else:
        add(g,effect,n)
        if effect=="forge" and "forge" not in meta["aid"]:meta["aid"].append("forge")
    if k not in meta["discoveries"]:meta["discoveries"].append(k)
    if i==0:
        r=g.meta.setdefault("npc_memory",{}).setdefault(npc,{"visits":0,"choice":"","migrated":True})
        r["trust"]=min(10,r.get("trust",0)+1)
    from . import achievements,chronicle
    chronicle.note(g.meta,"encounter",k)
    achievements.state(g.meta)["events"]+=1;achievements.refresh(g.meta)
    EF.status(g,o)["done"]=True;g.mode="play";g.save_meta();g.save()
def delivery(g):
    n=consume(g,"delivery")
    if n:
        g.player.cells+=n;g.show_msg("Missatge entregat · +%d cel·les"%n,4);g.save()
def draw(g):
    o=g.event_selected;k=kind(o);title,scene,npc,color,desc,options=SPECS[k]
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("TROBADA · "+title.upper(),480,22,25,GOLD,align="center")
    g.screen.blit(C.vignette(g.level_no,scene),(32,64))
    UI.wrap(r,desc,306,81,610,23,PAPER,3)
    UI.wrap(r,C.CONTEXT[g.level_no],306,157,610,18,MUTED,2)
    for i,(label,cost,effect,n) in enumerate(options+(("Marxar",0,"reveal",0),)):
        y=215+i*82
        r.rect((100,y,760,72),(64,56,43) if g.event_choice==i else (25,32,43),color if g.event_choice==i else (79,83,91))
        UI.text(r,label,480,y+7,23,PAPER,726,"center")
        detail="Pots tornar més endavant." if i==2 else describe(effect,n)+(" · %d cel·les"%cost if cost else "")
        UI.text(r,detail,480,y+39,17,MUTED,726,"center")
    UI.text(r,g.event_notice,480,471,18,(248,168,132),916,"center")
    r.text("↑ ↓ Seleccionar · Enter Confirmar · Esc Tornar",480,510,18,MUTED,align="center")
def world(g,o,cam):
    # Reuse actual pixel scenery and clipping, then add a unique seal/label.
    k=kind(o);spec=SPECS[k];scene=dict(o,kind=spec[1])
    C.world_stage(g,scene,cam)
    if abs(g.player.cx-o["x"])<220 and abs(g.player.cy-o["y"])<125 and not EF.status(g,o).get("done"):
        g.world_labels.append((o["x"],o["y"]-139,o["name"],spec[3]))
def install():
    old_prepare,old_draw,old_activate,old_resolve,old_event,old_refuge=EF.prepare,EF.draw,EF.activate,EF.event_resolve,EF.event_draw,EF.refuge_reward
    def prepare(g):
        old_prepare(g);schedule(g)
    def render(g,cam):
        original=g.expedition_objects
        special=[o for o in original if kind(o)]
        if not special:return old_draw(g,cam)
        try:
            g.expedition_objects=[o for o in original if not kind(o)]
            old_draw(g,cam)
        finally:g.expedition_objects=original
        for o in special:world(g,o,cam)
    def enter(g,o):
        if kind(o):return activate(g,o)
        return old_activate(g,o)
    def event(g):
        if kind(g.event_selected):return draw(g)
        return old_event(g)
    def choose(g,i):
        if kind(g.event_selected):return resolve(g,i)
        return old_resolve(g,i)
    def refuge(g):
        old_refuge(g)
        if VR.variation(g) and not getattr(g,"_n4_snapshot",None):delivery(g)
    EF.prepare=prepare;EF.draw=render;EF.activate=enter;EF.event_draw=event;EF.event_resolve=choose;EF.refuge_reward=refuge
