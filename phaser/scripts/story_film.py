"""Vortex's web film: twelve directed shots made from the original in-game art."""
from functools import lru_cache
import math
import random

import pygame
from deepcells import story as art

W, H = art.W, art.H
FILM_H = H - 144
FPS = 24
# Timed to the twelve readable caption cards. Keep this table alongside the film edit.
CHAPTERS = (
    ('01', 'El llegat', 'fortalesa', 8, (
        ('NARRADOR', 'Sota la muntanya, els gremis van alçar una ciutat.', ''),
        ('NARRADOR', 'Els cristalls en guardaven els records.', ''),
    ), (242, 195, 131)),
    ('02', 'La Fractura', 'cristall', 9, (
        ('NARRADOR', 'El cor va fallar. Una galeria es va enfonsar.', ''),
        ('NARRADOR', 'Els supervivents es van dispersar pels vuit biomes.', ''),
    ), (163, 211, 255)),
    ('03', 'El caminant', 'coves', 9, (
        ('NARRADOR', 'Molt temps després, un goblin troba un fragment.', ''),
        ('NARRADOR', 'La llum li assenyala un refugi entre les roques.', ''),
    ), (152, 229, 187)),
    ('04', 'Els mapes d’Iora', 'mines', 11, (
        ('IORA · CARTÒGRAFA', 'Pensava que havíem perdut aquesta llum.', ''),
        ('IORA · CARTÒGRAFA', 'Vine al santuari. Encara hi som a temps.', ''),
    ), (250, 212, 145)),
    ('05', 'La Casa dels Gremis', 'panta', 9, (
        ('NARRADOR', 'La Casa dels Gremis encara s’alça entre les ruïnes.', ''),
        ('NARRADOR', 'Cada record recuperat pot tornar-li la vida.', ''),
    ), (235, 181, 111)),
    ('06', 'Més enllà de la porta', 'tron', 9, (
        ('NARRADOR', 'Els guardians custodien el camí cap al cor perdut.', ''),
        ('NARRADOR', 'El santuari és el teu punt de partida.', ''),
    ), (246, 218, 159)),
)

def smooth(t):
    return art.ease(t)

def shade(c, scale):
    return tuple(int(v * scale) for v in c)

@lru_cache(maxsize=12)
def grade(index):
    rng = random.Random(1903 + index)
    s = pygame.Surface((W, FILM_H), pygame.SRCALPHA)
    for y in range(FILM_H):
        hl = abs(y/FILM_H-.5)*2
        pygame.draw.line(s, (8, 8, 23, round(7+30*hl**2)), (0,y), (W,y))
    for _ in range(2600):
        x,y = rng.randrange(W),rng.randrange(FILM_H)
        s.set_at((x,y),(198,176,132,rng.randrange(9,24)))
    return s

@lru_cache(maxsize=12)
def window(n):
    s = pygame.Surface((W, H))
    art.backdrop(s,n,0,CHAPTERS[n][-1])
    return s

@lru_cache(maxsize=5)
def closer(index):
    rng = random.Random(194 + index)
    s = pygame.Surface((480, 198))
    bg,far,mid,rock,gold = art.PALETTES[index]
    for y in range(198):
        c = tuple(round(bg[i]+(far[i]-bg[i])*(1-abs(y-96)/124)*.67) for i in range(3))
        pygame.draw.line(s,c,(0,y),(480,y))
    for j in range(0,480,22):
        for i in range(0,198,16):
            p = rng.random()
            if p>.56:
                x = j + (i%32)*.65
                art.stone(s,(x,i,rng.randrange(10,22),rng.randrange(6,14)),
                          art.tint(mid,.46+rng.random()*.32),rng)
    if index == 0:
        art.arch(s,127,12,226,169,art.tint(rock,.75),art.tint(bg,1.08),rng,14)
        art.pillar(s,79,18,18,171,mid,rng)
        art.pillar(s,383,18,18,171,mid,rng)
        for x in (100,360):
            art.candles(s,x,167,4,rng)
        for i in range(4):
            art.masonry(s,(126+i*19,183-i*8,228-i*38,8),rock,rng,15,8)
    elif index == 3:
        # Tilted map framed by a scuffed, planked writing desk.
        for i in range(12):
            wood=art.tint((99,65,41),.72+rng.random()*.25)
            pygame.draw.polygon(s,wood,[(0,i*17),(480,i*17-19),(480,i*17-3),(0,i*17+16)])
            for j in range(15):
                x=rng.randrange(480);y=i*17-round(x/27)+rng.randrange(1,16)
                pygame.draw.line(s,art.tint(wood,.77),(x,y),(x+rng.randrange(6,30),y-1))
        paper=[(103,21),(409,45),(382,170),(67,150)]
        pygame.draw.polygon(s,(43,29,25),[(x+6,y+5) for x,y in paper])
        pygame.draw.polygon(s,(158,123,76),paper)
        pygame.draw.polygon(s,(195,158,103),[(106,24),(405,47),(378,167),(71,148)])
        pygame.draw.lines(s,(110,86,59),True,[(114,33),(395,53),(372,158),(83,141)],1)
        for _ in range(2157):
            x,y=rng.randrange(115,375),rng.randrange(49,141)
            c=rng.choice(((181,142,88),(207,170,113),(201,163,105)))
            s.set_at((x,y),c)
        for x,y in ((133,75),(169,90),(242,68),(325,77),(348,98),(297,120),(193,124),(267,102)):
            pygame.draw.circle(s,(122,91,64),(x,y),4,1)
        for x,y in ((53,57),(423,126)):
            pygame.draw.circle(s,(155,105,63),(x,y),10)
            pygame.draw.circle(s,(57,42,37),(x,y),7)
    else:
        for i in range(6):
            art.masonry(s,(40+i*66,154,66,44),art.tint(rock,.7),rng,16,10)
        for x in (23,404):
            art.candles(s,x,154,5,rng)
        for i in range(11):
            x=rng.randrange(480)
            y=rng.randrange(21,83)
            pygame.draw.lines(s,art.tint(mid,rng.uniform(.8,1.15)),False,[(x,0),(x+18,y),(x+31,y-7)],2)
    return pygame.transform.scale(s,(W,FILM_H))

def camera(s, zoom, focus):
    # Crop from a source frame before enlarging to film aspect; no motion blur
    # or softened sprites, even in the close shots.
    w=round(W/zoom);h=round(FILM_H/zoom)
    x=max(0,min(s.get_width()-w,round(focus[0]-w/2)))
    y=max(0,min(s.get_height()-h,round(focus[1]-h/2)))
    return pygame.transform.scale(s.subsurface((x,y,w,h)),(W,FILM_H))

def branch_map(s, t, accent):
    pixel = pygame.Surface((480,198))
    pixel.fill((11,18,32))
    rng = random.Random(52)
    for j in range(9):
        pts=[(x,round(10+j*18+13*math.sin(j+x/69)+5*math.sin(x/16)))
            for x in range(0,481,6)]
        pygame.draw.lines(pixel,(23+j,36+j,52+j),False,pts,1)
    for _ in range(480):
        pixel.set_at((rng.randrange(480),rng.randrange(198)),(32,44,58))
    origin=(240,100)
    for i in range(8):
        a=(i-.45)*math.tau/8
        dest=(round(240+149*math.cos(a)),round(100+69*math.sin(a)))
        bend=(round(240+69*math.cos(a+.18)),round(100+38*math.sin(a-.21)))
        pygame.draw.lines(pixel,(42,63,79),False,[origin,bend,dest],2)
        q=max(0,min(1,(t-.26*i)/1.5))
        if q>0:
            end=tuple(round(dest[k] if q==1 else (bend[k]+(dest[k]-bend[k])*(2*q-1) if q>=.5 else origin[k]+(bend[k]-origin[k])*2*q)) for k in range(2))
            pygame.draw.lines(pixel,accent,False,[origin,bend,end] if q>=.5 else [origin,end],1)
        if q==1:
            pygame.draw.circle(pixel,accent,dest,3)
            pygame.draw.circle(pixel,(223,220,180),dest,1)
    pygame.draw.circle(pixel,(49,73,91),origin,14,1)
    pygame.draw.circle(pixel,accent,origin,6,2)
    pygame.draw.line(pixel,accent,(233,113),(246,86),2)
    s.blit(pygame.transform.scale(pixel,(W,FILM_H)),(0,0))

def actors(s, n, t, half):
    accent=CHAPTERS[n][-1]
    floor=round(H*192/270)
    if n==0:
        if not half:
            s.blit(window(n),(0,0))
            art.relic(s,620,207,t,(112,203,255))
            for x,face in ((240,1),(319,1),(755,-1)):
                art.hero(s,'idle',t+x/92,x,floor,72+(x%29),face)
            return camera(s,1.04+t*.021,(540,212))
        s.blit(closer(n),(0,0))
        art.relic(s,480,178,t,(125,208,255))
        art.fragment(s,480,180,t,(190,229,255),2)
        for i in range(5):
            art.fragment(s,480+round(math.sin(t*.7+i*1.25)*100),175+round(math.cos(t*.7+i*1.25)*43),t,accent,.37)
        return camera(s,1.09+t*.023,(480,192))
    if n==1 and half:
        branch_map(s,t,accent)
        return camera(s,1.005+t*.012,(480,199))
    if n==2 and half:
        s.blit(closer(n),(0,0))
        art.hero(s,'idle',t,302,375,210)
        art.fragment(s,567+round(22*smooth(t/2)),224+round(5*math.sin(t*2.7)),t,accent,2.4)
        for i in range(11):
            p=smooth((t-.12*i)/2.4)
            if p>0:
                x=577+round(360*p)
                y=218-round(95*p)+round(12*math.sin(i+t))
                pygame.draw.circle(s,shade(accent,.72), (x,y),1+i%3)
        return camera(s,1.01+t*.026,(507,239))
    if n==3 and half:
        s.blit(closer(n),(0,0))
        path=[(130,152),(164,178),(231,171),(298,230),(381,216),(432,184),(519,210),(594,162),(650,154)]
        a=min(len(path)-1, int(t*2.5))
        if a>=1:
            pygame.draw.lines(s,(115,72,49),False,path[:a+1],6)
            pygame.draw.lines(s,accent,False,path[:a+1],2)
        x,y=path[a]
        art.fragment(s,x,y,t,accent,.56)
        return camera(s,1.04+t*.023,(446,182))
    if n==4 and half:
        s.blit(window(n),(0,0))
        at=art.fitted('sanctuary/hall_3.png',341)
        art.at(s,at,485,floor+31)
        art.hero(s,'idle',t,267,364,128)
        art.light(s,(255,168,89),150,543,257)
        art.dust(s,(t*.56)%2.5,accent,(554,298),.61)
        return camera(s,1.13+t*.032,(560,237))
    if n==5 and half:
        s.blit(window(n),(0,0))
        art.portal(s,t+3.3,630,floor,accent)
        hx=244+int((t/4.5)*339)
        art.hero(s,'run' if t<3.8 else 'idle',t,hx,floor,117)
        art.light(s,accent,110,630,237)
        return camera(s,1.065+t*.015,(535,222))
    # Wide shots retain the native authored sprites, choreography and places.
    if n==1:
        art.scene(s,n,t*1.20+.40,CHAPTERS[n][3]/2,'cristall',accent)
        return camera(s,1.08+.041*t,(540,211))
    if n==2:
        art.scene(s,n,t*1.28,CHAPTERS[n][3]/2,'coves',accent)
        return camera(s,1.03+.013*t,(405+20*t,238))
    if n==3:
        art.scene(s,n,t,CHAPTERS[n][3]/2,'mines',accent)
        return camera(s,1.13+.021*t,(502,232))
    if n==4:
        art.scene(s,n,t,CHAPTERS[n][3]/2,'panta',accent)
        return camera(s,1.07+.017*t,(482,219))
    art.scene(s,n,t,CHAPTERS[n][3]/2,'tron',accent)
    return camera(s,1.035+.026*t,(550,222))

def render(s, n, t):
    _,_,_,duration,_,accent=CHAPTERS[n]
    half=int(t>=duration/2)
    phase=t-half*duration/2
    shot=actors(s,n,phase,half)
    s.blit(shot,(0,0))
    art.mote_field(s,t,accent,13)
    s.blit(grade(n),(0,0))
    if not n:
        # Simple opening guild insignia; no titles baked into the film.
        a=math.exp(-t*1.1)
        if a>.015:art.veil(s,(9,13,22),164*a)
    elif n==5:
        end=max(0,t-duration+1.9)
        if end:art.veil(s,(9,13,22),248*smooth(end/1.9))
