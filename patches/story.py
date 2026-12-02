"""Cinematic prologue: six animated chapters, original game artwork, no gameplay changes."""
import math
from functools import lru_cache

import pygame
from . import sprites as SPR
from .pixel_enemies import frame, INDEX
from .settings import W, H

# (chapter, subtitle, theme, seconds, two timed captions, accent)
SCENES = (
    ("01", "La ciutat que recordava", "fortalesa", 12.0, (
        ("NARRADOR", "Sota la muntanya, els gremis van construir una ciutat.", "Els seus cristalls conservaven records, noms i camins."),
        ("NARRADOR", "Cada generació hi deixava una part de la seva història.", "Creien que res no podria esborrar aquell llegat.")
    ), (242, 195, 131)),
    ("02", "La nit de la Fractura", "cristall", 13.0, (
        ("NARRADOR", "Una galeria es va enfonsar. La llum dels cristalls es va trencar.", "Els passadissos van quedar separats i els arxius, soterrats."),
        ("NARRADOR", "Els supervivents es van dispersar pels vuit biomes.", "Ningú no va tornar a veure el cor de la ciutat.")
    ), (163, 211, 255)),
    ("03", "El caminant", "coves", 11.0, (
        ("NARRADOR", "Molt temps després, un goblin arriba a les profunditats.", "Entre les pedres descobreix un fragment que encara emet llum."),
        ("NARRADOR", "No sap a qui pertanyia aquell record.", "Però la seva resplendor assenyala un refugi encara habitat.")
    ), (152, 229, 187)),
    ("04", "Una veu entre les runes", "mines", 13.0, (
        ("IORA · CARTÒGRAFA", "Has trobat un fragment? Creia que tots s'havien perdut.", "Els camins ja no són com els dels meus mapes."),
        ("IORA · CARTÒGRAFA", "Vine al santuari. Hi trobaràs altres supervivents.", "Si recuperem els records, potser podrem obrir els camins.")
    ), (250, 212, 145)),
    ("05", "El darrer refugi", "panta", 12.0, (
        ("NARRADOR", "La Casa dels Gremis és una ombra del que havia estat.", "Però encara hi ha una forja, un arxiu i persones que esperen."),
        ("NARRADOR", "Cada fragment recuperat pot ajudar a restaurar la llar.", "Parla amb els habitants. Les teves decisions deixaran empremta.")
    ), (235, 181, 111)),
    ("06", "El primer pas", "tron", 11.0, (
        ("NARRADOR", "A les profunditats t'esperen guardians i secrets oblidats.", "Cada expedició és una oportunitat de recuperar el llegat."),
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

def scene(s,n,t,duration,theme,accent):
    u=ease(t/duration)
    if n == 0:
        # The original painted landscape establishes the world before the descent.
        z=1.04+.06*u
        # Quantize zoom to avoid an unbounded cache.
        w=int(W*z)//16*16
        h=round(w*H/W)
        art=image("title_art.png",w,h)
        s.blit(art,(-(w-W)//2+int(10*(.5-u)),-(h-H)//2))
        light(s,(255,183,104),104,650,160)
    elif n == 1:
        stage(s,theme,t,accent)
        ground(s,theme)
        for x in (100,245,715,860):
            at(s,fitted("decor_crystal_c.png",55),x,344)
        crystal(s,W//2,190,t,accent,broken=t>3)
        if 3<t<3.45:
            flash=pygame.Surface((W,H))
            flash.fill((180,210,239))
            flash.set_alpha(int(75*(1-(t-3)/.45)))
            s.blit(flash,(0,0))
    elif n == 2:
        stage(s,theme,t,accent)
        ground(s,theme)
        for x in (55,300,730,920):
            at(s,fitted("decor_rock.png",28),x,344)
        hx=160+int(365*ease(t/5.5))
        hero(s,"run" if t<5.5 else "idle",t,hx,344)
        fx=645
        light(s,accent,80,fx,300)
        cy=300+int(7*math.sin(t*2.5))
        pygame.draw.polygon(s,accent,[(fx,cy-15),(fx+9,cy),(fx,cy+13),(fx-9,cy)])
        pygame.draw.polygon(s,(220,255,234),[(fx,cy-13),(fx+4,cy),(fx,cy+3)])
    elif n == 3:
        stage(s,theme,t,accent)
        ground(s,theme)
        light(s,(255,183,94),120,687,207)
        at(s,fitted("decor_lantern.png",62),815,344)
        hero(s,"idle",t,300,344,124)
        # Iora's original portrait is a deliberately framed dialogue close-up.
        at(s,fitted("sanctuary/iora_portrait.png",268),690,351)
        pygame.draw.line(s,accent,(432,302),(510,302),1)
        light(s,accent,39,472,302)
    elif n == 4:
        stage(s,theme,t,accent)
        ground(s,theme)
        # Fade from the abandoned hall to the restored hall: an aspiration, not a save mutation.
        hall0=fitted("sanctuary/hall_0.png",295)
        hall3=fitted("sanctuary/hall_3.png",295)
        at(s,hall0,480,344)
        blend=hall3.copy()
        blend.set_alpha(int(255*ease((t-4)/5)))
        at(s,blend,480,344)
        hero(s,"idle",t,290,344,105)
        light(s,accent,75,480,208)
    else:
        stage(s,theme,t,accent)
        ground(s,theme)
        for x in (170,790):
            at(s,fitted("decor_lantern.png",68),x,344)
            light(s,accent,80,x,294)
        # A portal arch and the hero's first step; no live level is modified.
        pygame.draw.rect(s,(19,23,36),(399,106,162,238),border_radius=74)
        pygame.draw.rect(s,(111,96,88),(399,106,162,238),5,border_radius=74)
        pygame.draw.rect(s,(190,151,108),(407,114,146,230),2,border_radius=65)
        light(s,accent,110,480,222)
        hero(s,"run" if t<5 else "idle",t,215+int(240*ease(t/5)),344,112)
    mote_field(s,t,accent)
    s.blit(vignette(),(0,0))

@lru_cache(maxsize=1)
def panel():
    surf=pygame.Surface((W,176),pygame.SRCALPHA)
    for y in range(176):
        pygame.draw.line(surf,(8,10,19,min(255,235+int(y/8))),(0,y),(W,y))
    return surf

def draw(g):
    s=g.screen
    n=g.story_scene
    number,title,theme,duration,captions,accent=SCENES[n]
    t=g.story_elapsed
    scene(s,n,t,duration,theme,accent)
    pygame.draw.rect(s,(8,10,18),(0,0,W,43))
    pygame.draw.line(s,accent,(30,42),(W-30,42),1)
    g.draw_text("SHANGRI-LA FRONTIER",g.f_small,(232,225,211),30,13,shadow=False)
    g.draw_text("PRÒLEG  /  EL LLEGAT DE LA FRACTURA",g.f_small,accent,W-30,13,right=True,shadow=False)
    s.blit(panel(),(0,H-176))
    pygame.draw.line(s,accent,(30,H-175),(W-30,H-175),1)
    pygame.draw.rect(s,accent,(32,H-157,3,29))
    g.draw_text(number,g.f_mid,accent,48,H-157,shadow=False)
    g.draw_text(title,g.f_mid,(247,240,226),108,H-157,shadow=False)
    speaker,line1,line2=captions[1 if t>=duration/2 else 0]
    g.draw_text(speaker,g.f_small,accent,34,H-112,shadow=False)
    g.draw_text(line1,g.f,(236,235,230),34,H-86,shadow=False)
    g.draw_text(line2,g.f,(236,235,230),34,H-59,shadow=False)
    # Readable controls and chapter progress, always visible.
    step=(W-340)/len(SCENES)
    for i in range(len(SCENES)):
        x=34+int(i*step)
        pygame.draw.rect(s,(57,61,73),(x,H-18,int(step)-5,3))
        frac=1 if i<n else clamp(t/duration) if i==n else 0
        if frac: pygame.draw.rect(s,accent,(x,H-18,int((step-5)*frac),3))
    g.draw_text("← anterior   G / Espai següent   Esc ometre",g.f_small,(190,194,204),W-26,H-26,right=True,shadow=False)
    fade=max(0,1-t/.55,1-(duration-t)/.55)
    if fade>0:
        # Fade applies to the complete composition and never affects save state.
        overlay=pygame.Surface((W,H))
        overlay.fill((8,10,18))
        overlay.set_alpha(round(255*clamp(fade)))
        s.blit(overlay,(0,0))
