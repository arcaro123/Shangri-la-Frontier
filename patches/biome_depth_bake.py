"""Original deterministic pixel scenery. Baked once; no per-frame drawing cost."""
from PIL import Image,ImageDraw
from pathlib import Path
import math,random,sys
W,H=896,240
# sky, shadow, stone, highlight, accent; deliberately lower contrast than playfield
PALETTES={
"coves":((28,44,55),(15,25,34),(48,62,70),(83,96,98),(128,160,143)),
"mines":((46,30,27),(24,17,20),(76,51,43),(119,79,51),(210,118,55)),
"panta":((24,47,45),(12,26,30),(38,72,61),(77,112,83),(127,174,137)),
"gel":((30,52,77),(13,28,49),(62,92,122),(116,154,181),(157,211,235)),
"cristall":((37,35,67),(18,20,43),(58,57,99),(103,99,153),(120,186,218)),
"tron":((46,28,48),(21,15,28),(74,48,65),(119,89,85),(196,142,101)),
"fortalesa":((35,38,53),(17,20,32),(62,65,84),(102,104,121),(162,91,79)),
"cripta":((25,45,56),(12,26,36),(43,72,81),(84,119,124),(122,171,164))}
def mix(a,b,t):return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def shade(c,f):return tuple(max(0,min(255,round(x*f))) for x in c)
def poly(d,pts,c):d.polygon([(round(x),round(y)) for x,y in pts],fill=c)
def line(d,pts,c,w=1):d.line([(round(x),round(y)) for x,y in pts],fill=c,width=w)
def crystal(d,x,y,h,w,col,hi,angle=0):
    top=(x+angle,y-h);left=(x-w,y-h*.28);right=(x+w,y-h*.22)
    poly(d,[(x-w*.7,y),left,top,right,(x+w*.7,y)],shade(col,.65))
    poly(d,[left,top,(x+angle*.4,y-h*.27),(x-w*.7,y)],col)
    poly(d,[top,right,(x+w*.7,y),(x+angle*.4,y-h*.27)],shade(col,.8))
    line(d,[left,top,(x+angle*.4,y-h*.27)],hi)
def fungus(d,x,y,h,w,col,hi):
    line(d,[(x,y),(x-2,y-h*.45),(x+2,y-h)],shade(col,.9),max(2,w//6))
    poly(d,[(x-w,y-h+5),(x-w*.76,y-h-3),(x-w*.3,y-h-9),(x+w*.3,y-h-9),(x+w*.77,y-h-4),(x+w,y-h+5)],col)
    line(d,[(x-w+2,y-h+5),(x,y-h+7),(x+w-2,y-h+5)],hi)
    for k in (-1,1):line(d,[(x+k*3,y-h+6),(x+k*w*.6,y-h+3)],shade(hi,.65))
def arch(d,x,y,w,h,col,hi,dark,pointed=False):
    # Recessed opening; curved masonry blocks and offset buttresses.
    l=x-w//2;r=x+w//2;spring=y-h+int(w*.48)
    if pointed:
        pts=[(l,y),(l,spring),(x-w*.32,spring-w*.25),(x,y-h),(x+w*.32,spring-w*.25),(r,spring),(r,y)]
        poly(d,pts,dark);line(d,pts,col,8);line(d,pts,hi,1)
    else:
        d.rectangle((l,spring,r,y),fill=dark)
        d.pieslice((l,y-h,r,spring+int(w*.48)),180,360,fill=dark)
        d.arc((l,y-h,r,spring+int(w*.48)),180,360,fill=col,width=8)
        d.arc((l-3,y-h-3,r+3,spring+int(w*.48)+3),180,360,fill=hi,width=1)
        for q in range(7):
            a=math.pi+q*math.pi/6
            xx=x+math.cos(a)*w*.5; yy=spring+math.sin(a)*w*.48
            line(d,[(xx,yy),(xx+math.cos(a)*7,yy+math.sin(a)*7)],shade(hi,.65),1)
        for xx in (l,r):line(d,[(xx,spring),(xx,y)],col,8);line(d,[(xx-4,spring),(xx-4,y)],hi)
    for xx in (l,r):
        for yy in range(spring+9,y,15):line(d,[(xx-4,yy),(xx+4,yy)],shade(col,.65))
        d.rectangle((xx-8,y-7,xx+8,y),fill=col)
def rock(d,rng,x,y,w,h,c,hi):
    pts=[(x-w,y),(x-w*.83,y-h*.4),(x-w*.56,y-h*.75),(x-w*.15,y-h),(x+w*.43,y-h*.78),(x+w*.84,y-h*.36),(x+w,y)]
    poly(d,pts,c)
    poly(d,[(x-w*.83,y-h*.4),(x-w*.56,y-h*.75),(x-w*.15,y-h),(x+w*.2,y-h*.5),(x-w*.14,y)],shade(c,.78))
    line(d,pts[1:5],hi)
    for _ in range(4):
        xx=x+rng.randint(-max(1,int(w*.5)),max(1,int(w*.5))); yy=y-rng.randint(0,max(1,int(h*.48)))
        line(d,[(xx,yy),(xx+3,yy-3),(xx+7,yy-4)],shade(c,1.12))
def make(theme):
    sky,dark,stone,hi,accent=PALETTES[theme];rng=random.Random(9217+sum(map(ord,theme))*73)
    far=Image.new("RGB",(W,H));d=ImageDraw.Draw(far)
    for y in range(H):
        f=y/(H-1);c=mix(sky,dark,.30+.46*f)
        d.line((0,y,W,y),fill=c)
    # Large asymmetrical silhouettes and varied openings instead of a uniform repeated wall.
    for layer in (0,1):
        col=mix(sky,stone,.22+.18*layer);edge=mix(col,hi,.18)
        for x in range(-90,W+100,104-layer*17):
            xx=x+rng.randint(-26,26);y=H+rng.randint(-8,25)
            if theme in ("coves","panta","gel","cristall","mines"):
                rock(d,rng,xx,y,rng.randint(45,88),rng.randint(55,150),col,edge)
            else:
                h=rng.randint(100,220);w=rng.randint(35,65)
                d.rectangle((xx-w//2,y-h,xx+w//2,y),fill=col)
                for k in range(3):d.rectangle((xx-w//2+k*w//3,y-h-7,xx-w//2+k*w//3+w//5,y-h),fill=col)
                for wy in range(y-h+17,y-14,29):
                    if rng.random()<.7:arch(d,xx,wy+13,11,18,edge,edge,dark,True)
    # Secondary distant silhouettes give each biome its own horizon.
    # Painted in the far atlas, below the brightness of collision tiles.
    for j in range(3):
        x=145+j*290+rng.randint(-22,22);y=H-12
        c=mix(sky,stone,.35);e=mix(c,hi,.22);sh=mix(dark,c,.32)
        if theme=="mines":
            # Distant gantries with suspended cages and cross-bracing.
            for xx in (x-42,x+42):
                line(d,[(xx,y),(xx,67)],c,9)
                line(d,[(xx,y),(xx,67)],e)
            line(d,[(x-53,67),(x+53,67)],c,8)
            line(d,[(x-39,71),(x+40,126),(x-39,176)],c,5)
            d.rectangle((x+15,105,x+35,148),fill=sh,outline=e)
            for xx in range(x+19,x+35,5):line(d,[(xx,109),(xx,145)],e)
        elif theme=="panta":
            # Root bridges arch over distant pools; broad organic forms.
            pts=[(x-66,y),(x-49,136),(x-28,109),(x,101),(x+29,109),(x+55,136),(x+74,y)]
            line(d,pts,c,14);line(d,pts,e,2)
            for xx in (x-35,x+14,x+49):
                fungus(d,xx,y,rng.randint(35,64),rng.randint(13,22),c,e)
        elif theme=="gel":
            for k in range(5):
                crystal(d,x-45+k*22,y,rng.randint(95,168),rng.randint(12,21),c,e,rng.randint(-15,15))
        elif theme=="cristall":
            for k in range(5):
                crystal(d,x-48+k*24,y,rng.randint(54,130),rng.randint(13,25),c,e,rng.randint(-24,24))
            for k in range(12):
                xx=x+rng.randint(-65,65);yy=y-rng.randint(80,165)
                d.point((xx,yy),fill=e)
        elif theme=="tron":
            arch(d,x,y,100,174,c,e,sh,True)
            for xx in (x-27,x,x+27):
                arch(d,xx,y-22,19,83,e,c,sh,True)
        elif theme=="fortalesa":
            for xx in (x-43,x+43):
                d.rectangle((xx-17,69,xx+17,y),fill=c)
                for k in range(3):d.rectangle((xx-17+k*13,59,xx-9+k*13,69),fill=c)
                for yy in (88,124,160):d.rectangle((xx-3,yy,xx+3,yy+17),fill=sh)
            line(d,[(x-26,123),(x+26,123)],c,12)
        elif theme=="cripta":
            arch(d,x,y,94,142,c,e,sh)
            arch(d,x,y,52,109,e,c,sh)
            for k in range(3):line(d,[(x-34,y-12-k*16),(x+34,y-12-k*16)],c,4)
        else:
            pts=[(x-75,y),(x-62,139),(x-44,101),(x-18,77),(x+8,72),(x+40,95),(x+57,143),(x+75,y)]
            poly(d,pts,c);poly(d,[(x-47,y),(x-37,145),(x-15,113),(x+10,107),(x+37,139),(x+45,y)],sh)
            line(d,pts[1:-1],e,2)
    # Texture only in distant atmosphere; low contrast, stable at all camera positions.
    for _ in range(13500):
        x=rng.randrange(W);y=rng.randrange(H);c=far.getpixel((x,y));f=rng.choice((.88,.94,1.07,1.13))
        d.point((x,y),fill=shade(c,f))
    mid=Image.new("RGBA",(W,H));d=ImageDraw.Draw(mid)
    # All motifs sit in the background layer; nothing implies a walkable ledge.
    for x0 in range(34,W-25,100):
        x=x0+rng.randint(-17,17);base=H+rng.randint(-15,18)
        col=mix(stone,dark,.27);edge=mix(hi,stone,.52)
        if theme=="coves":
            rock(d,rng,x,base,44,rng.randint(95,175),col,edge)
            for k in range(3):
                xx=x+rng.randint(-40,40);y=rng.randint(0,20);h=rng.randint(22,79)
                poly(d,[(xx-11,y),(xx+10,y),(xx+5,y+h*.68),(xx-2,y+h)],col)
                line(d,[(xx-11,y),(xx-2,y+h)],edge)
        elif theme=="mines":
            # Shafts, ancient machinery, ironwork and glowing ore seams.
            top=rng.randint(12,65)
            line(d,[(x-35,base),(x-29,top+18),(x,top),(x+34,top+18),(x+41,base)],shade(col,.8),10)
            line(d,[(x-35,base),(x-29,top+18),(x,top),(x+34,top+18),(x+41,base)],edge,2)
            line(d,[(x-27,top+20),(x+35,top+20)],col,9)
            radius=rng.randint(19,30);cy=top+58
            d.ellipse((x-radius,cy-radius,x+radius,cy+radius),outline=edge,width=4)
            for a in range(0,360,45):
                ang=math.radians(a);line(d,[(x,cy),(x+math.cos(ang)*radius,cy+math.sin(ang)*radius)],col,3)
            for yy in range(top+18,base,14):d.ellipse((x-2,yy,x+3,yy+10),outline=shade(edge,.75))
            for k in range(4):crystal(d,x+rng.randint(-35,35),base,rng.randint(7,24),5,mix(col,accent,.32),shade(accent,.70),rng.randint(-6,6))
        elif theme=="panta":
            # Crooked roots, hanging vines and tiered bioluminescent mushrooms.
            pts=[(x-22,-10),(x-9,38),(x+6,66),(x-12,109),(x+10,base)]
            line(d,pts,col,15);line(d,pts,edge,2)
            for k in range(4):
                xx=x+rng.randint(-42,42);h=rng.randint(28,78)
                fungus(d,xx,base-rng.randint(0,16),h,rng.randint(12,26),mix(col,accent,.25),mix(edge,accent,.45))
                line(d,[(xx,0),(xx+5,23),(xx-3,46),(xx+4,70)],shade(col,.75),2)
        elif theme=="gel":
            rock(d,rng,x,base,50,123,col,edge)
            for k in range(5):
                xx=x+rng.randint(-44,44);h=rng.randint(40,138)
                crystal(d,xx,base,h,rng.randint(8,21),mix(col,hi,.30),edge,rng.randint(-16,14))
                if k<3:
                    yy=rng.randint(0,16);poly(d,[(xx-8,yy),(xx+11,yy),(xx+3,yy+int(h*.50))],mix(col,hi,.2))
        elif theme=="cristall":
            for k in range(5):
                xx=x+rng.randint(-37,37)
                crystal(d,xx,base-rng.randint(0,20),rng.randint(50,150),rng.randint(10,25),mix(col,accent,.22),mix(edge,accent,.24),rng.randint(-29,29))
            for k in range(5):
                xx=x+rng.randint(-42,42);yy=rng.randint(20,105)
                d.point((xx,yy),fill=mix(edge,accent,.25))
        elif theme=="tron":
            arch(d,x,base,77,210,col,edge,shade(dark,.8),True)
            # Fragmented royal stained glass, crown motif and hanging torn cloth.
            y=base-152
            for k in range(3):
                xx=x+(k-1)*12
                poly(d,[(xx,y-22),(xx+6,y-9),(xx+4,y+29),(xx-5,y+29),(xx-6,y-9)],mix(col,accent,.13+.07*k))
                line(d,[(xx,y-22),(xx,y+28)],edge)
            poly(d,[(x-37,25),(x-15,25),(x-16,104),(x-25,89),(x-34,113)],shade(col,.82))
            line(d,[(x-37,25),(x-34,113)],mix(edge,accent,.20))
        elif theme=="fortalesa":
            arch(d,x,base,66,156,col,edge,shade(dark,.85),True)
            for xx in (x-42,x+42):
                d.rectangle((xx-5,25,xx+5,base),fill=shade(col,.85));line(d,[(xx-5,25),(xx-5,base)],edge)
            poly(d,[(x-13,16),(x+13,16),(x+12,94),(x,83),(x-13,95)],mix(col,accent,.24))
            line(d,[(x-10,20),(x-10,88)],edge)
        else:
            arch(d,x,base,75,170,col,edge,shade(dark,.85))
            for k in range(2):
                xx=x+rng.randint(-30,30);h=rng.randint(15,35)
                d.rectangle((xx-6,base-h,xx+5,base),fill=col)
                line(d,[(xx-6,base-h),(xx+5,base-h)],edge,2)
            for k in range(2):
                xx=x+rng.randint(-34,34);line(d,[(xx,0),(xx-3,25),(xx+7,51)],mix(col,accent,.18),2)
    near=Image.new("RGBA",(W,H));d=ImageDraw.Draw(near)
    # Framing silhouettes are deliberately limited to the top and bottom margins.
    for x in range(15,W-10,70):
        xx=x+rng.randint(-12,12);h=rng.randint(10,36);c=(*shade(dark,.74),180)
        if theme in ("coves","gel","cristall","panta"):
            poly(d,[(xx-22,0),(xx+20,0),(xx+9,h*.55),(xx,h),(xx-5,h*.45)],c)
        else:
            poly(d,[(xx-20,0),(xx+18,0),(xx+16,h*.45),(xx+8,h*.46),(xx+5,h),(xx-8,h*.60),(xx-19,h*.55)],c)
    # Transparent texture on architecture, no broad opaque plate over the player.
    for _ in range(3800):
        x=rng.randrange(W);y=rng.randrange(H);c=mid.getpixel((x,y))
        if c[3]:d2=ImageDraw.Draw(mid);d2.point((x,y),fill=(*shade(c[:3],rng.choice((.83,.93,1.07,1.18))),c[3]))
    return far,mid,near
def bake(root):
    dest=Path(root)/"assets"/"biome_depth";dest.mkdir(parents=True,exist_ok=True)
    for theme in PALETTES:
        for name,im in zip(("far","mid","near"),make(theme)):
            im.resize((W*2,H*2),Image.Resampling.NEAREST).save(dest/f"{theme}_{name}.png",optimize=True)
    print("Baked eight distinct biome landscapes, three layers each.")
if __name__=="__main__":bake(sys.argv[1])
