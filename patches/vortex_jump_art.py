"""VORTEX: manually specified descending leg poses on the supplied goblin atlas.
Keep original head, arms, torso, belt and palette. Draw new articulated
legs/boots at pixel resolution, rather than stretching complete sprites.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import math,sys

INK=(24,18,23,255)
POSES={
    8: (((69,62),(80,76),(65,88),6),((57,63),(43,77),(33,91),5)),
    9: (((69,62),(80,79),(72,92),7),((57,63),(45,80),(38,96),7)),
    10:(((69,63),(81,82),(75,96),8),((57,63),(49,83),(43,100),8)),
    11:(((69,63),(79,83),(78,99),9),((57,64),(52,84),(48,103),9)),
    12:(((69,63),(78,83),(81,102),10),((57,64),(54,84),(53,105),10)),
}

def band(a,b,w0,w1):
    dx,dy=b[0]-a[0],b[1]-a[1];m=math.hypot(dx,dy) or 1
    nx,ny=-dy/m,dx/m
    return [(round(x+nx*w),round(y+ny*w)) for (x,y),w in ((a,w0),(b,w1),(b,-w1),(a,-w0))]

def patch(d,pts,fill,outline=INK):d.polygon(pts,fill=fill,outline=outline)

def leg(d,joints,near):
    h,k,a,reach=joints
    green=(99,104,50,255) if near else (62,65,35,255)
    shade=(57,65,33,255) if near else (38,43,26,255)
    shine=(150,151,78,255) if near else (100,103,54,255)
    leather=(105,53,44,255) if near else (67,35,34,255)
    dark=(62,31,32,255) if near else (43,24,28,255)
    edge=(151,82,58,255) if near else (98,48,41,255)
    patch(d,band(h,k,7,5),green)
    hx,hy=h;kx,ky=k;ax,ay=a
    patch(d,[(hx-4,hy+2),(hx,hy+2),(kx-1,ky-4),(kx-4,ky-1)],shine,shade)
    d.line([(hx+4,hy+3),(kx+3,ky-2)],fill=shade,width=2)
    patch(d,band(k,a,5,4),leather)
    d.line([(kx-3,ky+3),(ax-3,ay-2)],fill=edge,width=2)
    for t in (.24,.48,.72):
        x=round(kx+(ax-kx)*t);y=round(ky+(ay-ky)*t)
        d.line([(x-4,y),(x+3,y+1)],fill=dark,width=2)
        d.point((x-2,y-1),fill=edge)
    patch(d,[(ax-4,ay-4),(ax+3,ay-3),(ax+reach-2,ay+1),(ax+reach,ay+4),(ax-5,ay+4)],dark)
    patch(d,[(ax-3,ay-3),(ax+2,ay-2),(ax+reach-2,ay+1),(ax+reach-1,ay+2),(ax-3,ay+2)],leather)
    d.line([(ax+1,ay),(ax+reach-3,ay+1)],fill=edge,width=1)
    d.line([(ax-4,ay+3),(ax+reach-1,ay+3)],fill=(44,36,37,255),width=1)

def bake(path):
    path=Path(path);atlas=Image.open(path).convert('RGBA');assert atlas.size==(1664,128)
    original=atlas.copy()
    for i,(far,near) in POSES.items():
        src=original.crop((i*128,0,(i+1)*128,128))
        pose=Image.new('RGBA',(128,128));d=ImageDraw.Draw(pose)
        leg(d,far,False);leg(d,near,True)
        torso=src.crop((0,0,128,64));pose.alpha_composite(torso,(0,0))
        mask=Image.new('L',(128,128));md=ImageDraw.Draw(mask)
        md.polygon([(57,59),(69,60),(70,68),(65,74),(57,76),(50,75),(54,70)],fill=255)
        cloak=Image.new('RGBA',(128,128));cloak.paste(src,(0,0),mask);pose.alpha_composite(cloak)
        atlas.paste(pose,(i*128,0))
    atlas.save(path)
def bake_idle(path):
    # Two explicitly pixel-painted eyelid poses, using the existing skin
    # palette and preserving the head silhouette, feet and all equipment.
    path=Path(path);atlas=Image.open(path).convert('RGBA')
    assert atlas.size==(1152,128),atlas.size
    base=atlas.crop((128*5,0,128*6,128))
    for i,closed in ((3,False),(4,True)):
        frame=base.copy()
        d=ImageDraw.Draw(frame)
        y=42
        dark=(43,48,29,255);mid=(113,120,64,255)
        light=(154,161,83,255);ink=(10,9,9,255)
        if closed:
            d.polygon([(65,y),(67,y),(69,y+1),(70,y+2),(69,y+3),(66,y+3),(65,y+2)],fill=mid)
            d.line([(65,y),(67,y),(69,y+1)],fill=light)
            d.line([(65,y+2),(67,y+3),(69,y+3),(70,y+2)],fill=dark)
            d.point((70,y+2),fill=ink)
        else:
            d.line([(66,y),(67,y),(68,y+1)],fill=mid)
            d.line([(66,y+1),(67,y+1)],fill=light)
            d.point((68,y+2),fill=(193,28,37,255))
        atlas.paste(frame,(128*i,0))
    atlas.save(path)

if __name__=='__main__':
    root=Path(sys.argv[1])/'assets/pixel'
    bake(root/'player_jump.png')
    bake_idle(root/'player_idle.png')
