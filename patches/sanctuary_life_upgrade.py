"""M3: sanctuary professions, restored communal spaces and contextual conversations.
Extends the original resident atlas, patrol bounds and meeting system. No new rewards.
"""
import math
from functools import lru_cache
import pygame
from . import sprites as SPR
from .settings import TILE

# Activity, location bias, action and name. Each resident retains their original
# atlas and their service coordinates; activities are inside their safe bounds.
JOBS={
 "iora":("Cartografiant",-.65,"work","map"),
 "bram":("Restaurant la pedra",.72,"work","tool"),
 "neri":("Revisant els accessos",.8,"idle","compass"),
 "luma":("Cuidant el jardí",-.75,"work","leaf"),
 "orun":("Catalogant els testimonis",.65,"work","book"),
 "sira":("Estudiant la brúixola",-.6,"work","compass"),
 "ves":("Examinant cristalls",.7,"work","crystal"),
 "tarek":("Preparant les eines",-.7,"work","tool"),
 "eloi":("Preparant el viatge",.65,"work","lantern"),
}
SCENES=(
 ("mapes","iora","neri",0,("Iora: He anotat les galeries que encara ens falten.","Neri: Revisaré els senyals de les entrades.","Iora: Deixaré una còpia del mapa a la sala.")),
 ("jardi","bram","luma",1,("Luma: Les herbes ja tenen prou llum.","Bram: Puc preparar una prestatgeria per als testos.","Luma: Així tindrem espai per a més brots.")),
 ("arxiu","iora","orun",2,("Orun: He ordenat els testimonis per regions.","Iora: Els mapes ens ajudaran a situar-los.","Orun: Qualsevol caminant podrà consultar-los.")),
 ("taller","bram","tarek",1,("Tarek: Encara ens queden unes eines per arreglar.","Bram: He deixat pedra seca prop del taller.","Tarek: Aquesta tarda acabarem la feina.")),
 ("recerca","luma","ves",2,("Ves: Aquest cristall reacciona amb l'aigua.","Luma: Podem estudiar-lo lluny de les arrels.","Ves: Ho anotaré abans de fer cap prova.")),
 ("viatgers","sira","eloi",1,("Sira: La brúixola torna a apuntar cap a les coves.","Eloi: Escoltaré els caminants que tornin avui.","Sira: Potser trobarem un camí nou.")),
)
def schedule(g,key,actor,cycle,target):
    if not g.in_hub or key not in JOBS:return target,None
    stage=max(0,min(3,g.meta.get("restoration",0)))
    # More time at work as restored facilities become available. Patrol, rest,
    # greeting, injuries, hostile retreat and dialogue remain original.
    if cycle<5+stage or cycle>=15:
        _,bias,action,prop=JOBS[key];lo,hi=actor["bounds"];home=actor["home"]
        dest=home+(hi-home)*bias if bias>=0 else home+(home-lo)*bias
        return dest,action
    return target,None

def duty(g,key,actor):
    if not g.in_hub or key not in JOBS or actor["action"]!="work" or actor["injury"]:return None
    if g.mode!="play" or abs(g.player.cx-actor["x"])<80:return None
    return JOBS[key][0]

def place(g):
    # The original once-per-restoration meetings always take priority.
    if not g.in_hub or g.npc_meeting:return
    stage=g.meta.get("restoration",0)
    keys={k for k,_,_ in g.npcs}
    history=g.meta.setdefault("npc_events",[])
    for id,a,b,required,lines in SCENES:
        token="m3:"+id
        if stage<required or token in history or not {a,b}<=keys:continue
        if any(g.meta.get("npc_memory",{}).get(k,{}).get("trust",0)<0 for k in (a,b)):continue
        loc={a:(26*TILE+16,33*TILE),b:(30*TILE+16,33*TILE)}
        if any(g.room.tile(int(x//TILE),int(y//TILE))!="#" or g.room.tile(int(x//TILE),int(y//TILE)-2)!="." for x,y in loc.values()):continue
        g.npcs=[(k,*loc[k]) if k in loc else (k,x,y) for k,x,y in g.npcs]
        g.npc_meeting=dict(keys=(a,b),lines=lines,token=token,elapsed=0.,active=False,done=False)
        return

def is_meeting(g,key):
    m=getattr(g,"npc_meeting",None)
    return bool(m and not m["done"] and key in m["keys"])

# Render the original complete bay, with discreet variants baked from its
# original art. No second furniture layer in front of the existing furniture.
THRESHOLDS={"map":(1,"mapes"),"hall":(2,"refugi"),"archive":(2,"arxiu"),
            "garden":(1,"fonts"),"guard":(3,"jurament")}
def room_panel(g,kind,stage):
    if g.in_hub and kind in THRESHOLDS:
        from . import narrative
        minimum,mission=THRESHOLDS[kind]
        choice=narrative.state(g.meta)["choices"].get(mission)
        if stage>=minimum and choice in ("share","preserve"):
            return SPR.load(f"art_revision/hub_{kind}_{stage}_{choice}.png")
    return SPR.load(f"sanctuary/{kind}_{stage}.png")

