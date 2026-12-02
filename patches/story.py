"""Cinematic prologue: six animated chapters, original game artwork, no gameplay changes."""
import math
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

def portal(s,t,x,y,accent):
    arch=pygame.Rect(x-83,y-244,166,244)
    pygame.draw.rect(s,(24,26,38),arch,border_radius=77)
    pygame.draw.rect(s,(102,91,84),arch,12,border_radius=77)
    pygame.draw.rect(s,(176,144,99),arch.inflate(-16,-16),2,border_radius=65)
    amount=ease((t-2.7)/3.7)
    if amount>0:
        for i in range(7):
            radius=int((18+i*9)*amount)
            pygame.draw.ellipse(s,(35+i*12,56+i*11,66+i*9),(x-radius,y-122-radius*1.35,radius*2,max(1,radius*2.7)),2)
        light(s,accent,105,x,y-118)
        for i in range(12):
            ang=i*math.tau/12+t*.3
            px=x+int(math.cos(ang)*58)
            py=y-122+int(math.sin(ang)*91)
            pygame.draw.circle(s,accent,(px,py),2)

def scene(s,n,t,duration,theme,accent):
    u=ease(t/duration)
    floor=384
    if n == 0:
        # Establishing shot, then a descent into the city and its living crystal.
        if t<5.7:
            z=1.06+.12*ease(t/5.7)
            w=max(W,int(W*z)//16*16)
            h=round(w*H/W)
            art=image("title_art.png",w,h)
            s.blit(art,(-(w-W)//2+int(15*(.5-u)),-(h-H)//2))
            light(s,(255,183,104),104,650,160)
            veil(s,(7,10,19),95*ease((t-4.9)/.8))
        else:
            local=t-5.7
            stage(s,theme,local,accent)
            ground(s,theme,floor)
            for x0 in (110,260,700,850):
                at(s,fitted("decor_crystal_c.png",55),x0,floor)
                light(s,accent,44,x0,floor-28)
            crystal(s,W//2,220,local,accent)
            shot(s,t,1.02+.08*ease(local/6))
            veil(s,(7,10,19),95*(1-ease(local/.7)))
    elif n == 1:
        fracture=3.3
        dt=max(0,t-fracture)
        stage(s,theme,t,accent)
        ground(s,theme,floor)
        for i,x0 in enumerate((90,236,714,870)):
            at(s,fitted("decor_crystal_c.png",60),x0,floor)
            if t<fracture:
                light(s,accent,45,x0,floor-33)
        crystal(s,W//2,220,t,accent,broken=t>=fracture)
        if t>=fracture:
            # Fracture: travelling cracks, scattered fragments, dust and camera recoil.
            for i in range(9):
                x0=W//2+(i-4)*55
                pts=[(x0,384),(x0+(i%3-1)*25,355),(x0+(i%4-2)*34,332)]
                pygame.draw.lines(s,(56,81,106),False,pts,3)
            dust(s,dt,accent,(W//2,205),max(.15,1-dt/10))
            shot(s,t,1.06,int(math.sin(dt*39)*12*max(0,1-dt/1.1)))
            veil(s,(204,229,247),110*max(0,1-dt/.42))
            veil(s,(5,10,22),115*ease((dt-2)/6))
        else:
            shot(s,t,1.03+.04*ease(t/fracture))
    elif n == 2:
        stage(s,theme,t,accent)
        ground(s,theme,floor)
        for x0 in (55,300,730,920):
            at(s,fitted("decor_rock.png",28),x0,floor)
        approach=ease(t/4.6)
        hx=125+int(450*approach)
        hero(s,"run" if t<4.6 else "idle",t,hx,floor,130)
        pickup=ease((t-4.6)/1.8)
        fx=int(658+(hx+43-658)*pickup)
        fy=int(342+(276-342)*pickup+5*math.sin(t*2.4))
        fragment(s,fx,fy,t,accent,1.1)
        if t>6.4:
            for i in range(5):
                p=clamp((t-6.4-i*.2)/1.4)
                bx=fx+int((W-70-fx)*p)
                by=fy-int(120*p)
                pygame.draw.circle(s,accent,(bx,by),max(1,3-i//2))
        shot(s,t,1.0+.08*ease((t-4.1)/3),-int(20*ease((t-4.1)/3)))
    elif n == 3:
        stage(s,theme,t,accent)
        ground(s,theme,floor)
        at(s,fitted("decor_lantern.png",62),815,floor)
        light(s,(255,183,94),120,815,floor-45)
        close=ease((t-5.8)/1.3)
        hero(s,"idle",t,290-int(30*close),floor,124)
        # Iora's portrait is framed as an intentional reverse-shot, not a world NPC sprite.
        portrait_h=250+int(48*close)
        px=686-int(38*close)
        at(s,fitted("sanctuary/iora_portrait.png",portrait_h),px,floor+5)
        fragment(s,399,308+int(4*math.sin(t*2)),t,accent,.65)
        pygame.draw.line(s,accent,(422,308),(500,308),1)
        shot(s,t,1.02+.06*close)
    elif n == 4:
        stage(s,theme,t,accent)
        ground(s,theme,floor)
        hall0=fitted("sanctuary/hall_0.png",330)
        hall3=fitted("sanctuary/hall_3.png",330)
        at(s,hall0,W//2,floor)
        restoration=ease((t-4)/5)
        if restoration>0:
            blend=hall3.copy()
            blend.set_alpha(int(255*restoration))
            at(s,blend,W//2,floor)
        hero(s,"run" if t<3.2 else "idle",t,170+int(122*ease(t/3.2)),floor,105)
        if restoration>0:
            for x0 in (380,480,580):
                light(s,accent,60,x0,240)
            for i in range(14):
                px=320+(i*31)%340
                py=350-int((t*15+i*29)%170)
                pygame.draw.circle(s,accent,(px,py),1+i%2)
        shot(s,t,1.03+.05*u)
    else:
        stage(s,theme,t,accent)
        ground(s,theme,floor)
        for x0 in (170,790):
            at(s,fitted("decor_lantern.png",68),x0,floor)
            light(s,accent,80,x0,floor-50)
        portal(s,t,W//2,floor,accent)
        walk=ease((t-.8)/6.7)
        hx=190+int(285*walk)
        # The traveller disappears into the gate at the end of the sequence.
        if t<8.5:
            hero(s,"run" if t<7.5 else "idle",t,hx,floor,120)
        if t>7.5:
            light(s,accent,130,W//2,floor-118)
        shot(s,t,1.0+.11*ease((t-2)/6))
        veil(s,(9,15,24),180*ease((t-8.5)/2.3))
    mote_field(s,t,accent,36)
    s.blit(vignette(),(0,0))

@lru_cache(maxsize=1)
def panel():
    surf=pygame.Surface((W,128),pygame.SRCALPHA)
    for y in range(128):
        pygame.draw.line(surf,(8,10,19,min(255,215+int(y*.7))),(0,y),(W,y))
    return surf

def draw(g):
    s=g.screen
    n=g.story_scene
    number,title,theme,duration,captions,accent=SCENES[n]
    t=g.story_elapsed
    scene(s,n,t,duration,theme,accent)
    pygame.draw.rect(s,(8,10,18),(0,0,W,35))
    pygame.draw.line(s,accent,(28,34),(W-28,34),1)
    g.draw_text("SHANGRI-LA FRONTIER",g.f_small,(232,225,211),28,8,shadow=False)
    g.draw_text("PRÒLEG  /  EL LLEGAT DE LA FRACTURA",g.f_small,accent,W-28,8,right=True,shadow=False)
    s.blit(panel(),(0,H-128))
    pygame.draw.line(s,accent,(28,H-128),(W-28,H-128),1)
    g.draw_text(number,g.f_mid,accent,28,H-122,shadow=False)
    g.draw_text(title,g.f_mid,(247,240,226),94,H-122,shadow=False)
    speaker,line1,line2=captions[1 if t>=duration/2 else 0]
    g.draw_text(speaker,g.f_small,accent,28,H-83,shadow=False)
    g.draw_text(line1,g.f,(236,235,230),28,H-63,shadow=False)
    g.draw_text(line2,g.f,(236,235,230),28,H-39,shadow=False)
    step=(W-340)/len(SCENES)
    for i in range(len(SCENES)):
        xx=28+int(i*step)
        pygame.draw.rect(s,(57,61,73),(xx,H-5,int(step)-5,3))
        frac=1 if i<n else clamp(t/duration) if i==n else 0
        if frac: pygame.draw.rect(s,accent,(xx,H-5,int((step-5)*frac),3))
    # Controls live in the header, away from subtitles and the composition.
    g.draw_text("← anterior   G / Espai següent   Esc ometre",g.f_small,(190,194,204),W-28,H-19,right=True,shadow=False)
    fade=max(0,1-t/.48,1-(duration-t)/.55)
    if fade>0:
        veil(s,(8,10,18),255*clamp(fade))
