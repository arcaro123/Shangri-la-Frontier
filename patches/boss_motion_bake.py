"""Bake animated boss sprites from approved artwork; Pillow only, no runtime mesh cost."""
from pathlib import Path
from PIL import Image, ImageEnhance
import math,sys

ROLES=("idle","idle_alt","walk","windup","attack","attack_alt","flight","land","recover","hurt","phase","death")
N=24
SIZE={"dragon":(240,192),"king":(224,224)}
# Raster at half world resolution: clean, readable pixel clusters matching game enemies.
CELL={"dragon":(144,120),"king":(144,144)}
def smooth(a,b,x):
    t=max(0.,min(1.,(x-a)/(b-a)))
    return t*t*(3-2*t)
def gauss(x,y,cx,cy,rx,ry):
    return math.exp(-((x-cx)/rx)**2-((y-cy)/ry)**2)
def signals(role,i):
    u=i/(N-1);a=i*math.tau/N;w=math.sin(a);v=math.sin(a+1.2)
    s=dict(breath=w*.9,head=w,wing=v,tail=math.sin(a-1.6),legs=0.,body=0.,reach=0.,jaw=0.,cloth=v,staff=w,crown=v,crouch=0.)
    if role=="walk":s.update(legs=w*1.6,body=math.sin(2*a)*1.5,head=w*1.1,tail=v*1.6,wing=v*1.2,cloth=w*1.7)
    elif role=="idle_alt":
        s.update(breath=math.sin(a)*1.2,head=math.sin(a+.7)*2.1,wing=math.sin(a-1.3)*1.5,tail=math.sin(a-2.1)*1.8,cloth=math.sin(a-1.1)*2.1,staff=math.sin(a-.8)*1.3,crown=math.sin(a-1.7)*1.0,body=math.sin(a)*.5)
    elif role=="windup":
        q=math.sin(u*math.pi/2)
        s.update(body=-q*.8,head=-q*2,reach=-q*1.6,jaw=q*.7,wing=q*2.7+v*.45,tail=-q*1.8,staff=q*2.6,crown=q*1.3,cloth=q*1.8+v*.4,crouch=q*2.)
    elif role in ("attack","attack_alt"):
        q=math.sin(math.pi*u)**.7
        s.update(body=q*2.,head=q*2.8,reach=q*3.1,jaw=q*2.,wing=-q*1.8+v*.7,tail=-q*2.7,staff=-q*3.5,crown=v*1.9,cloth=q*3.+v*.8,crouch=q*.4)
        if role=="attack_alt":
            s.update(head=q*1.6,reach=q*1.7,wing=q*2.7+v*.45,tail=-q*3.0,staff=q*3.2,cloth=q*3.1+v*.8,jaw=q*2.4,body=q*1.1)
    elif role=="recover":
        q=(1-u)**2*math.sin(math.pi*(u+.22))
        s.update(body=q*1.3,head=-q*1.5,tail=math.sin(a-1.6)*(1-u)*2.4,wing=-q*1.8,cloth=math.sin(a-1)*(1-u)*2.5,staff=q*1.7,crown=v*(1-u),crouch=q*1.8)
    elif role=="flight":s.update(wing=w*4.5,tail=v*2.2,head=w*1.4,legs=w*1.3,body=v*1.7,cloth=w*3.2,staff=v*1.5,crown=w*1.8)
    elif role=="land":
        q=math.sin(math.pi*u)
        s.update(crouch=q*4.,body=-q*1.4,head=-q*1.5,wing=-q*2.5,tail=q*2.8,legs=q*1.1,cloth=q*3.5,staff=q*1.9)
    elif role=="hurt":
        q=math.sin(math.pi*u)
        s.update(body=-q*2.6,head=-q*2.7,wing=q*1.8,tail=q*2.6,cloth=-q*3.,staff=-q*2.3,crouch=q*1.5)
    elif role=="phase":
        q=math.sin(math.pi*u)
        s.update(wing=v*2.2+q*2.8,tail=w*2.6,head=q*2.2,body=q*1.4,cloth=v*2.7+q*2.,staff=w*2.1,crown=v*2.5,jaw=q)
    elif role=="death":s.update(body=-u*1.8,head=-u*2.8,wing=-u*4.,tail=u*2.5,legs=u*.8,cloth=-u*3.,staff=-u*3.,crown=-u*2.,crouch=u*4.5)
    if role in ("windup","attack","attack_alt","land","hurt","phase","recover"):
        envelope=smooth(0,.14,u)*(1-smooth(.82,1,u)) if role not in ("windup","recover") else (smooth(0,.16,u) if role=="windup" else 1-smooth(.75,1,u))
        for k in ("breath","head","wing","tail","legs","body","reach","jaw","cloth","staff","crown","crouch"):s[k]*=envelope
    return s
def deform(src,kind,role,i,phase):
    w,h=CELL[kind];im=Image.new("RGBA",(w,h));sw,sh=src.size
    # Anchor feet and preserve proportions per phase. More imposing later silhouettes.
    if kind=="dragon":
        ratio=min((126+2*(phase-1))/sw,(91+4*(phase-1))/sh)
        anchor_x=.54
    else:
        ratio=min((118+3*(phase-1))/sw,(115+3*(phase-1))/sh)
        anchor_x=.58
    a=src.resize((max(1,round(sw*ratio)),max(1,round(sh*ratio))),Image.Resampling.NEAREST)
    aw,ah=a.size;left=round(w/2-aw*anchor_x);top=h-11-ah
    im.alpha_composite(a,(left,top))
    sig=signals(role,i);u=i/(N-1);t=i*math.tau/N
    def disp(px,py):
        x=(px-left)/aw;y=(py-top)/ah
        # Smooth weights at anatomical joints, not a rigid translation or scale.
        foot=smooth(.68,.95,y);torso=gauss(x,y,.54,.60,.28,.30)
        bob=sig["breath"]*torso
        if kind=="dragon":
            head=gauss(x,y,.86,.43,.19,.30)
            jaw=gauss(x,y,.94,.55,.13,.15)
            wing=gauss(x,y,.40,.16,.40,.31)*(1-smooth(.52,.75,y))
            # Wing root anchored near shoulder. Outer membrane flexes more.
            membrane=wing*max(0.,min(1.,(.58-y)/.55))
            tail=gauss(x,y,.13,.76,.25,.26)*(1-smooth(.40,.64,x))
            legs=smooth(.60,.91,y)*(gauss(x,y,.44,.86,.17,.24)+gauss(x,y,.76,.86,.18,.23))
            stride=math.sin(t+(0 if x>.60 else math.pi))
            dx=sig["body"]*3*torso+sig["reach"]*4.2*head+sig["head"]*1.5*head+sig["wing"]*2.5*membrane*(x-.53)+sig["tail"]*3.4*tail+sig["legs"]*3.5*legs*stride
            dy=bob*1.8+sig["crouch"]*3.3*(1-foot)*(torso+head*.55)+sig["head"]*1.9*head+sig["jaw"]*2.9*jaw+sig["wing"]*3.6*membrane+sig["tail"]*2.1*tail+sig["legs"]*2.7*legs*max(0,stride)
        else:
            head=gauss(x,y,.59,.31,.20,.21)
            crown=gauss(x,y,.60,.20,.16,.15)
            arm=gauss(x,y,.86,.50,.23,.20)
            staff=gauss(x,y,.22,.33,.15,.41)
            stafftip=staff*(1-smooth(.30,.70,y))
            # Lower cloth panels lag behind the torso and move independently.
            cape=gauss(x,y,.23,.73,.32,.32)*(1-smooth(.60,.82,x))
            skirt=gauss(x,y,.57,.79,.25,.22)
            hems=smooth(.52,.94,y)
            ribbon=math.sin(t+4.4*y+2.7*x)
            leg=gauss(x,y,.79,.85,.20,.21)*foot
            dx=sig["body"]*3*torso+sig["head"]*1.8*head+sig["crown"]*1.4*crown+sig["reach"]*4.2*arm+sig["staff"]*3.5*stafftip+sig["cloth"]*3.4*cape*hems+sig["cloth"]*2.4*skirt*ribbon+sig["legs"]*2.8*leg
            dy=bob*2.5+sig["crouch"]*3.2*(1-foot)*(torso+head*.6)+sig["head"]*1.8*head+sig["crown"]*1.6*crown+sig["reach"]*1.8*arm+sig["staff"]*3.4*stafftip+sig["cloth"]*3.8*cape*hems*ribbon+sig["cloth"]*2.7*skirt*ribbon
        if role=="death":
            dy+=u*6*(1-foot);dx-=u*2*(1-foot)
        return dx,dy
    # Cache shared mesh vertices instead of evaluating each corner four times.
    from functools import lru_cache
    disp=lru_cache(maxsize=None)(disp)
    mesh=[]
    for y0 in range(0,h,4):
        for x0 in range(0,w,4):
            x1,y1=min(w,x0+4),min(h,y0+4);quad=[]
            for px,py in ((x0,y0),(x0,y1),(x1,y1),(x1,y0)):
                dx,dy=disp(px,py);quad.extend((px-dx,py-dy))
            mesh.append(((x0,y0,x1,y1),tuple(quad)))
    frame=im.transform(im.size,Image.Transform.MESH,mesh,resample=Image.Resampling.NEAREST)
    if role=="death":
        frame.putalpha(frame.getchannel("A").point(lambda x:round(x*(1-.83*u))))
    return frame
def bake(game,srcdir):
    dest=Path(game)/"assets"/"boss_motion";dest.mkdir(parents=True,exist_ok=True)
    for kind in ("dragon","king"):
        cw,ch=CELL[kind]
        for phase in (1,2,3):
            src=Image.open(Path(srcdir)/f"{kind}{phase}.png").convert("RGBA")
            for role in ROLES:
                atlas=Image.new("RGBA",(cw*4,ch*((N+3)//4)))
                for i in range(N):
                    frame=deform(src,kind,role,i,phase)
                    atlas.alpha_composite(frame,((i%4)*cw,(i//4)*ch))
                atlas.save(dest/f"{kind}_{phase}_{role}.png",optimize=True)
    print(f"Baked {2*3*len(ROLES)*N} frames in {2*3*len(ROLES)} bounded sprite atlases.")
if __name__=="__main__":
    bake(sys.argv[1],Path(__file__).with_name("boss_sprites"))
