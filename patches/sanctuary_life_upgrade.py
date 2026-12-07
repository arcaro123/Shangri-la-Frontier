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

# Small authored art assets with solid pixel silhouettes, matching original
# sanctuary materials. Cached by choice/stage rather than created per frame.
@lru_cache(maxsize=24)
def furniture(kind,choice):
    s=pygame.Surface((84,62),pygame.SRCALPHA)
    dark=(42,29,25);wood=(91,59,39);trim=(157,113,67);paper=(211,190,143)
    iron=(104,112,119);leaf=(78,145,98);gold=(213,167,90)
    def rect(c,x,y,w,h):pygame.draw.rect(s,c,(x,y,w,h))
    def line(c,a,b,width=1):pygame.draw.line(s,c,a,b,width)
    # Large work tables, shelves, benches and planters: differentiated shapes,
    # subdued enough to sit in the existing richly detailed background.
    if kind=="map":
        rect(dark,4,36,76,6);rect(wood,6,36,72,4);rect(trim,6,36,72,1)
        for x in (11,65):rect(dark,x,42,7,18);rect(wood,x+1,43,4,16)
        rect(paper,13,22,44,13);rect(trim,11,21,3,15);rect(trim,55,21,3,15)
        for x,y in ((18,26),(27,29),(37,25),(47,30)):rect((105,96,75),x,y,5,1)
        line((112,99,69),(21,30),(45,24))
        rect(iron,63,29,8,7);rect(gold,65,30,4,4)
        if choice=="preserve":rect(dark,8,7,19,14);rect(trim,10,9,15,10);rect(gold,16,13,4,3)
    elif kind=="hall":
        for x in (8,65):rect(dark,x,41,9,20);rect(wood,x+1,42,6,18)
        rect(dark,3,33,78,10);rect(wood,5,34,74,7);rect(trim,5,34,74,2)
        for x in (16,36,56):rect(iron,x,27,9,6);rect(paper,x+2,27,5,2)
        if choice=="share":
            for x in (10,57):rect(wood,x,13,15,13);rect(trim,x+2,13,11,2)
        else:
            rect(dark,30,11,24,17);rect(wood,31,12,22,14);rect(gold,40,16,4,4)
    elif kind=="archive":
        rect(dark,8,4,68,57);rect(wood,10,6,64,53);rect(trim,10,6,64,2)
        for y in (22,39,56):
            rect(dark,13,y,58,4);rect(trim,13,y,58,1)
            for i in range(8):
                x=15+i*7;h=9+(i*3+y)%6
                c=(wood,iron,(97,75,111),(111,135,107),paper)[(i+y)%5]
                rect(c,x,y-h,5,h);rect(trim,x,y-3,5,1)
        if choice=="preserve":rect(dark,33,40,18,14);rect(gold,40,45,4,4)
    elif kind=="garden":
        rect(dark,5,45,74,16);rect(wood,7,46,70,13);rect(trim,7,46,70,2)
        for i in range(6):
            x=13+i*11;h=15+(i*7)%17
            line(leaf,(x,45),(x+(-1)**i*3,45-h),2)
            pygame.draw.ellipse(s,(68,111,75),(x-7,37-h//2,11,6))
            pygame.draw.ellipse(s,leaf,(x-1,31-h//2,9,5))
            if choice=="share" or i%2==0:rect(gold,x,43-h,4,4)
        if choice=="preserve":line(iron,(4,44),(4,16),2);line(iron,(80,44),(80,16),2)
    else: # guard: lanterns and maintained travel equipment, not new obstacles
        rect(dark,14,9,56,48);rect(wood,16,11,52,44);rect(trim,16,11,52,2)
        for x in (21,40,59):
            rect(iron,x,18,3,8);rect(dark,x-5,26,13,22);rect(gold,x-3,30,9,13)
            rect(trim,x-5,26,13,2);rect(wood,x-5,48,13,2)
        if choice=="share":rect(leaf,36,50,12,3)
    return pygame.transform.scale(s,(168,124))

def decorate(g,cam):
    if not g.in_hub:return
    from . import narrative
    from .sanctuary import BAYS
    stage=g.meta.get("restoration",0)
    choices=narrative.state(g.meta)["choices"]
    specs={"map":(1,"mapes"),"hall":(2,"refugi"),"archive":(2,"arxiu"),"garden":(1,"fonts"),"guard":(3,"jurament")}
    s=g.screen
    for kind,x,floor,key in BAYS:
        if kind not in specs:continue
        threshold,id=specs[kind]
        if stage<threshold:continue
        choice=choices.get(id,"neutral")
        wx=x*TILE+16+112;wy=floor*TILE
        px,py=round(wx-cam[0]),round(wy-cam[1])
        if not -90<px<s.get_width()+90 or not -10<py<s.get_height()+130:continue
        # Clip furniture to real chamber air; foreground terrain remains authoritative.
        im=furniture(kind,choice);left=px-im.get_width()//2;top=py-im.get_height()
        for tx in range(int((wx-84)//TILE),int((wx+84)//TILE)+1):
            for ty in range(int((wy-124)//TILE),int(wy//TILE)+1):
                if g.room.tile(tx,ty)!=".":continue
                cell=pygame.Rect(round(tx*TILE-cam[0]),round(ty*TILE-cam[1]),TILE,TILE)
                region=cell.clip(pygame.Rect(left,top,*im.get_size()))
                if region.width and region.height:s.blit(im,region.topleft,(region.x-left,region.y-top,region.w,region.h))
        if kind in ("garden","guard") and getattr(g,"_perf_level",0)<2:
            SPR.glow(s,px,py-48,(170,205,121) if kind=="garden" else (227,174,90),32,.23+.04*math.sin(g.real_t*2))

def work_prop(g,key,actor,px,py):
    if not duty(g,key,actor):return
    from . import npc_life
    prop=JOBS[key][3];color=npc_life.COLORS[prop]
    # The prop follows the actual existing animated work pose.
    phase=int(g.real_t*7)%8
    x=round(px+actor["face"]*(19+phase%3));y=round(py-48+(phase%4))
    s=g.screen
    if prop in ("map","book"):pygame.draw.rect(s,color,(x-6,y-4,12,8));pygame.draw.line(s,(85,64,45),(x,y-3),(x,y+3))
    elif prop=="leaf":pygame.draw.ellipse(s,color,(x-4,y-6,9,9))
    elif prop=="tool":pygame.draw.line(s,(124,86,59),(x-3,y+6),(x+3,y-5),2);pygame.draw.line(s,color,(x-3,y-6),(x+6,y-4),3)
    else:pygame.draw.circle(s,color,(x,y),4);pygame.draw.circle(s,(64,55,45),(x,y),4,1)
