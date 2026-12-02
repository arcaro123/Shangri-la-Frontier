"""Cinematic prologue: six animated chapters, original game artwork, no gameplay changes."""
import math
import random
from functools import lru_cache

import pygame
from . import sprites as SPR
from .pixel_enemies import frame, INDEX
from .settings import W, H

# (chapter, subtitle, theme, seconds, two timed captions, accent)
SCENES = (
    ("01", "El llegat", "fortalesa", 12.0, (
        ("NARRADOR", "Sota la muntanya, els gremis van alçar una ciutat.", "Els seus cristalls guardaven la memòria de generacions."),
        ("NARRADOR", "Tot el que havien descobert vivia dins d'aquella llum.", "Fins que el cor de la ciutat va començar a fallar.")
    ), (242, 195, 131)),
    ("02", "La Fractura", "cristall", 13.0, (
        ("NARRADOR", "Una nit, una galeria es va enfonsar.", "La llum es va trencar. Els camins es van separar."),
        ("NARRADOR", "Els supervivents es van dispersar pels vuit biomes.", "El cor de la ciutat va quedar en silenci.")
    ), (163, 211, 255)),
    ("03", "El caminant", "coves", 11.0, (
        ("NARRADOR", "Molt temps després, un goblin troba un fragment.", "Encara conserva una espurna de la llum antiga."),
        ("NARRADOR", "El fragment assenyala un lloc que encara respira.", "Un refugi, amagat entre les profunditats.")
    ), (152, 229, 187)),
    ("04", "Una veu entre les runes", "mines", 13.0, (
        ("IORA · CARTÒGRAFA", "Aquesta llum... Creia que l'havíem perduda per sempre.", "Els meus mapes ja no reconeixen aquests camins."),
        ("IORA · CARTÒGRAFA", "Vine al santuari. No som els únics que quedem.", "Potser encara podem reconstruir el nostre món.")
    ), (250, 212, 145)),
    ("05", "El darrer refugi", "panta", 12.0, (
        ("NARRADOR", "La Casa dels Gremis encara s'alça entre les ruïnes.", "La forja i l'arxiu esperen una nova oportunitat."),
        ("NARRADOR", "Cada record recuperat pot retornar-li la vida.", "I cada decisió deixarà una empremta en els habitants.")
    ), (235, 181, 111)),
    ("06", "Més enllà de la porta", "tron", 11.0, (
        ("NARRADOR", "A l'altra banda, els guardians custodien els secrets.", "El camí cap al cor perdut encara és desconegut."),
        ("EL TEU VIATGE COMENÇA", "El santuari serà el teu punt de partida.", "Explora. Descobreix. Reconstrueix.")
    ), (246, 218, 159)),
)

def start(g):
    g.story_scene = 0
    g.story_elapsed = 0.0
    g.mode = "story"
    g.sfx.start_story()

def finish(g):
    g.sfx.stop_story()
    g.opts["story_seen"] = True
    g.opts["tutorial_done"] = True
    g.save_settings()
    g.mode = "play"

def advance(g, direction):
    n = g.story_scene + direction
    if n >= len(SCENES):
        finish(g)
        return
    g.story_scene = max(0, n)
    g.story_elapsed = 0.0
    g.sfx.play("ui_move")

def update(g, dt):
    if g.inp.pressed("pause") or g.inp.pressed("tut_skip"):
        finish(g)
        return
    if g.inp.pressed("m_left"):
        advance(g, -1)
        return
    g.story_elapsed += max(0.0, dt)
    duration = SCENES[g.story_scene][3]
    if (g.story_elapsed >= duration or g.inp.pressed("m_right")
            or g.inp.pressed("interact") or g.inp.pressed("jump")):
        advance(g, 1)

def clamp(v):
    return max(0.0, min(1.0, v))

def ease(v):
    v = clamp(v)
    return v*v*(3-2*v)

@lru_cache(maxsize=32)
def image(name, w, h):
    src = SPR.load(name)
    return pygame.transform.scale(src, (max(1, w), max(1, h)))

@lru_cache(maxsize=24)
def fitted(name, height):
    src = SPR.load(name)
    return image(name, round(src.get_width()*height/src.get_height()), height)

@lru_cache(maxsize=8)
def layers(theme):
    return (fitted("biomes/"+theme+"_far.png", 440),
            fitted("biomes/"+theme+"_mid.png", 390))

def repeat(s, img, x, y):
    w = img.get_width()
    x = int(x) % w - w
    while x < W:
        s.blit(img, (x, int(y)))
        x += w

def at(s, img, x, bottom):
    s.blit(img, (round(x-img.get_width()/2), round(bottom-img.get_height())))

@lru_cache(maxsize=36)
def glow(color, size):
    # Cached transparent radial light; no per-frame surface allocation for lights.
    surf = pygame.Surface((size*2, size*2), pygame.SRCALPHA)
    for r in range(size, 0, -2):
        a = int(100 * (1-r/size)**2)
        pygame.draw.circle(surf, (*color,a), (size,size), r)
    return surf

def light(s, color, size, x, y):
    size = int(size)
    s.blit(glow(color, size), (int(x)-size, int(y)-size))

@lru_cache(maxsize=1)
def vignette():
    surf = pygame.Surface((W,H), pygame.SRCALPHA)
    for i in range(90):
        a = int(4 + 75*(1-i/90)**2)
        pygame.draw.rect(surf,(4,6,13,a),(i,i,W-2*i,H-2*i),1)
    return surf

@lru_cache(maxsize=8)
def floor_art(theme):
    surf = pygame.Surface((W,112),pygame.SRCALPHA)
    tiles = SPR.tileset(theme)
    for x in range(0,W,32):
        tile = tiles[0]
        surf.blit(tile,(x,0))
        for y in range(32,112,32):
            surf.blit(tiles[min(1,len(tiles)-1)],(x,y))
    shade = pygame.Surface((W,112),pygame.SRCALPHA)
    for y in range(112):
        pygame.draw.line(shade,(5,8,15,int(200*y/112)),(0,y),(W,y))
    surf.blit(shade,(0,0))
    return surf

def stage(s, theme, t, accent):
    far, mid = layers(theme)
    s.fill((10,15,26))
    repeat(s, far, -85-t*5, 0)
    repeat(s, mid, 30-t*13, 30)
    light(s, accent, 160, W//2, 148)

def ground(s, theme, y=344):
    s.blit(floor_art(theme),(0,y))

def hero(s, role, t, x, y, height=126, face=1):
    count = INDEX["player"][role]
    fr, ax, ay, _ = frame("player",role,int(t*10)%count,face,height)
    s.blit(fr,(round(x-ax),round(y-ay)))

def mote_field(s, t, color, count=44):
    for i in range(count):
        x = (i*127 + math.sin(i*2.7+t*.5)*29 - t*(5+i%5)) % W
        y = 44+(i*59-t*(7+i%4))%295
        c = tuple(int(v*(.40+.25*(1+math.sin(i+t*1.6)))) for v in color)
        pygame.draw.circle(s,c,(int(x),int(y)),1+(i%9==0))

def crystal(s,x,y,t,accent,broken=False):
    light(s,accent,112,x,y)
    # Large relic with a different silhouette from ordinary world pickups.
    at(s,fitted("biomes/cristall_relic0.png",190),x,y+90)
    for i in range(11 if broken else 5):
        phase=i*2.399+t*(.24 if not broken else .58)
        rad=(72+i*5 if broken else 37+i*7)
        px=int(x+math.cos(phase)*rad)
        py=int(y+math.sin(phase)*rad*.65)
        pygame.draw.polygon(s,accent,[(px,py-6),(px+3,py),(px,py+5),(px-3,py)])
    if broken:
        pts=[(x-12,44),(x+18,108),(x-22,160),(x+26,220),(x-7,309)]
        pygame.draw.lines(s,(52,91,128),False,pts,7)
        pygame.draw.lines(s,accent,False,pts,2)

@lru_cache(maxsize=1)
def film_layer():
    return pygame.Surface((W,H))

def veil(s,color,alpha):
    if alpha <= 0:
        return
    layer=film_layer()
    layer.fill(color)
    layer.set_alpha(max(0,min(255,int(alpha))))
    s.blit(layer,(0,0))

def shot(s,t,zoom,pan=0):
    # One low-resolution composition and one bounded nearest-neighbour camera pass.
    if zoom<=1.001 and not pan:
        return
    w=max(W,round(W*zoom)); h=max(H,round(H*zoom))
    enlarged=pygame.transform.scale(s,(w,h))
    s.blit(enlarged,((W-w)//2+int(pan),(H-h)//2))

def dust(s,t,accent,origin=(480,190),strength=1.0):
    # Deterministic particles: scrubbing or replaying a chapter gives the same frame.
    for i in range(55):
        angle=i*2.399
        age=max(0,t)*(0.65+(i%7)*0.065)
        px=origin[0]+math.cos(angle)*age*(28+i%11*5)
        py=origin[1]+math.sin(angle)*age*(20+i%8*4)+age*age*10
        if 0<px<W and 34<py<410:
            size=max(1,int((4+i%4)*(1-clamp(t/9))))
            col=tuple(int(v*(.40+.60*strength)) for v in accent)
            pygame.draw.polygon(s,col,[(int(px),int(py)-size),(int(px)+size,int(py)),(int(px),int(py)+size),(int(px)-size,int(py))])

def fragment(s,x,y,t,accent,scale=1.0):
    a=round(13*scale); b=round(7*scale)
    light(s,accent,max(24,round(56*scale)),x,y)
    pygame.draw.polygon(s,(43,95,85),[(x,y-a),(x+b,y),(x,y+a),(x-b,y)])
    pygame.draw.polygon(s,accent,[(x,y-a),(x+b,y),(x,y+a),(x-2,y)])
    pygame.draw.polygon(s,(226,255,239),[(x,y-a),(x+2,y-2),(x,y+2),(x-b,y)])

# Bespoke cinematic scenery, drawn once at pixel-art resolution.
# The scene is not a baked screenshot: characters and lights remain independent.
PALETTES = (
    ((17,23,43),(30,40,65),(55,60,78),(105,103,116),(168,132,88)),
    ((15,24,43),(27,43,65),(49,64,83),(98,123,142),(114,163,190)),
    ((12,25,40),(22,46,61),(44,64,75),(93,114,116),(124,158,143)),
    ((27,24,35),(50,40,49),(77,63,64),(124,102,83),(191,145,86)),
    ((19,28,40),(35,46,57),(66,73,76),(111,113,105),(184,148,91)),
    ((24,22,44),(40,37,64),(62,52,81),(105,90,120),(192,151,87)),
)

def tint(c,k):
    return tuple(max(0,min(255,int(v*k))) for v in c)

def stone(s,r,c,rng):
    x,y,w,h=map(int,r)
    if w<2 or h<2:return
    q=tint(c,rng.uniform(.78,1.18))
    pygame.draw.rect(s,tint(q,.43),(x,y,w,h))
    pygame.draw.rect(s,q,(x+1,y+1,w-2,h-2))
    pygame.draw.line(s,tint(q,1.33),(x+1,y+1),(x+w-2,y+1))
    pygame.draw.line(s,tint(q,.73),(x+1,y+h-2),(x+w-2,y+h-2))
    for _ in range(max(1,w*h//35) if w>2 and h>2 else 0):
        px=rng.randrange(x+1,x+w-1);py=rng.randrange(y+1,y+h-1)
        s.set_at((max(0,min(s.get_width()-1,px)),max(0,min(s.get_height()-1,py))),tint(q,rng.choice((.78,.91,1.16))))

def masonry(s,r,c,rng,bw=18,bh=9):
    x,y,w,h=map(int,r)
    pygame.draw.rect(s,tint(c,.40),(x,y,w,h))
    for row,yy in enumerate(range(y,y+h,bh)):
        for xx in range(x-(bw//2 if row%2 else 0),x+w,bw):
            l=max(x,xx); rr=min(x+w,xx+bw)
            stone(s,(l,yy,rr-l,min(bh,y+h-yy)),c,rng)

def arch(s,x,y,w,h,c,inside,rng,th=10):
    # Straight jambs and a segmented semicircular masonry arch.
    rr=pygame.Rect(x,y,w,h)
    pygame.draw.rect(s,inside,rr,border_top_left_radius=w//2,border_top_right_radius=w//2)
    cy=y+w//2; cx=x+w//2
    for i in range(13):
        a0=math.pi+i*math.pi/13;a1=math.pi+(i+1)*math.pi/13
        outer=w/2+th; inner=w/2
        pts=[(int(cx+math.cos(a)*r),int(cy+math.sin(a)*r)) for a,r in ((a0,inner),(a0,outer),(a1,outer),(a1,inner))]
        pygame.draw.polygon(s,tint(c,rng.uniform(.83,1.13)),pts)
        pygame.draw.lines(s,tint(c,.47),True,pts,1)
    for xx in (x-th,x+w):
        masonry(s,(xx,cy,th,y+h-cy),c,rng,th,11)

def banner(s,x,y,w,h,c,gold):
    pygame.draw.line(s,tint(gold,.72),(x-5,y),(x+w+5,y),3)
    pygame.draw.circle(s,gold,(x-5,y),2);pygame.draw.circle(s,gold,(x+w+5,y),2)
    pts=[(x,y+3),(x+w,y+3),(x+w,y+h-13),(x+w//2,y+h),(x,y+h-13)]
    pygame.draw.polygon(s,tint(c,.65),pts)
    pygame.draw.polygon(s,c,[(x+3,y+4),(x+w-3,y+4),(x+w-3,y+h-15),(x+w//2,y+h-4),(x+3,y+h-15)])
    pygame.draw.lines(s,tint(gold,.65),False,[(x+1,y+3),(x+1,y+h-13),(x+w//2,y+h-1),(x+w-1,y+h-13),(x+w-1,y+3)])
    cx=x+w//2;cy=y+h//2
    pygame.draw.circle(s,gold,(cx,cy),max(3,w//5),1)
    for i in range(8):
        a=i*math.pi/4
        pygame.draw.line(s,gold,(cx+int(math.cos(a)*3),cy+int(math.sin(a)*3)),(cx+int(math.cos(a)*w*.32),cy+int(math.sin(a)*w*.32)))

def pillar(s,x,y,w,h,c,rng):
    masonry(s,(x,y,w,h),c,rng,w,12)
    stone(s,(x-3,y,w+6,7),c,rng)
    stone(s,(x-4,y+h-8,w+8,8),c,rng)
    pygame.draw.line(s,tint(c,1.25),(x+2,y+8),(x+2,y+h-10))

def moss(s,x,y,w,rng,color=(87,108,52)):
    for i in range(w):
        if rng.random()<.54:
            length=rng.randint(1,5)
            pygame.draw.line(s,tint(color,rng.uniform(.65,1.25)),(x+i,y),(x+i,y+length))

def candles(s,x,y,count,rng):
    for i in range(count):
        xx=x+i*5;h=rng.randint(5,11)
        pygame.draw.rect(s,(169,127,65),(xx,y-h,3,h))
        pygame.draw.line(s,(244,205,129),(xx,y-h),(xx,y-1))
        pygame.draw.rect(s,(255,190,69),(xx+1,y-h-3,1,3))
        s.set_at((xx+1,y-h-4),(255,237,164))

def crystal_cluster(s,x,y,scale=1):
    for dx,h,w in ((-8,11,5),(0,23,7),(9,14,5)):
        xx=x+int(dx*scale);hh=int(h*scale);ww=int(w*scale)
        pts=[(xx,y-hh),(xx+ww,y-hh//2),(xx+ww//2,y),(xx-ww//2,y),(xx-ww,y-hh//2)]
        pygame.draw.polygon(s,(43,133,199),pts)
        pygame.draw.polygon(s,(120,221,255),[(xx,y-hh),(xx,y-2),(xx-ww,y-hh//2)])
        pygame.draw.lines(s,(181,235,255),False,pts[:3],1)

def lantern(s,x,y):
    pygame.draw.line(s,(108,81,56),(x-17,y-18),(x,y-18),2)
    pygame.draw.line(s,(151,114,66),(x,y-18),(x,y-9),2)
    pygame.draw.rect(s,(67,45,33),(x-6,y-9,13,16))
    pygame.draw.rect(s,(230,157,63),(x-4,y-7,9,12))
    pygame.draw.rect(s,(255,223,135),(x-2,y-5,5,8))
    pygame.draw.line(s,(100,64,32),(x-6,y+7),(x+6,y+7),2)
    pygame.draw.line(s,(114,77,38),(x,y-8),(x,y+6))

@lru_cache(maxsize=6)
def cinematic_set(n):
    rng=random.Random(8273+n*101)
    bg,far,mid,rock,gold=PALETTES[n]
    # Draw on a fixed 480x270 canvas, then enlarge without smoothing.
    s=pygame.Surface((480,270))
    for y in range(270):
        pygame.draw.line(s,tuple(int(bg[i]+(far[i]-bg[i])*min(1,y/235)) for i in range(3)),(0,y),(480,y))
    for x in (-30,71,172,273,374,475):
        arch(s,x,30,70,164,far,tint(bg,.85),rng,7)
        for k in (x+21,x+46):
            pygame.draw.line(s,tint(far,1.15),(k,62),(k,170),2)
        pygame.draw.line(s,tint(far,1.18),(x,104),(x+70,104),2)
    for x in (45,427):
        pillar(s,x,0,20,190,mid,rng)
    for x,y,w,h in ((0,6,40,189),(440,0,40,195)):
        masonry(s,(x,y,w,h),rock,rng,18,11)
        moss(s,x,y+12,w,rng)
    banner(s,78,26,27,64,(37,83,124) if n!=3 else (112,49,46),gold)
    banner(s,376,17,31,76,(46,65,112) if n!=3 else (98,54,49),gold)
    lantern(s,53,85);lantern(s,426,76)
    # Side ruins and uneven ledges, never floating props.
    for side in (-1,1):
        for i in range(3):
            width=28+i*15
            xx=0 if side<0 else 480-width
            yy=154+i*13
            masonry(s,(xx,yy,width,192-yy),rock,rng)
            moss(s,xx,yy,width,rng)
        xx=35 if side<0 else 429
        candles(s,xx,167,3,rng)
    if n in (0,1):
        # The memory shrine; crystal is rendered independently above the stone.
        for i in range(4):
            w=134-18*i
            masonry(s,(310-w//2,192-7*(i+1),w,7),rock,rng,15,7)
        pillar(s,267,99,15,65,rock,rng)
        pillar(s,338,99,15,65,rock,rng)
        pygame.draw.arc(s,gold,(269,48,82,103),0,math.pi,3)
        banner(s,299,168,22,24,(38,72,109),gold)
        candles(s,248,184,3,rng);candles(s,354,184,3,rng)
        crystal_cluster(s,245,177,.8);crystal_cluster(s,380,191,.9)
    elif n==2:
        for x,y in ((51,174),(413,178),(390,187),(92,191)):
            crystal_cluster(s,x,y,.65)
        for i,(x,y,w,h) in enumerate(((340,174,18,18),(358,165,23,27),(381,150,22,42))):
            masonry(s,(x,y,w,h),rock,rng);moss(s,x,y,w,rng)
    elif n==3:
        # Cartographer's workshop: timber, crates and an actual desk.
        for x in (108,355):
            pygame.draw.rect(s,(64,44,35),(x,25,9,167))
            pygame.draw.line(s,(129,91,55),(x+1,26),(x+1,190),2)
        for yy in (27,45):
            pygame.draw.rect(s,(83,58,43),(35,yy,410,7))
            pygame.draw.line(s,(146,105,66),(35,yy),(445,yy))
        for x,y in ((65,165),(87,174),(398,172)):
            pygame.draw.rect(s,(72,46,34),(x,y,22,192-y))
            pygame.draw.rect(s,(140,92,55),(x+2,y+2,18,190-y),1)
            pygame.draw.line(s,(118,79,49),(x+3,y+3),(x+18,189),2)
        crystal_cluster(s,73,165,.65)
        pygame.draw.polygon(s,(104,70,45),[(390,127),(438,122),(436,166),(391,168)])
        pygame.draw.polygon(s,(191,162,112),[(394,130),(433,126),(431,162),(395,164)])
        pygame.draw.lines(s,(108,84,67),False,[(399,156),(407,142),(414,151),(423,136),(430,154)],1)
    elif n==4:
        for x in (122,340):
            pillar(s,x,87,18,105,rock,rng)
            candles(s,x+2,183,3,rng)
    # Detailed ground, laid last so all architecture touches it.
    masonry(s,(0,192,480,78),rock,rng,22,11)
    pygame.draw.line(s,gold,(0,192),(480,192),1)
    for x in range(0,480,43):
        moss(s,x,194,rng.randint(5,21),rng)
    return pygame.transform.scale(s,(W,H))

def backdrop(s,n,t,accent):
    s.blit(cinematic_set(n),(0,0))
    light(s,(255,185,91),100,int(W*53/480),int(H*85/270))
    light(s,(255,181,91),90,int(W*426/480),int(H*76/270))
    # Moving particles are separate from the cached scenery.

def relic(s,x,y,t,accent,broken=False):
    yy=y+int(4*math.sin(t*1.6))
    light(s,(86,177,255),135,x,yy)
    if not broken:
        pts=[(x,yy-48),(x+31,yy-11),(x+18,yy+28),(x,yy+49),(x-18,yy+28),(x-31,yy-11)]
        pygame.draw.polygon(s,(44,111,205),pts)
        pygame.draw.polygon(s,(90,200,248),[pts[0],(x,yy+34),pts[5]])
        pygame.draw.polygon(s,(35,73,166),[pts[0],pts[1],(x,yy+34)])
        pygame.draw.polygon(s,(151,232,255),[(x,yy-48),(x+8,yy-5),(x,yy+12),(x-12,yy-12)])
        pygame.draw.lines(s,(206,245,255),True,pts,2)
    else:
        dust(s,max(0,t-3.3),accent,(x,yy))
    for i in range(9):
        angle=i*math.tau/9+t*.45
        px=x+int(math.cos(angle)*50);py=yy+int(math.sin(angle)*67)
        pygame.draw.circle(s,(163,218,250),(px,py),1+i%3)

@lru_cache(maxsize=1)
def gate_art():
    rng=random.Random(87);s=pygame.Surface((210,178),pygame.SRCALPHA)
    rock=(99,86,111);gold=(221,172,92)
    for i in range(4):
        masonry(s,(8+i*12,166-i*6,194-i*24,6),rock,rng,13,6)
    arch(s,63,26,84,117,rock,(21,19,42),rng,14)
    for x in (37,155):
        pillar(s,x,56,19,96,rock,rng)
        stone(s,(x-5,51,29,8),rock,rng)
        stone(s,(x-5,144,29,9),rock,rng)
        crystal_cluster(s,x+10,143,.85)
        candles(s,x-9,166,3,rng)
    pygame.draw.arc(s,gold,(63,26,84,84),0,math.pi,2)
    for x in (63,146):pygame.draw.line(s,gold,(x,67),(x,143),2)
    for i in range(11):
        a=math.pi+i*math.pi/10
        x=105+int(math.cos(a)*49);y=68+int(math.sin(a)*49)
        pygame.draw.line(s,gold,(x-2,y),(x+2,y+3))
    crystal_cluster(s,105,28,1.15)
    return pygame.transform.scale(s,(420,356))

def portal(s,t,x,y,accent):
    at(s,gate_art(),x,y+18)
    amount=ease((t-1.6)/3.2)
    if amount>0:
        # Animated luminous interior is confined to the stone opening.
        w,h=156,230
        field=pygame.Surface((w,h),pygame.SRCALPHA)
        mask=pygame.Surface((w,h),pygame.SRCALPHA)
        pygame.draw.rect(mask,(255,255,255,255),(0,0,w,h),border_top_left_radius=78,border_top_right_radius=78)
        for yy in range(h):
            q=yy/h
            col=(int((31+125*q)*amount),int((22+59*q)*amount),int((65+35*q)*amount),255)
            pygame.draw.line(field,col,(0,yy),(w,yy))
        for i in range(76):
            ang=i*2.399+t*1.8
            radius=12+(i*19)%63
            yy=(i*41-int(t*41))%h
            xx=w//2+int(math.sin(ang)*radius)
            pygame.draw.circle(field,(255,200,104,235),(xx,yy),1+i%3)
        for i in range(3):
            pts=[(int(w/2+math.sin(j*.13+t*2+i)*min(57,j*.3)),h-j) for j in range(5,h,4)]
            pygame.draw.lines(field,(235,165,84,230),False,pts,2)
        field.blit(mask,(0,0),special_flags=pygame.BLEND_RGBA_MULT)
        field.set_alpha(int(255*amount))
        s.blit(field,(x-w//2,y-276))
        light(s,accent,105,x,y-64)

def scene(s,n,t,duration,theme,accent):
    u=ease(t/duration);floor=round(H*192/270)
    backdrop(s,n,t,accent)
    if n==0:
        relic(s,620,207,t,(112,203,255))
        hero(s,"idle",t,280,floor,104)
        shot(s,t,1.0+.035*u)
    elif n==1:
        fracture=3.3
        relic(s,620,207,t,accent,t>=fracture)
        if t>=fracture:
            dt=t-fracture
            shot(s,t,1.025,int(math.sin(dt*34)*8*max(0,1-dt/1.1)))
            veil(s,(197,224,255),80*max(0,1-dt/.40))
            veil(s,(4,9,20),90*ease((dt-1)/5))
    elif n==2:
        approach=ease(t/4.6)
        hx=180+int(300*approach)
        hero(s,"run" if t<4.6 else "idle",t,hx,floor,112)
        pickup=ease((t-4.6)/1.8)
        fx=int(566+(hx+43-566)*pickup)
        fy=int(278+(floor-80-278)*pickup+4*math.sin(t*2.4))
        fragment(s,fx,fy,t,accent,1.3)
        if t>6.4:
            for i in range(9):
                p=clamp((t-6.4-i*.2)/1.4)
                pygame.draw.circle(s,accent,(fx+int((W-70-fx)*p),fy-int(100*p)),1+i%2)
    elif n==3:
        hero(s,"idle",t,300,floor,112)
        # Keep the existing portrait at a plausible character scale, behind a desk.
        at(s,fitted("sanctuary/iora_portrait.png",120),650,floor-10)
        desk=pygame.Rect(590,floor-48,147,48)
        pygame.draw.rect(s,(64,42,30),desk)
        pygame.draw.rect(s,(143,99,59),(590,floor-48,147,7))
        for xx in range(598,737,24):
            pygame.draw.line(s,(106,69,44),(xx,floor-39),(xx,floor-3),2)
        fragment(s,480,floor-100+int(4*math.sin(t*2)),t,accent,.9)
    elif n==4:
        hall0=fitted("sanctuary/hall_0.png",300)
        hall3=fitted("sanctuary/hall_3.png",300)
        at(s,hall0,W//2,floor)
        restoration=ease((t-4)/5)
        if restoration>0:
            blend=hall3.copy();blend.set_alpha(int(255*restoration))
            at(s,blend,W//2,floor)
        hero(s,"run" if t<3.2 else "idle",t,170+int(122*ease(t/3.2)),floor,105)
        if restoration>0:light(s,accent,100,480,240)
    else:
        portal(s,t,640,floor,accent)
        walk=ease((t-.8)/7.4)
        hx=180+int(460*walk)
        if t<8.5:
            hero(s,"run" if t<8.1 else "idle",t,hx,floor,112)
        if t>7.5:light(s,accent,130,640,floor-118)
        veil(s,(9,15,24),180*ease((t-8.5)/2.3))
    mote_field(s,t,accent,36)
    s.blit(vignette(),(0,0))

@lru_cache(maxsize=6)
def panel(accent):
    surf=pygame.Surface((W,144),pygame.SRCALPHA)
    surf.fill((9,13,24,250))
    pygame.draw.rect(surf,(46,39,34),(12,5,W-24,132),2)
    pygame.draw.rect(surf,(177,134,69),(15,8,W-30,126),1)
    for x,dx in ((15,1),(W-16,-1)):
        for y,dy in ((8,1),(133,-1)):
            pygame.draw.lines(surf,(230,183,100),False,[(x,y+dy*15),(x+dx*4,y+dy*15),(x+dx*4,y+dy*5),(x+dx*15,y+dy*5),(x+dx*15,y)])
    pygame.draw.line(surf,(107,83,55),(32,48),(W-32,48))
    cx=W//2
    pygame.draw.polygon(surf,accent,[(cx,44),(cx+5,48),(cx,52),(cx-5,48)],1)
    return surf

def draw(g):
    s=g.screen
    n=g.story_scene
    number,title,theme,duration,captions,accent=SCENES[n]
    t=g.story_elapsed
    scene(s,n,t,duration,theme,accent)
    s.blit(panel(accent),(0,H-144))
    g.draw_text(number,g.f_mid,accent,33,H-136,shadow=False)
    g.draw_text(title,g.f_mid,(247,240,226),99,H-136,shadow=False)
    speaker,line1,line2=captions[1 if t>=duration/2 else 0]
    g.draw_text(speaker,g.f_small,accent,33,H-88,shadow=False)
    g.draw_text(line1,g.f,(236,235,230),33,H-66,shadow=False)
    g.draw_text(line2,g.f,(236,235,230),33,H-39,shadow=False)
    if n==3:
        # The full portrait belongs in the dialogue interface, never as a giant NPC.
        portrait=fitted("sanctuary/iora_portrait.png",122)
        px=W-85;py=H-12
        pygame.draw.rect(s,(30,34,46),(px-57,H-137,114,125))
        pygame.draw.rect(s,(177,134,69),(px-57,H-137,114,125),1)
        at(s,portrait,px,py)
    pygame.draw.rect(s,(9,13,24),(0,0,W,25))
    g.draw_text("SHANGRI-LA FRONTIER",g.f_small,(232,225,211),16,4,shadow=False)
    g.draw_text("← anterior   G / Espai següent   Esc ometre",g.f_small,(190,194,204),W-16,4,right=True,shadow=False)
    step=(W-44)/len(SCENES)
    for i in range(len(SCENES)):
        xx=22+int(i*step)
        pygame.draw.rect(s,(57,61,73),(xx,H-5,int(step)-5,3))
        frac=1 if i<n else clamp(t/duration) if i==n else 0
        if frac:pygame.draw.rect(s,accent,(xx,H-5,int((step-5)*frac),3))
    fade=max(0,1-t/.48,1-(duration-t)/.55)
    if fade>0:veil(s,(8,10,18),255*clamp(fade))
