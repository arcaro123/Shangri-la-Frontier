"""N7: restrained region and guardian titles, and first-restoration memory scenes.
All scenery is rendered by the actual game. Existing prologue, Ascension and
endings remain untouched. No new progression, rewards or save format.
"""
import math
from functools import lru_cache
import pygame
from .settings import W,H
from . import sprites as SPR,chronicle,longquest,rare_landmarks as L
from . import guardian_challenges as C

REGIONS=(
 "Les primeres petjades del camí perdut.",
 "Les velles vies dels gremis miners.",
 "Entre arrels i records de la ciutat.",
 "La llum encara perdura sota el gel.",
 "Els ecos dels cristalls custodien el passat.",
 "El darrer camí cap al llegat.",
 "Muralles d'un jurament antic.",
 "Records que han sobreviscut a les marees.",
)
DURATION=4.2
GOLD=(220,193,142)
PAPER=(232,226,209)
MUTED=(166,180,185)

def alpha(t):
    return round(255*max(0.,min(1.,t/.5)))
def fitted(font,txt,color,limit):
    im=font.render(txt,True,color)
    if im.get_width()>limit:
        scale=limit/im.get_width()
        im=pygame.transform.smoothscale(im,(limit,max(1,round(im.get_height()*scale))))
    return im

def split_lines(font,text,width):
    lines=[];row=""
    for word in text.split():
        trial=(row+" "+word).strip()
        if row and font.size(trial)[0]>width:lines.append(row);row=word
        else:row=trial
    if row:lines.append(row)
    return lines

@lru_cache(maxsize=24)
def panel(width,height,color):
    im=pygame.Surface((width,height),pygame.SRCALPHA)
    for x in range(width):
        q=min(1.,x/48,(width-1-x)/48)
        pygame.draw.line(im,(13,20,29,round(204*q)),(x,0),(x,height-1))
        if q>0:
            pygame.draw.line(im,(*color,round(118*q)),(x,0),(x,0))
            pygame.draw.line(im,(*color,round(95*q)),(x,height-1),(x,height-1))
    return im

def line(g,txt,font,col,y,maxwidth,a=255):
    im=fitted(font,txt,col,maxwidth)
    im.set_alpha(a)
    rect=im.get_rect(midtop=(W//2,y))
    g.screen.blit(im,rect)
    return rect

def banner(g,title,sub,remain,duration,accent=GOLD):
    # Keep side HUD/minimap clear and never exceed the central safe width.
    elapsed=max(0.,duration-remain)
    a=min(alpha(remain),round(255*min(1.,elapsed/.22+.22)))
    width=min(448,W-100);y=126 if g.boss else 99;height=56
    im=panel(width,height,accent).copy();im.set_alpha(a)
    g.screen.blit(im,((W-width)//2,y))
    from .bestiary import font
    top=line(g,title,font(32),PAPER,y+5,width-30,a)
    bottom=line(g,sub,g.f_small,accent,y+31,width-30,a)
    return top,bottom

def titles(g):
    if g.mode!="play" or g.fade>.25 or getattr(g,"door_anim",None):return
    name,remain=g.boss_title
    if remain>0:
        title,_,sub=name.partition(" · ")
        if not sub:sub="GUARDIÀ" if g.boss else "DESAFIAMENT DE LA CAMBRA"
        return banner(g,title,sub,remain,3.,(221,174,128))
    if g.room_title_t<=0 or g.boss:return
    if C.active(g):return
    if g.in_hub:label="CASA DELS GREMIS";sub="El teu refugi entre expedicions"
    elif g.in_sanct:label=g.room.name;sub="Refugi · preparació del camí"
    else:
        n=g.level_no
        if not 0<=n<len(REGIONS):return
        label=longquest.BIOMES[n]
        sub=REGIONS[n] if getattr(g,"_n7_first_region",None)==n else "Regió descoberta"
    return banner(g,label,sub,g.room_title_t,3.5)

def begin_memory(g,kind):
    if g.mode!="play" or C.active(g) or kind not in L.SITES:return False
    g._n7_memory=dict(kind=kind,elapsed=0.,frame=None)
    g.mode="n7_memory";g.inp.clear()
    return True

def end_memory(g):
    g._n7_memory=None;g.mode="play";g.inp.clear()

def memory_update(g,dt):
    cut=g._n7_memory
    if cut is None:end_memory(g);return
    if g.inp.pressed("pause") or g.inp.pressed("m_back") or g.inp.pressed("confirm") or g.inp.pressed("interact") or g.inp.pressed("m_ok") or g.inp.pressed("attack"):
        end_memory(g);return
    cut["elapsed"]+=max(0.,min(.1,dt))
    if cut["elapsed"]>=DURATION:end_memory(g)

def capture(g):
    # Use the same render path and scale as the playable world, without HUD.
    # No movement, collision, camera position, or gameplay state is changed.
    real=g.screen
    try:
        g.screen=g.world
        SPR._web_low_detail=getattr(g,"_web_low_detail",False)
        SPR.set_light_target(g.world)
        g.draw_world(tuple(map(int,g.cam)))
        return pygame.transform.scale(g.world,(W,H))
    finally:g.screen=real

def memory_draw(g):
    cut=g._n7_memory;k=cut["kind"];t=cut["elapsed"]
    title,_,accent,desc,lore,*_=L.SITES[k]
    if cut["frame"] is None:cut["frame"]=capture(g)
    q=min(1.,max(0.,t/DURATION));ease=q*q*(3-2*q)
    # A gentle camera push on the original rendered room. No generated art.
    z=1.+.035*ease
    im=pygame.transform.smoothscale(cut["frame"],(round(W*z),round(H*z)))
    g.screen.blit(im,((W-im.get_width())//2,(H-im.get_height())//2))
    shade=pygame.Surface((W,H),pygame.SRCALPHA);shade.fill((7,13,22,44));g.screen.blit(shade,(0,0))
    pygame.draw.rect(g.screen,(10,16,24),(0,0,W,46))
    pygame.draw.rect(g.screen,(10,16,24),(0,H-122,W,122))
    pygame.draw.line(g.screen,accent,(W//2-112,45),(W//2+112,45))
    line(g,"TESTIMONI RESTAURAT",g.f_small,GOLD,14,W-70)
    line(g,title,g.f_mid,PAPER,H-111,W-80)
    for i,txt in enumerate(split_lines(g.f,lore,W-100)[:2]):
        line(g,txt,g.f,MUTED,H-76+i*22,W-80)
    line(g,"Enter / clic / Esc · Continuar",g.f_small,(144,157,166),H-24,W-80)
    pygame.draw.rect(g.screen,(54,61,67),(W//2-96,H-6,192,2))
    pygame.draw.rect(g.screen,accent,(W//2-96,H-6,round(192*q),2))

def install(Game):
    old_load=Game.load_level
    def load(g,n,*a,**kw):
        first=str(n) not in chronicle.state(g.meta)["progress"].get("biome",[])
        result=old_load(g,n,*a,**kw)
        g._n7_first_region=n if first and not C.active(g) else None
        return result
    Game.load_level=load
    old_resolve=L.resolve
    def resolve(g,index):
        o=g.event_selected
        k=o["kind"];before=k in L.memory(g.meta)["restored"]
        result=old_resolve(g,index)
        if index==1 and not before and k in L.memory(g.meta)["restored"] and g.mode=="play":
            begin_memory(g,k)
        return result
    L.resolve=resolve
    old_update=Game.update;old_draw=Game.draw
    def update(g,dt):
        if g.mode=="n7_memory":return memory_update(g,dt)
        return old_update(g,dt)
    def draw(g):
        if g.mode=="n7_memory":return memory_draw(g)
        return old_draw(g)
    Game.update=update;Game.draw=draw
