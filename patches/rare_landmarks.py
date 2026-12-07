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
        cost=SITES[k][5]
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
    # Authored 144x80 pixel grid at exact 2x scale. All four silhouettes
    # are distinct, with stone texture, edge highlights and recessed shapes.
    from . import biome_identity as BI
    stone={ "routes":(83,77,64),"glasshouse":(54,85,69),
            "observatory":(77,67,103),"tides":(57,78,88)}[kind]
    c=SITES[kind][2]
    d=tuple(max(0,int(v*.46)) for v in stone)
    m=tuple(int(v*.8) for v in stone)
    hi=tuple(min(255,v+32) for v in stone)
    gold=(175,133,81);wood=(103,74,50);paper=(205,184,143)
    ink=(19,24,32);lit=tuple(min(255,v+42) for v in c)
    if not restored:lit=tuple(int(v*.76) for v in lit)
    s=pygame.Surface((144,80),pygame.SRCALPHA)
    rng=random.Random(97+KINDS.index(kind))
    def rect(col,x,y,w,h):pygame.draw.rect(s,col,(x,y,w,h))
    def poly(col,pts):pygame.draw.polygon(s,col,pts)
    def line(col,pts,w=1):pygame.draw.lines(s,col,False,pts,w)
    def masonry(x,y,w,h):
        rect(d,x,y,w,h);rect(m,x+1,y+1,w-2,h-2)
        line(hi,[(x+1,y+1),(x+w-2,y+1)])
        for yy in range(y+7,y+h-1,7):
            line(d,[(x+1,yy),(x+w-2,yy)])
            for xx in range(x+4+(yy%2)*4,x+w-2,9):
                rect(d,xx,yy-5,1,5)
        for i in range(w*h//40):
            xx=rng.randrange(x+1,x+w-1);yy=rng.randrange(y+1,y+h-1)
            rect(hi if i%4==0 else stone,xx,yy,1,1)
    def lantern(x,y):
        rect(wood,x-1,y-11,3,7);rect(d,x-4,y-5,9,13)
        rect(c,x-2,y-3,5,8);rect(lit,x-1,y-1,3,5)
        rect(hi,x-5,y-6,11,2);rect(wood,x-5,y+7,11,2)
    masonry(4,73,136,7)
    if kind=="routes":
        # Twin arched bays, route map and suspended lantern chains.
        for x in (9,63,122):masonry(x,13,13,60)
        for x in (10,65):
            poly(d,[(x,21),(x+9,8),(x+31,3),(x+52,8),(x+64,21),(x+55,26),(x+47,15),(x+31,11),(x+15,15),(x+8,26)])
            line(hi,[(x,21),(x+9,8),(x+31,3),(x+52,8),(x+64,21)],2)
        rect(ink,48,30,49,29);rect(wood,50,32,45,25);rect(paper,54,34,37,21)
        line(wood,[(56,48),(63,41),(72,45),(77,37),(88,39)],1)
        for x,y in ((62,41),(77,37),(88,39)):rect(c,x,y,2,2)
        for x in (32,72,112):line(hi,[(x,16),(x,31)]);lantern(x,37)
        masonry(22,65,101,8)
    elif kind=="glasshouse":
        # Glass ribs, terraced planters and a central well.
        for x in (13,123):masonry(x,20,10,53)
        poly((*c,58),[(20,64),(20,21),(34,7),(72,0),(110,7),(124,21),(124,64)])
        line(hi,[(18,67),(18,20),(35,6),(72,0),(109,6),(126,20),(126,67)],3)
        for x in (39,72,105):line(hi,[(x,9),(x,61)],2)
        line(c,[(20,25),(124,25)]);line(c,[(20,47),(124,47)])
        for x in (26,94):
            masonry(x,57,24,15)
            for i in range(5):
                xx=x+3+i*4;h=9+(i*5)%13
                line((79,139,92),[(xx,57),(xx+(-1)**i*3,57-h)],2)
                pygame.draw.ellipse(s,c,(xx-4,51-h,8,4))
                rect(lit,xx-1,48-h,3,3)
        masonry(57,61,30,12);pygame.draw.ellipse(s,d,(57,55,30,10))
        pygame.draw.ellipse(s,c,(60,57,24,6));line(lit,[(66,59),(78,59)],1)
        lantern(72,38)
    elif kind=="observatory":
        # A large ringed crystal mechanism, columns and calibrated stairs.
        for x in (10,120):masonry(x,8,14,65)
        for x in (19,115):line(hi,[(x,12),(72,4)],2)
        pygame.draw.circle(s,d,(72,34),31,5)
        pygame.draw.circle(s,hi,(72,34),28,2)
        pygame.draw.ellipse(s,stone,(34,21,76,26),3)
        for i in range(12):
            a=math.tau*i/12;px=round(72+math.cos(a)*28);py=round(34+math.sin(a)*28)
            rect(c,px-1,py-1,3,3)
        poly(d,[(72,12),(86,32),(72,53),(58,32)])
        poly(c,[(72,16),(82,32),(72,49),(62,32)])
        poly(lit,[(72,16),(72,49),(62,32)])
        masonry(57,55,30,18);masonry(43,67,58,6)
        for x in (32,110):lantern(x,57)
    else:
        # Submerged archive with terraced shelves, water channels and seal.
        for x in (10,122):masonry(x,12,12,61)
        poly(stone,[(11,14),(24,3),(120,3),(133,14),(126,19),(116,9),(28,9),(18,19)])
        line(hi,[(11,14),(24,3),(120,3),(133,14)],2)
        for x in (24,95):
            masonry(x,18,25,48)
            for y in (30,44,58):
                rect(ink,x+2,y-10,21,10)
                for i in range(4):rect((paper,wood,c,hi)[(i+y)%4],x+4+i*5,y-8,3,8)
                line(hi,[(x+2,y),(x+22,y)])
        masonry(55,51,34,22)
        rect(d,59,39,26,13);rect(paper,62,41,20,8)
        BI.seal(s,72,24,"cripta",.8)
        for y in (63,69):line(c,[(4,y),(18,y-2),(34,y),(50,y-2),(66,y),(82,y-2),(98,y),(114,y-2),(140,y)],1)
        lantern(52,46);lantern(92,46)
    if restored:
        for x in (7,135):rect(c,x,69,2,4);rect(lit,x,67,2,2)
    return pygame.transform.scale(s,(288,160))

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
