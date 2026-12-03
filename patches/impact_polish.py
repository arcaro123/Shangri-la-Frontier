"""Stylized, bounded pixel combat feedback; no changes to damage or attack reach."""
import math,random
import pygame
from . import sprites as SPR

METAL={"Knight","Skeleton","Charger","CapitaBoss","Minotaur"}
STONE={"Golem","KingBoss"}
MAGIC={"Ghost","Mage","Imp","Slime"}
def material(e):
    name=type(e).__name__
    if name in STONE:return "stone"
    if name in METAL or getattr(e,"armor",False):return "metal"
    if name in MAGIC:return "magic"
    return "creature"

def palette(e):
    return {"stone":((173,194,206),(108,138,164)),
            "metal":((255,235,154),(235,150,62)),
            "magic":((177,228,250),(130,107,225)),
            "creature":((244,172,137),(186,77,91))}[material(e)]

def emit(g,x,y,col,n,speed,direction=0,kind="spark",life=.26):
    """Use the existing particle list and lifetime update, with a small cap."""
    full=getattr(g,"opts",{}).get("particles",True) and not getattr(g,"_web_low_detail",False)
    n=n if full else max(1,n//3)
    n=min(n,max(0,200-len(g.fx)))
    for _ in range(n):
        a=random.uniform(-1.1,1.1)+(0 if direction>0 else math.pi) if direction else random.uniform(0,math.tau)
        v=random.uniform(speed*.38,speed)
        g.fx.append([x,y,math.cos(a)*v,math.sin(a)*v,life*random.uniform(.65,1),life,col,random.choice((2,3)),280 if kind in ("spark","dust") else 40,kind])

def impact(g,e,direction,dmg,tags=()):
    if not hasattr(g,"fx"):
        # Retain compatibility with lightweight engine test doubles.
        g.burst(e.cx,e.cy,(240,220,170),5,150,2,100,.2)
        return
    a,b=palette(e)
    mat=material(e)
    x=e.cx-direction*min(12,e.w*.25);y=e.cy
    heavy=dmg>=20 or getattr(e,"last_weapon",None) in ("maca","gran","destral","guadanya")
    emit(g,x,y,a,8 if heavy else 5,290 if heavy else 210,direction,"spark",.26)
    emit(g,x,y,b,7 if heavy else 4,155,direction,"dust" if mat=="stone" else "mote",.33)
    if heavy and hasattr(g,"add_shake") and getattr(g,"opts",{}).get("shake",True):
        g.add_shake(2.4)
    if hasattr(g,"impacts") and len(g.impacts)<24:
        g.impacts.append([x,y,.18,a,0.2,"heavy" if heavy else "contact"])

def defeat(g,e):
    if not hasattr(g,"fx"):return
    a,b=palette(e)
    emit(g,e.cx,e.y+e.h-5,b,8,105,0,"dust",.32)
    emit(g,e.cx,e.cy,a,5,120,0,"mote",.26)

def projectile_wall(g,p):
    if not hasattr(g,"fx"):return
    emit(g,p.x,p.y,(237,212,159) if p.kind in ("arrow","quarrel") else p.color,5,145,-1 if p.vx>0 else 1,"spark",.23)

def draw_particle(s,f,cam):
    x,y=f[0]-cam[0],f[1]-cam[1]
    k=max(0.,min(1.,f[4]/f[5]))
    c=tuple(int(v*(.36+.64*k)) for v in f[6])
    if f[9]=="spark":
        speed=max(1.,math.hypot(f[2],f[3]))
        length=2+7*k
        pygame.draw.line(s,c,(round(x),round(y)),(round(x-f[2]/speed*length),round(y-f[3]/speed*length)),1 if k<.4 else 2)
        if k>.5:pygame.draw.rect(s,(249,236,190),(round(x),round(y),1,1))
    else:
        n=max(1,round(f[7]*(.6+k*.6)))
        pygame.draw.rect(s,c,(round(x),round(y),n,n))

def trail(s,p,a,w,px,py,face):
    # A thin, tapered pixel crescent during the real strike window, not a
    # large full-screen glow. Keep the existing whip animation independent.
    start=w["startup"];active=max(.01,w["active"])
    q=(a["t"]-start)/active
    if q<-.08 or q>1.28:return
    q=max(0.,min(1.,q));fade=1. if a["t"]<=start+active else max(0.,1-(a["t"]-start-active)/(.28*active))
    c=w["color"];outer=tuple(int(v*(.55+.45*fade)) for v in c)
    inner=tuple(min(255,int(v*.35+155*fade)) for v in c)
    reach=w["reach"][0]*(1.25 if a.get("last") else 1.)
    x=p.cx-p._cam_off[0];y=p.cy-p._cam_off[1]
    base=90 if a.get("dir")=="down" else (0 if face>0 else 180)
    direction=1 if face>0 or a.get("dir")=="down" else -1
    if w["style"]=="thrust":
        a0=math.radians(base);length=reach*(.45+.50*q)
        end=(x+math.cos(a0)*length,y+math.sin(a0)*length)
        pygame.draw.line(s,outer,(round(x),round(y)),(round(end[0]),round(end[1])),3)
        pygame.draw.line(s,inner,(round(x+math.cos(a0)*length*.3),round(y+math.sin(a0)*length*.3)),(round(end[0]),round(end[1])),1)
    elif w["style"]=="shield":
        xx=x+math.cos(math.radians(base))*reach*.7
        yy=y+math.sin(math.radians(base))*reach*.7
        pygame.draw.circle(s,outer,(round(xx),round(yy)),max(2,round(10+q*15)),2)
    else:
        lead=-67+134*q;tail=max(-67,lead-60)
        if lead-tail<2:return
        points=[];inside=[]
        for i in range(10):
            t=i/9;angle=math.radians(base+direction*(tail+(lead-tail)*t))
            radius=reach*(.82+.13*t)
            width=(2+5*t)*math.sin(math.pi*t)
            points.append((round(x+math.cos(angle)*radius),round(y+math.sin(angle)*radius)))
            inside.append((round(x+math.cos(angle)*(radius-width)),round(y+math.sin(angle)*(radius-width))))
        pygame.draw.polygon(s,outer,points+inside[::-1])
        pygame.draw.lines(s,inner,False,points,1)

class ArcherDefeat:
    """Always use the archer's authored death sheet, including a held final pose."""
    def __init__(self,e):
        from .pixel_enemies import INDEX
        self.name="archer";self.cx=e.cx;self.bottom=e.y+e.h+1;self.face=e.face;self.h=e.h
        self.t=0.
        frames=SPR.strip("pixel/archer_death.png",128)
        self.indices=tuple(i for i,fr in enumerate(frames) if fr.get_bounding_rect().width>0)
        if not self.indices: self.indices=tuple(range(INDEX["archer"]["death"]))
        self.duration=len(self.indices)/14.
    @property
    def dead(self):return self.t>self.duration+1.25
    def update(self,dt,g):self.t+=dt
    def draw(self,s,cam):
        from .pixel_enemies import draw_frame
        idx=self.indices[min(len(self.indices)-1,int(self.t*14))]
        alpha=255 if self.t<=self.duration+.65 else max(0,int(255*(1-(self.t-self.duration-.65)/.6)))
        draw_frame(s,cam,"archer","death",idx,self.face,self.cx,self.bottom,self.h,alpha)

# Directional spell artwork, drawn with small pixel polygons. Physical arrows,
# bombs and ground waves keep their dedicated sprites and original behaviour.
def spell_shape(p):
    if p.kind in ("arrow","quarrel","bomb","wave"):return None
    if p.kind in ("fire","ice","veri","bolt"):return p.kind
    r,g,b=p.color[:3]
    if g>r*1.35 and g>b*1.15:return "veri"
    if r>g*1.35 and g>b*1.25:return "fire"
    if b>r*1.3 and g>r*1.15:return "ice"
    if b>g*1.2 and r>g*1.15:return "rune"
    return "arcane"

def draw_spell(p,s,cam):
    kind=spell_shape(p)
    if kind is None:return False
    x,y=p.x-cam[0],p.y-cam[1]
    if not (-64<x<s.get_width()+64 and -64<y<s.get_height()+64):return True
    speed=math.hypot(p.vx,p.vy)
    dx,dy=(p.vx/speed,p.vy/speed) if speed>.01 else (1.,0.)
    scale=max(.55,min(1.5,p.w/22))
    tick=int(p.life*22)%4
    pulse=(0,2,1,-1)[tick]
    def pt(a,b):
        return round(x+(a*dx-b*dy)*scale),round(y+(a*dy+b*dx)*scale)
    def poly(col,pts):pygame.draw.polygon(s,col,[pt(a,b) for a,b in pts])
    def line(col,pts,width=1):pygame.draw.lines(s,col,False,[pt(a,b) for a,b in pts],width)
    def bright(c):return tuple(min(255,int(v*.45+145)) for v in c)
    c=tuple(p.color[:3]);dark=tuple(int(v*.42) for v in c);light=bright(c)
    SPR.glow(s,x,y,c,min(44,p.w*1.8),.48)
    if kind=="fire":
        # Flickering pointed flame with a split tail, bright layered centre.
        poly((132,40,28),[(14,0),(7,-7),(-3,-8),(-22-pulse,-5),(-13,0),(-24+pulse,6),(-3,8),(8,5)])
        poly((239,105,38),[(13,0),(5,-5),(-6,-5),(-17-pulse,-3),(-9,0),(-17,4),(-4,5),(6,4)])
        poly((255,204,94),[(10,0),(2,-3),(-10,0),(2,3)])
        line((255,242,179),[(-2,0),(8,0)],2)
        for a,b in ((-21,-9),(-26,5)):poly((225,120,59),[(a-pulse,b),(a+2,b),(a+1,b+2)])
    elif kind=="ice":
        # Asymmetric crystal spear, with distinct facets and tiny shards.
        poly((41,93,142),[(-13,-3),(-5,-8),(5,-5),(17,0),(4,6),(-7,8),(-12,3)])
        poly((106,205,245),[(-10,-2),(-4,-6),(5,-4),(16,0),(1,1),(-7,3)])
        poly((64,151,213),[(-7,3),(1,1),(16,0),(4,5),(-6,7)])
        line((227,250,255),[(-4,-6),(5,-4),(16,0)])
        for a,b in ((-17,-5),(-20,5)):poly((148,220,246),[(a-pulse,b),(a+4,b-2),(a+2,b+2)])
    elif kind=="veri":
        # Curling three-lobed toxic wisp rather than a sphere.
        poly((36,76,45),[(14,0),(5,-6),(-6,-3),(-18,-8+pulse),(-13,0),(-22,5),(-8,7),(4,4)])
        poly((104,212,87),[(13,0),(4,-4),(-5,-2),(-15,-6+pulse),(-9,1),(-15,4),(-4,4),(5,3)])
        line((202,248,142),[(-8,1),(0,-2),(10,0)],2)
        for a,b in ((-17,-9),(-23,3),(-12,9)):poly((125,185,69),[(a,b+pulse),(a+3,b+1),(a+1,b+3)])
    elif kind=="bolt":
        # Angular electric streak with a branching fork.
        points=[(-21,3+pulse),(-11,-5),(-5,3),(1,-4),(7,2),(15,0)]
        line(dark,points,5);line(c,points,3);line(light,points,1)
        line(c,[(-5,3),(-12,10-pulse),(-17,7)],2)
        line(c,[(1,-4),(-3,-10),(3,-12)],1)
    elif kind=="rune":
        # Floating arcane rhombus, with revolving detached runic fragments.
        poly(dark,[(13,0),(0,-9),(-13,0),(0,9)])
        poly(c,[(11,0),(0,-7),(-11,0),(0,7)])
        poly(dark,[(6,0),(0,-4),(-6,0),(0,4)])
        line(light,[(-4,0),(0,-3),(4,0),(0,3),(-4,0)])
        for a,b in ((-15,-7-pulse),(-12,8+pulse)):line(c,[(a,b),(a-3,b+3),(a-6,b+1)],2)
    else:
        # Generic spell bolts use a pointed twin-feather silhouette.
        poly(dark,[(15,0),(4,-7),(-9,-7),(-21,-3),(-9,0),(-21,4),(-7,7),(5,5)])
        poly(c,[(14,0),(3,-4),(-10,-4),(-4,0),(-10,4),(3,4)])
        line(light,[(-5,0),(12,0)],2)
        line(c,[(-13,-7),(-20-pulse,-5)],1)
    return True
