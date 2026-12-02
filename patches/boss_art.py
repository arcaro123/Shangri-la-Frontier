"""Original pixel-art boss animation: cached frames, no per-frame asset creation."""
from functools import lru_cache
import math
import pygame
from . import sprites as SPR

ROLES=("idle","walk","windup","attack","flight","land","hurt","phase","death")
GOLD=(206,166,91)
INK=(22,21,34)
def shade(c,k):return tuple(max(0,min(255,round(v*k))) for v in c)
def poly(s,pts,c,edge=INK):
    pygame.draw.polygon(s,c,pts)
    pygame.draw.lines(s,edge,True,pts,1)
def line(s,pts,c,w=1):pygame.draw.lines(s,c,False,pts,w)
def gem(s,x,y,r,c):
    pts=[(x,y-r),(x+r,y),(x,y+r),(x-r,y)]
    poly(s,pts,shade(c,.65))
    pygame.draw.polygon(s,c,[(x,y-r),(x,y+r),(x-r,y)])
    pygame.draw.line(s,shade(c,1.35),(x,y-r),(x-r,y),1)

def dragon(s,role,i,phase):
    # Three palettes represent awakening, blazing and ancient crystal fire.
    body,wing,light=((86,106,88),(116,66,56),(255,169,74)) if phase==1 else ((105,70,62),(144,63,45),(255,125,55)) if phase==2 else ((65,82,110),(75,64,129),(131,218,250))
    u=i/7;wave=math.sin(i*math.tau/8)
    bob=round(wave*2) if role=="idle" else 0
    lift=round(13*math.sin(math.pi*u)) if role=="flight" else 0
    crouch=round(7*math.sin(math.pi*u)) if role in ("windup","land") else 0
    if role=="death":crouch=round(23*u)
    y=78+bob-lift+crouch
    headx=148+(round(15*math.sin(math.pi*u)) if role=="attack" else -round(7*math.sin(math.pi*u)) if role=="windup" else 0)
    heady=y-31-(round(9*math.sin(math.pi*u)) if role=="windup" else 0)
    # Tail segments, far wing, far legs, ribbed body, near wing and head.
    tail=[(75,y+13),(48,y+16),(25,y+9),(10,y-2+round(wave*6)),(27,y-5),(53,y+3),(78,y-2)]
    poly(s,tail,shade(body,.65))
    for k in range(3):gem(s,27+k*15,y+5,3,shade(light,.7))
    wingtop=y-50-round(17*wave) if role in ("flight","windup") else y-39-round(4*wave)
    poly(s,[(83,y-5),(61,wingtop+13),(33,wingtop),(45,wingtop+32),(62,wingtop+25),(67,wingtop+44),(87,y+5)],shade(wing,.65))
    for x,k in ((78,-1),(119,1)):
        foot=round(wave*8*k) if role=="walk" else 0
        if role=="flight":foot=round(9*math.sin(math.pi*u))
        poly(s,[(x-9,y+8),(x+8,y+7),(x+7+foot,115-lift),(x+22+foot,119-lift),(x-8+foot,119-lift)],shade(body,.52))
    poly(s,[(56,y-1),(72,y-19),(104,y-27),(129,y-17),(144,y+2),(129,y+22),(95,y+25),(70,y+17)],body)
    poly(s,[(65,y+9),(97,y+5),(134,y+8),(126,y+21),(93,y+24),(73,y+17)],shade(body,.58))
    for k in range(5):
        x=72+k*12
        poly(s,[(x,y-17),(x+4,y-30-(k%2)*4),(x+10,y-22),(x+12,y-14)],shade(body,1.45))
    # Layered scale highlights are fixed to the body.
    for row in range(3):
        for k in range(5):
            x=76+k*10+(row%2)*3;yy=y-9+row*8
            line(s,[(x-3,yy),(x,yy-3),(x+3,yy)],shade(body,1.32))
    poly(s,[(99,y-9),(83,wingtop-3),(57,wingtop-9),(47,wingtop+21),(65,wingtop+15),(75,wingtop+32),(91,wingtop+21),(109,y-1)],wing)
    for pt in [(57,wingtop-9),(47,wingtop+21),(75,wingtop+32),(91,wingtop+21)]:
        line(s,[(99,y-9),(83,wingtop-3),pt],shade(wing,1.55),2)
    poly(s,[(114,y-10),(126,y-33),(headx-8,heady-10),(headx+6,heady+8),(134,y+12),(119,y+14)],shade(body,1.1))
    # Horned skull and moving jaw, illuminated eye and brow.
    poly(s,[(headx-12,heady-8),(headx-17,heady-24),(headx-7,heady-13),(headx+2,heady-13),(headx+12,heady-23),(headx+11,heady-6)],(187,159,112))
    poly(s,[(headx-11,heady-9),(headx+10,heady-11),(headx+27,heady+2),(headx+26,heady+10),(headx+7,heady+13),(headx-12,heady+4)],shade(body,1.18))
    jaw=round(9*math.sin(math.pi*u)) if role=="attack" else 1
    poly(s,[(headx-6,heady+5),(headx+25,heady+9),(headx+21,heady+15+jaw),(headx+3,heady+15+jaw)],shade(body,.65))
    line(s,[(headx+9,heady+9),(headx+23,heady+11)],(221,199,151),1)
    gem(s,headx+6,heady-2,3,light)
    line(s,[(headx-1,heady-5),(headx+10,heady-7)],shade(body,1.5),2)
    for x,k in ((85,1),(125,-1)):
        foot=round(wave*7*k) if role=="walk" else 0
        poly(s,[(x-9,y+6),(x+8,y+7),(x+5+foot,113-lift),(x+18+foot,118-lift),(x-8+foot,118-lift)],body)
        line(s,[(x-5,y+13),(x+1+foot,111-lift)],shade(body,1.5),2)
        for d in (0,5,10):line(s,[(x+6+foot+d,116-lift),(x+11+foot+d,119-lift)],(213,190,144))
    if role in ("windup","phase","attack"):
        for j in range(5):
            a=j*1.25+i*.6;rr=8+2*i
            gem(s,headx+17+round(math.cos(a)*rr),heady+7+round(math.sin(a)*rr),2,light)
    if role=="hurt":line(s,[(headx-8,heady-13),(headx+16,heady-16)],(255,225,171),2)

def king(s,role,i,phase):
    # Original crowned guardian: articulated floating robes, plated shoulders,
    # fractured mask, gemstone core and an expanding ring of relic shards.
    metal=((105,116,137),(115,88,133),(81,105,143))[phase-1]
    cloth=((76,54,94),(106,49,78),(42,71,104))[phase-1]
    light=((176,230,221),(249,132,165),(113,216,255))[phase-1]
    u=i/7;w=math.sin(i*math.tau/8);cy=83+round(2*w)
    if role=="death":cy+=round(u*28)
    cx=96
    spread=8+phase*6+(round(10*math.sin(math.pi*u)) if role in ("windup","phase","attack") else 0)
    if phase>=2:
        for j in range(5+phase):
            a=j*math.tau/(5+phase)+i*.12
            x=cx+round(math.cos(a)*(42+phase*7));y=cy-10+round(math.sin(a)*(51+phase*6))
            gem(s,x,y,4+phase,light)
    # Ragged layered cloak, not a solid rectangle.
    poly(s,[(cx-24,cy-24),(cx+24,cy-24),(cx+37+spread//2,cy+44),(cx+17,cy+38),(cx+7,cy+54),(cx-7,cy+42),(cx-25,cy+55),(cx-35-spread//2,cy+40)],shade(cloth,.58))
    poly(s,[(cx-19,cy-21),(cx+19,cy-21),(cx+24,cy+41),(cx+7,cy+32),(cx-8,cy+43),(cx-26,cy+36)],cloth)
    for j in (-1,1):
        line(s,[(cx+j*18,cy-15),(cx+j*23,cy+12),(cx+j*31,cy+39)],shade(cloth,1.4),2)
    # Floating pauldrons and articulated hands.
    for d in (-1,1):
        x=cx+d*(26+spread//2);yy=cy-13+(round(8*math.sin(math.pi*u))*d if role=="attack" else 0)
        poly(s,[(cx+d*16,cy-27),(x,yy-16),(x+d*16,yy-4),(x+d*8,yy+11),(cx+d*17,cy+4)],metal)
        line(s,[(cx+d*18,cy-25),(x,yy-13),(x+d*13,yy-4)],GOLD,2)
        hx=x+d*(9+spread//2);hy=yy+25
        poly(s,[(x,yy+5),(x+d*11,yy+7),(hx+d*6,hy),(hx,hy+7),(hx-d*7,hy)],shade(metal,.72))
        gem(s,hx,hy,6,light)
    poly(s,[(cx-18,cy-24),(cx+18,cy-24),(cx+21,cy-4),(cx+13,cy+20),(cx,cy+28),(cx-13,cy+20),(cx-21,cy-4)],metal)
    poly(s,[(cx-13,cy-18),(cx+13,cy-18),(cx+15,cy+4),(cx,cy+20),(cx-15,cy+4)],shade(metal,.61),GOLD)
    gem(s,cx,cy,11+phase,light)
    for j in (-1,1):line(s,[(cx+j*13,cy-16),(cx+j*8,cy-7),(cx+j*6,cy+7)],GOLD,2)
    # Mask and segmented broken crown.
    hy=cy-43
    poly(s,[(cx-15,hy-8),(cx-9,hy-17),(cx+9,hy-17),(cx+15,hy-8),(cx+11,hy+10),(cx,hy+17),(cx-11,hy+10)],shade(metal,1.35))
    poly(s,[(cx-11,hy-4),(cx,hy-9),(cx+11,hy-4),(cx+7,hy+6),(cx,hy+10),(cx-7,hy+6)],INK)
    for d in (-1,1):line(s,[(cx+d*3,hy),(cx+d*8,hy-2)],light,2)
    poly(s,[(cx-17,hy-10),(cx-23,hy-27),(cx-10,hy-21),(cx,hy-33),(cx+10,hy-21),(cx+23,hy-27),(cx+17,hy-10)],GOLD)
    gem(s,cx,hy-20,6,light)
    line(s,[(cx-14,hy-12),(cx+14,hy-12)],(245,219,152),2)
    if phase==3:
        for d in (-1,1):
            poly(s,[(cx+d*22,cy-28),(cx+d*46,cy-53),(cx+d*34,cy-19),(cx+d*54,cy+1),(cx+d*24,cy+13)],shade(light,.45),light)
    if role in ("windup","phase","attack"):
        for j in range(7):
            a=j*math.tau/7+i*.25
            gem(s,cx+round(math.cos(a)*(25+i*2)),cy+round(math.sin(a)*(25+i)),2,light)

@lru_cache(maxsize=160)
def frame(kind,role,i,phase,face):
    s=pygame.Surface((208,164 if kind=='king' else 136),pygame.SRCALPHA)
    if kind=="dragon":dragon(s,role,i,phase)
    else:king(s,role,i,phase)
    if role=="death":s.set_alpha(max(0,255-round(230*i/7)))
    if face<0 and kind=="dragon":s=pygame.transform.flip(s,True,False)
    return s
def state(b):
    if getattr(b,"_phase_change",0)>0:return "phase",min(7,int((1-b._phase_change/.95)*8))
    if not b.awake:return "idle",int(b.t*5)%8
    if b.tele>0:return "windup",min(7,max(0,int((1-b.tele/max(.01,getattr(b,"_tell_duration",b.tele)))*8)))
    if b.swing>0:return "attack",min(7,max(0,int((1-b.swing/.42)*8)))
    if getattr(b,"_boss_move","")=="land":return "land",int(b.t*12)%8
    if b.flying or not b.on_ground:return "flight",int(b.t*10)%8
    if b.flash>0:return "hurt",min(7,int(b.t*16)%8)
    if abs(b.vx)>15:return "walk",int(b.t*10)%8
    return "idle",int(b.t*7)%8
def draw(b,s,cam,kind):
    role,i=state(b);phase=b.phase()
    im=frame(kind,role,i,phase,b.face if kind=="dragon" else 1)
    x=b.cx-cam[0];bottom=b.y+b.h-cam[1]+1
    if kind=="dragon":
        s.blit(im,(round(x-104),round(bottom-120)))
    else:
        s.blit(im,(round(x-96),round(b.cy-cam[1]-83)))
    if b.tele>0:
        col=(255,175,100) if kind=="dragon" else (160,225,255)
        pygame.draw.line(s,col,(round(x-20),round(b.y-cam[1]-7)),(round(x+20),round(b.y-cam[1]-7)),2)
class Defeat:
    def __init__(self,b):
        self.kind="dragon" if type(b).__name__=="DragonBoss" else "king"
        self.cx,self.cy,self.bottom,self.face=b.cx,b.cy,b.y+b.h,b.face
        self.t=0.
    @property
    def dead(self):return self.t>1.8
    def update(self,dt,g):self.t+=dt
    def draw(self,s,cam):
        i=min(7,int(self.t*5))
        im=frame(self.kind,"death",i,3,self.face if self.kind=="dragon" else 1)
        x=self.cx-cam[0]
        y=self.bottom-cam[1]-120 if self.kind=="dragon" else self.cy-cam[1]-83
        s.blit(im,(round(x-(104 if self.kind=="dragon" else 96)),round(y)))
@lru_cache(maxsize=3)
def monument(phase):
    s=pygame.Surface((320,260),pygame.SRCALPHA)
    stone=(46,48,64);trim=(111,91,67);col=((70,127,127),(142,76,108),(61,119,163))[phase-1]
    for x in (28,274):
        pygame.draw.rect(s,stone,(x,30,18,230))
        for y in range(30,260,14):pygame.draw.line(s,trim,(x,y),(x+17,y))
        pygame.draw.rect(s,trim,(x-4,25,26,8))
    pygame.draw.arc(s,trim,(43,12,234,232),0,math.pi,8)
    pygame.draw.arc(s,stone,(53,22,214,220),0,math.pi,5)
    pygame.draw.circle(s,shade(col,.65),(160,95),43,2)
    for j in range(12):
        a=j*math.tau/12
        gem(s,160+round(math.cos(a)*43),95+round(math.sin(a)*43),4,col)
    gem(s,160,95,21,col)
    for x in (65,233):
        poly(s,[(x,65),(x+22,65),(x+22,176),(x+11,189),(x,176)],shade(col,.6),trim)
        gem(s,x+11,110,7,col)
    return s
def arena(g,cam):
    if getattr(g,"level_no",-1)!=5 or g.in_hub or g.in_sanct:return
    for b in g.enemies:
        if type(b).__name__!="KingBoss" or b.dead:continue
        x=(b.arena[0]+b.arena[1])/2-cam[0]
        y=b.floor_px-cam[1]
        if -180<x<g.screen.get_width()+180:
            g.screen.blit(monument(b.phase()),(round(x-160),round(y-260)))

def final_hud(g,b):
    s=g.screen
    w=400;x=(s.get_width()-w)//2;y=80
    col=((125,220,199),(235,133,182),(112,207,250))[b.phase()-1]
    g.draw_text(b.title,g.f_mid,(244,228,192),s.get_width()//2,40,center=True)
    pygame.draw.rect(s,(17,20,32),(x-7,y-5,w+14,24))
    pygame.draw.rect(s,GOLD,(x-7,y-5,w+14,24),1)
    pygame.draw.rect(s,(62,36,52),(x,y,w,14))
    pygame.draw.rect(s,shade(col,.66),(x,y,int(w*max(0.,min(1.,b.hp/b.max_hp))),14))
    pygame.draw.rect(s,col,(x,y,int(w*max(0.,min(1.,b.hp/b.max_hp))),3))
    for j in (1,2):pygame.draw.line(s,GOLD,(x+j*w//3,y),(x+j*w//3,y+14),2)
    gem(s,x-9,y+7,7,col);gem(s,x+w+9,y+7,7,col)
    g.draw_text(("I · DESPERTAR","II · RESSONÀNCIA","III · ÚLTIMA LLUM")[b.phase()-1],g.f_small,col,s.get_width()//2,104,center=True)
