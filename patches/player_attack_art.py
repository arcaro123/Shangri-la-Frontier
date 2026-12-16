"""Authored attack clips; frame timing follows the actual attack, not wall time."""
import math
from functools import lru_cache
import pygame
from . import sprites as SPR

FIRE='bacul_foc' # Historical save identifier; now a staffless spell.
CLIPS={'llanca':(13,7,9),'petita':(13,1,3),'magia':(9,4,6),'escut':(9,2,7),'bola':(13,7,9)}

def role(wid):
    if wid==FIRE:return 'bola'
    if wid in ('llanca','estoc'):return 'llanca'
    if wid in ('daga','espasa','katana'):return 'petita'
    if wid=='escut':return 'escut'
    if wid in ('bacul_gel','tom_llamps','bacul_veri'):return 'magia'
    return None

def clip_name(wid):
    r=role(wid)
    if wid in ('espasa','katana'):return wid
    if r=='magia':return {'bacul_gel':'magia_gel','bacul_veri':'magia_veri'}.get(wid,'magia')
    return r

def frame_index(a):
    r=role(a['id']);w=a['w'];t=a['t']
    if not r:return None
    n,contact,recover=CLIPS[r]
    first,last=0,n-1
    if r=='petita':
        seq=int(a.get('combo',0))%3
        first,contact,recover,last=((0,1,3,3),(4,5,7,7),(8,9,11,12))[seq]
    start=max(.001,w['startup']);active=max(.001,w['active']);end=max(.001,w['recovery']*(1.4 if a.get('last') else 1.))
    if t<start:return min(contact-1,first+int(max(0,t/start)*(contact-first)))
    if t<start+active:return min(recover-1,contact+int((t-start)/active*(recover-contact)))
    return min(last,recover+int(max(0,(t-start-active)/end)*(last-recover+1)))

@lru_cache(maxsize=12)
def strip(name):
    path=SPR.ASSETS/'pixel'/f'player_atac_{name}.png'
    if not path.is_file():return None
    return SPR.strip(f'pixel/player_atac_{name}.png',128)

@lru_cache(maxsize=256)
def visible_pose(frame):
    # Source cells are immutable; check each only once, not every frame.
    return frame.get_bounding_rect(min_alpha=24).width>0

def draw(p,s,cam,bottom,blink):
    a=p.atk
    if not a or p.dead or p.roll_t>0 or p.stun>0 or getattr(p,'hurt_anim_t',0)>0 or getattr(p,'heal_t',0)>0:return None
    r=role(a['id'])
    if not r:return None
    frames=strip(clip_name(a['id']))
    if not frames:return None
    idx=max(0,min(len(frames)-1,frame_index(a)))
    # An empty custom pose must never suppress the native body renderer.
    if not visible_pose(frames[idx]):return None
    fr=SPR.scaled(frames[idx],p.SPRITE_H/85.)
    k=fr.get_width()/128.;ax=53*k
    if p.facing<0:fr=SPR.variant(fr,'flip');ax=fr.get_width()-ax
    lx=p.cx-cam[0]-ax;ly=bottom-cam[1]-110*k
    if not blink:s.blit(fr,(round(lx),round(ly)))
    grip=None
    if r=='escut':
        hx,hy=(76,66) if 1<=idx<=6 else (81,81)
        grip=(lx+(hx if p.facing>0 else 128-hx)*k,ly+hy*k,0)
    elif r=='llanca' and idx!=7:
        hx,hy=((75,75) if idx<2 else (57,57) if idx<7 else (89,62) if idx<11 else (81,75))
        grip=(lx+(hx if p.facing>0 else 128-hx)*k,ly+hy*k,None)
    return True,grip

def fire_icon():
    s=pygame.Surface((64,64),pygame.SRCALPHA)
    giant_fire(s,32,32,19,0.8,1,0,False)
    return s

def giant_fire(s,x,y,r,t,dx=1.,dy=0.,glow=True):
    if glow:SPR.glow(s,x,y,(255,45,24),min(110,r*2.7),.68)
    def pt(a,b):return round(x+r*(a*dx-b*dy)),round(y+r*(a*dy+b*dx))
    pts=[]
    for i in range(16):
        a=i*math.tau/16;rad=1.+(.11 if i%2 else -.05)+.075*math.sin(t*13+i*2.1)
        pts.append(pt(math.cos(a)*rad,math.sin(a)*rad))
    pygame.draw.polygon(s,(126,22,22),pts)
    pygame.draw.polygon(s,(235,54,30),[pt(math.cos(i*math.tau/12)*.88,math.sin(i*math.tau/12)*(.86+.06*math.sin(t*11+i))) for i in range(12)])
    for j in range(3):
        v=-.62+j*.61;length=1.35+.25*math.sin(t*15+j*2)
        pygame.draw.polygon(s,(194,35+18*j,24),[pt(-.45,v-.27),pt(-length,v+.12),pt(-.82,v+.31),pt(-.21,v+.18)])
    pygame.draw.polygon(s,(255,139,38),[pt(.70,0),pt(.22,-.65),pt(-.54,-.29),pt(-.70,.22),pt(-.14,.55),pt(.53,.36)])
    pygame.draw.polygon(s,(255,237,144),[pt(.48,-.10),pt(.12,-.36),pt(-.34,-.12),pt(-.08,.32),pt(.29,.26)])
    for j in range(5):
        a=t*3+j*math.tau/5; rr=1.10+.17*math.sin(t*8+j)
        xx,yy=pt(math.cos(a)*rr,math.sin(a)*rr)
        pygame.draw.rect(s,(255,101,43),(xx,yy,2,2))

def draw_fire(p,s,cam):
    n=math.hypot(p.vx,p.vy) or 1
    giant_fire(s,p.x-cam[0],p.y-cam[1],p.w*.46,p.life,p.vx/n,p.vy/n)

def fire_impact(g,p):
    g.add_shake(18)
    if hasattr(g,"impacts"):
        g.impacts.append([p.x,p.y,.48,(255,83,34),p.explode,"giant_fire"])

def draw_fire_impact(s,im,cam):
    q=max(0.,min(1.,1-im[2]/.48))
    radius=max(1,round(im[4]*(1-(1-q)**2)))
    x,y=round(im[0]-cam[0]),round(im[1]-cam[1])
    fade=1-q
    for k,color,width in ((1.,(255,132,52),4),(.85,(255,214,124),2),(.67,(192,55,33),2)):
        r=max(1,round(radius*k))
        c=tuple(round(v*(.30+.70*fade)) for v in color)
        pygame.draw.circle(s,c,(x,y),r,max(1,round(width*fade)))
    if q<.38:
        SPR.glow(s,x,y,(255,95,32),min(128,im[4]*.55),.65*(1-q/.38))
