"""Phase A: replace the old interactive prop artwork at build time.
All sprite dimensions, animation frame order, transparency and floor anchors
are kept. No game code, saved data or room layout is modified.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import random
import math
import sys

assets = Path(sys.argv[1] if len(sys.argv)>1 else "assets")
preview = Path(sys.argv[2] if len(sys.argv)>2 else "props-preview")
preview.mkdir(parents=True, exist_ok=True)
OUT = (22, 19, 28)
STONE = (56, 55, 68)
MID = (104, 100, 112)
BRONZE = (111, 76, 53)
GOLD = (172, 132, 79)
HI = (225, 190, 130)
WOOD = (76, 48, 39)
WOODHI = (135, 86, 55)
TEAL = (130, 212, 214)
pairs = []

def mix(a,b,t):
    return tuple(round(x+(y-x)*t) for x,y in zip(a,b))

def canvas(w,h):
    im=Image.new("RGBA",(w,h))
    return im,ImageDraw.Draw(im)

def poly(d, points, color, outline=OUT):
    d.polygon(points, fill=color, outline=outline)

def gem(d,x,y,r,col=TEAL):
    poly(d,[(x,y-r),(x+r//2+1,y),(x,y+r),(x-r//2-1,y)],mix(col,OUT,.42))
    d.polygon([(x,y-r+1),(x-1,y),(x-r//2,y)],fill=mix(col,(255,255,255),.35))
    d.polygon([(x,y-r+1),(x+r//2,y),(x,y+r-1)],fill=col)
    d.point((x,y-r+2),fill=(240,251,245))

def base(d,c,b,w):
    # Broad chiselled floor contact and three stepped faces.
    poly(d,[(c-w//2,b),(c-w//2+3,b-5),(c+w//2-3,b-5),(c+w//2,b)],STONE)
    d.line((c-w//2+4,b-4,c+w//2-4,b-4),fill=MID)
    d.rectangle((c-w//2+7,b-9,c+w//2-7,b-5),fill=STONE,outline=OUT)
    d.line((c-w//2+8,b-8,c+w//2-8,b-8),fill=GOLD)
    for x in range(c-w//2+5,c+w//2-3,9):
        d.point((x,b-2),fill=BRONZE)

def grain(im, seed, amount=9, stride=2):
    # Deterministic subtle material variation; no alpha changes or resampling.
    rng=random.Random(seed)
    pix=im.load()
    for y in range(1,im.height-1):
        for x in range(1,im.width-1):
            r,g,b,a=pix[x,y]
            if a<200 or min(r,g,b)<27 or max(r,g,b)>220: continue
            if (x+y)%stride or rng.random()>.43: continue
            # Keep silhouette outlines and readable highlights intact.
            v=rng.randint(-amount,amount)
            pix[x,y]=(max(0,min(255,r+v)),max(0,min(255,g+v)),max(0,min(255,b+v)),a)
    return im

def mirror():
    im,d=canvas(48,88);c=24
    base(d,c,87,46)
    poly(d,[(15,77),(18,66),(18,52),(30,52),(30,66),(34,77)],STONE)
    d.line((20,56,20,71,16,75),fill=MID,width=2)
    d.line((27,59,27,73,30,75),fill=BRONZE,width=2)
    outer=[(24,2),(39,10),(45,23),(45,47),(39,60),(24,69),(9,60),(3,47),(3,23),(9,10)]
    poly(d,outer,OUT)
    p=[(24,5),(37,13),(42,24),(42,46),(36,58),(24,65),(12,58),(6,46),(6,24),(12,13)]
    poly(d,p,BRONZE)
    d.line(p[:4],fill=GOLD,width=2)
    d.line(p[5:]+[p[0]],fill=HI,width=2)
    inner=[(24,11),(34,17),(37,26),(37,44),(33,52),(24,58),(15,52),(11,44),(11,26),(14,17)]
    mask=Image.new("L",im.size);ImageDraw.Draw(mask).polygon(inner,fill=255)
    glass=Image.new("RGBA",im.size);gd=ImageDraw.Draw(glass)
    for y in range(11,59):
        gd.line((0,y,48,y),fill=(*mix((32,54,76),(75,127,135),(y-11)/48),255))
    gd.polygon([(10,25),(29,13),(33,19),(11,36)],fill=(109,166,172))
    gd.polygon([(12,41),(36,25),(36,31),(12,48)],fill=(81,141,150))
    gd.line([(23,18),(20,30),(25,38),(23,48)],fill=(153,219,211),width=1)
    im.paste(glass,(0,0),mask);d=ImageDraw.Draw(im)
    d.line(inner+[inner[0]],fill=(41,37,48),width=1)
    for x,y in ((8,29),(8,43),(40,29),(40,43),(18,11),(30,11),(17,57),(31,57)):
        d.rectangle((x,y,x+1,y+1),fill=HI)
    gem(d,24,7,5);gem(d,24,62,6)
    return grain(im,10,7)

def notice():
    im,d=canvas(60,88)
    for x in (10,47):
        d.rectangle((x,19,x+4,85),fill=WOOD,outline=OUT)
        d.line((x+1,23,x+1,84),fill=WOODHI)
        d.rectangle((x-2,82,x+6,87),fill=STONE,outline=OUT)
    poly(d,[(3,9),(56,7),(58,53),(2,55)],WOOD)
    for y in (14,26,38,50):d.line((5,y,54,y-1),fill=(98,62,44))
    d.line((5,11,54,9),fill=GOLD)
    for x,y,w,h in ((8,15,20,14),(33,13,16,22),(11,33,26,16),(40,39,12,10)):
        d.rectangle((x,y,x+w,y+h),fill=(174,146,101),outline=(57,41,38))
        d.line((x+1,y+1,x+w-1,y+1),fill=(222,192,132))
        for yy in range(y+5,y+h-1,4):d.line((x+3,yy,x+w-3,yy),fill=(105,82,65))
        d.point((x+w//2,y+2),fill=(157,69,55))
    return grain(im,11)

def dummy():
    im,d=canvas(52,88);c=26
    base(d,c,87,44)
    d.rectangle((23,38,28,80),fill=WOOD,outline=OUT)
    d.line((24,41,24,78),fill=WOODHI)
    poly(d,[(6,29),(15,25),(38,25),(46,30),(45,36),(32,34),(20,34),(6,36)],WOOD)
    for x in (10,42):
        d.rectangle((x,27,x+2,35),fill=GOLD)
    poly(d,[(19,5),(31,5),(35,15),(31,23),(21,23),(17,15)],(137,105,66))
    d.line((20,7,29,7,32,14),fill=HI)
    poly(d,[(14,26),(36,26),(40,42),(36,57),(26,65),(16,57),(12,42)],(128,101,63))
    for y in range(29,60,4):d.line((16,y,35,y),fill=(151,116,72))
    poly(d,[(18,32),(34,32),(36,47),(26,58),(16,47)],(77,59,46))
    d.ellipse((18,35,34,51),fill=(144,80,61),outline=OUT)
    d.ellipse((22,39,30,47),fill=(221,179,111),outline=(104,70,53))
    d.ellipse((24,41,28,45),fill=(128,64,55))
    return grain(im,12)

def table():
    im,d=canvas(80,88)
    for x in (8,65):
        poly(d,[(x,44),(x+8,44),(x+7,83),(x-1,83)],WOOD)
        d.line((x+1,50,x,80),fill=WOODHI)
        d.rectangle((x-3,82,x+10,87),fill=STONE,outline=OUT)
    d.rectangle((11,68,69,73),fill=WOOD,outline=OUT)
    poly(d,[(4,36),(70,36),(78,43),(76,50),(3,50),(2,43)],WOOD)
    d.polygon([(4,37),(70,37),(75,42),(5,42)],fill=WOODHI)
    d.line((5,44,74,44),fill=GOLD)
    for x in (7,70):d.rectangle((x,45,x+2,47),fill=GOLD)
    for x,y in ((26,25),(29,21),(32,17)):
        d.rectangle((x,y,x+20,y+4),fill=(56,75,82),outline=OUT)
        d.line((x+2,y+3,x+18,y+3),fill=(189,158,105))
    d.rectangle((10,20,14,36),fill=(190,168,122),outline=OUT)
    d.polygon([(11,19),(10,15),(13,9),(15,16),(14,19)],fill=(246,186,86))
    poly(d,[(60,22),(65,22),(65,27),(70,32),(68,36),(56,36),(54,32),(60,27)],(60,126,133))
    d.line((60,28,57,32,59,34),fill=TEAL)
    return grain(im,13)

def portal_prop():
    im,d=canvas(64,88);c=32
    poly(d,[(3,87),(3,34),(9,17),(20,6),(32,1),(44,6),(55,17),(61,34),(61,87)],STONE)
    poly(d,[(12,87),(12,37),(18,22),(32,12),(46,22),(52,37),(52,87)],(49,33,31))
    for x in range(17,52,7):
        d.line((x,36,x,85),fill=WOODHI,width=2)
    for y in (47,67):
        d.rectangle((14,y,50,y+5),fill=OUT)
        d.line((15,y+1,49,y+1),fill=MID)
    for x in (6,55):
        for y in (39,55,72):
            d.line((x,y,x+4,y),fill=MID)
    d.line([(7,34),(12,18),(22,9),(32,4)],fill=MID,width=2)
    d.rectangle((40,60,45,65),fill=GOLD,outline=OUT)
    d.rectangle((42,62,43,64),fill=OUT)
    return grain(im,14)

def anvil():
    im,d=canvas(72,88)
    base(d,36,87,54)
    poly(d,[(23,78),(24,69),(29,61),(27,50),(10,45),(2,34),(69,34),(63,41),(48,46),(43,54),(44,63),(50,70),(50,78)],STONE)
    d.polygon([(4,35),(66,35),(60,39),(10,39)],fill=MID)
    d.line((8,34,64,34),fill=(166,172,174),width=2)
    d.line([(27,48),(31,54),(30,64),(25,73),(45,73)],fill=(121,126,138),width=2)
    d.rectangle((42,25,48,33),fill=WOODHI,outline=OUT)
    d.rectangle((38,21,53,27),fill=(92,101,112),outline=OUT)
    d.line((39,22,52,22),fill=(180,185,188))
    return grain(im,15)

def rack():
    im,d=canvas(80,88)
    for x in (7,67):
        d.rectangle((x,15,x+5,84),fill=WOOD,outline=OUT)
        d.line((x+1,17,x+1,82),fill=WOODHI)
        d.rectangle((x-3,82,x+8,87),fill=STONE,outline=OUT)
        gem(d,x+2,13,5,GOLD)
    for y in (24,59):
        d.rectangle((6,y,73,y+5),fill=WOOD,outline=OUT)
        d.line((7,y+1,72,y+1),fill=WOODHI)
        for x in (10,69):d.point((x,y+3),fill=HI)
    for x,kind in ((22,0),(39,1),(56,2)):
        d.rectangle((x-1,40,x+1,74),fill=WOODHI,outline=OUT)
        if kind==0:
            poly(d,[(x,8),(x+3,14),(x+3,48),(x,53),(x-3,48),(x-3,14)],(115,132,142))
            d.line((x-1,15,x-1,48),fill=(203,214,208))
            d.rectangle((x-6,52,x+6,55),fill=GOLD,outline=OUT)
        elif kind==1:
            poly(d,[(x,29),(x+9,21),(x+11,28),(x+11,39),(x+4,45),(x,40)],(112,126,137))
            d.line((x+9,24,x+9,38,x+5,42),fill=(191,206,206))
        else:
            poly(d,[(x-5,26),(x+5,26),(x+8,34),(x+4,42),(x-4,42),(x-8,34)],(103,117,129))
            d.line((x-5,29,x-2,27,x+4,27),fill=MID,width=2)
    return grain(im,16)

def stand(kind):
    im,d=canvas(96,112);c=48
    base(d,c,111,76)
    poly(d,[(28,101),(35,91),(37,65),(59,65),(61,91),(68,101)],STONE)
    d.line([(38,68),(39,89),(31,99)],fill=MID,width=2)
    d.line([(57,69),(56,89),(64,99)],fill=BRONZE,width=2)
    d.rectangle((41,77,54,91),fill=OUT,outline=BRONZE)
    gem(d,48,84,6,(177,148,220) if kind=="altar" else TEAL)
    if kind=="chronicle":
        poly(d,[(12,53),(24,39),(48,45),(72,39),(84,53),(81,66),(48,72),(15,66)],WOOD)
        poly(d,[(16,43),(24,33),(47,39),(48,58),(25,53),(16,58)],(195,163,111))
        poly(d,[(48,39),(72,33),(80,43),(80,58),(72,53),(48,58)],(221,192,137))
        d.line((48,40,48,59),fill=BRONZE,width=2)
        for i in range(4):
            d.line((23,40+i*3,42,45+i*3),fill=(121,93,67))
            d.line((54,45+i*3,73,40+i*3),fill=(136,105,73))
        d.line((18,59,46,63,79,59),fill=HI)
        d.rectangle((44,63,52,68),fill=GOLD,outline=OUT)
    elif kind=="settings":
        poly(d,[(22,67),(22,35),(31,23),(65,23),(74,35),(74,67)],STONE)
        d.rectangle((27,34,68,63),fill=(35,48,57),outline=BRONZE)
        for y,x in ((40,38),(48,56),(56,45)):
            d.line((31,y,64,y),fill=MID,width=2)
            d.rectangle((x-2,y-3,x+2,y+3),fill=GOLD,outline=OUT)
        gem(d,48,26,6)
    else:
        poly(d,[(17,67),(22,59),(34,56),(38,47),(58,47),(62,56),(74,59),(79,67),(76,74),(20,74)],STONE)
        d.line((23,63,72,63),fill=MID,width=2)
        d.line((25,69,70,69),fill=GOLD)
        for x in (24,72):gem(d,x,58,8,(180,135,220))
        # Open center intentionally leaves room for the original floating scroll.
        d.arc((29,27,67,65),10,170,fill=(139,117,181),width=2)
        gem(d,48,58,7,(203,164,244))
    return grain(im,20+len(kind))

def chest_frame(kind,i):
    im,d=canvas(70,64)
    body,band,light={
      "wood":((91,53,37),(98,100,103),(174,169,150)),
      "iron":((49,61,72),(109,126,139),(194,213,216)),
      "gold":((82,61,41),(160,116,54),(241,196,105)),
    }[kind]
    poly(d,[(6,36),(11,31),(59,31),(64,36),(64,58),(60,62),(10,62),(6,58)],body)
    d.rectangle((11,39,59,56),fill=mix(body,OUT,.12),outline=OUT)
    for y in (43,50):d.line((12,y,58,y),fill=mix(body,light,.24))
    for x in (11,53):
        d.rectangle((x,35,x+6,60),fill=band,outline=OUT)
        d.line((x+1,36,x+1,58),fill=light)
        for y in (39,54):d.rectangle((x+3,y,x+4,y+1),fill=light)
    d.line((9,60,61,60),fill=band,width=2)
    if i==0:
        poly(d,[(6,35),(7,25),(13,18),(57,18),(63,25),(64,35)],body)
        d.line((14,19,56,19,61,26),fill=mix(body,light,.65),width=2)
        for x in (11,53):
            poly(d,[(x,34),(x,25),(x+5,19),(x+10,19),(x+6,26),(x+6,34)],band)
            d.line((x+1,33,x+1,26,x+6,20),fill=light)
        d.line((8,35,62,35),fill=band,width=2)
        poly(d,[(29,31),(41,31),(44,38),(35,45),(26,38)],band)
        d.ellipse((33,35,37,39),fill=OUT);d.rectangle((34,38,36,41),fill=OUT)
    else:
        h=(0,8,17,25)[i];top=31-h
        poly(d,[(9,31),(11,top),(16,max(2,top-5)),(54,max(2,top-5)),(59,top),(61,31)],band)
        d.rectangle((16,top+1,54,29),fill=mix(body,OUT,.52),outline=OUT)
        d.line((15,top,55,top),fill=light,width=2)
        for x in (13,55):d.line((x,top+1,x,31),fill=light)
        d.rectangle((11,30,59,36),fill=OUT,outline=band)
        # Keep the open cavity distinct from a closed chest.
        for x,y in ((21,32),(29,34),(38,31),(49,34)):
            d.rectangle((x,y,x+4,y+1),fill=mix(light,body,.18))
    return grain(im,30+i+len(kind))

def door_frame(theme,i):
    palettes={
      "coves":((58,72,68),(105,119,92),(146,190,115)),
      "mines":((76,58,48),(144,101,66),(240,168,88)),
      "panta":((50,64,45),(93,114,65),(177,207,104)),
      "gel":((57,83,104),(109,153,181),(191,234,244)),
      "cristall":((62,54,91),(112,104,161),(133,219,242)),
      "tron":((71,44,60),(137,74,103),(235,125,155)),
      "fortalesa":((72,57,62),(131,92,96),(222,164,148)),
      "cripta":((45,65,68),(83,123,128),(144,210,207)),
      "torre":((62,55,78),(113,96,148),(195,165,237)),
      "exterior":((79,70,50),(153,127,78),(238,219,155)),
      "santuari":((66,61,61),(123,104,82),(234,193,118)),
    }
    stone,edge,acc=palettes[theme];im,d=canvas(96,132)
    outer=[(3,131),(3,57),(8,35),(22,17),(48,2),(74,17),(88,35),(93,57),(93,131)]
    poly(d,outer,stone)
    inner=[(18,126),(18,56),(23,39),(34,25),(48,16),(62,25),(73,39),(78,56),(78,126)]
    poly(d,inner,OUT)
    d.line(outer[1:-1],fill=edge,width=3)
    d.line(inner[1:-1],fill=edge,width=2)
    for x in (5,79):
        for y in (58,75,92,109):
            d.rectangle((x,y,x+12,y+14),fill=stone,outline=mix(OUT,stone,.42))
            d.line((x+1,y+1,x+11,y+1),fill=edge)
            d.line((x+1,y+2,x+1,y+12),fill=mix(stone,edge,.54))
    for x,y in ((13,37),(25,20),(71,20),(83,37)):
        d.line((x-3,y+1,x+4,y+6),fill=OUT,width=2)
        d.line((x-2,y,x+4,y+4),fill=edge)
    gem(d,48,10,7,acc)
    if i<2:
        mask=Image.new("L",im.size);ImageDraw.Draw(mask).polygon([(20,125),(20,57),(26,40),(36,28),(48,20),(60,28),(70,40),(76,57),(76,125)],fill=255)
        leaf=Image.new("RGBA",im.size);ld=ImageDraw.Draw(leaf)
        wood=mix(stone,(91,58,40),.45)
        for x in range(19,77,7):
            ld.rectangle((x,19,x+6,125),fill=wood,outline=mix(wood,OUT,.55))
            ld.line((x+1,25,x+1,125),fill=mix(wood,edge,.45))
        for y in (63,92,115):
            ld.rectangle((19,y,77,y+5),fill=OUT)
            ld.line((19,y+1,77,y+1),fill=edge)
            for x in (24,39,57,72):ld.point((x,y+3),fill=edge)
        ld.line((48,20,48,125),fill=OUT,width=2)
        im.paste(leaf,(0,0),mask);d=ImageDraw.Draw(im)
        poly(d,[(40,87),(48,80),(56,87),(56,99),(48,106),(40,99)],STONE)
        gem(d,48,93,7,(224,92,74) if i==0 else acc)
    else:
        # Open view is clipped to the arch, with a bright receding stairway.
        mask=Image.new("L",im.size);ImageDraw.Draw(mask).polygon([(20,125),(20,57),(26,40),(36,28),(48,20),(60,28),(70,40),(76,57),(76,125)],fill=255)
        view=Image.new("RGBA",im.size);vd=ImageDraw.Draw(view)
        for y in range(20,126):
            vd.line((19,y,77,y),fill=mix(mix(OUT,acc,.40),acc,abs(1-(y-20)/106)*.65))
        for j in range(6):
            y=92+j*6;w=19+j*8
            vd.rectangle((48-w//2,y,48+w//2,y+4),fill=mix(stone,acc,.35),outline=stone)
            vd.line((48-w//2,y,48+w//2,y),fill=acc)
        if i==2:
            vd.polygon([(20,28),(31,38),(31,125),(20,125)],fill=stone,outline=OUT)
            vd.polygon([(76,28),(65,38),(65,125),(76,125)],fill=stone,outline=OUT)
        im.paste(view,(0,0),mask);d=ImageDraw.Draw(im)
    for x in (10,85):
        gem(d,x,52,4,acc)
    d.rectangle((2,126,93,131),fill=stone,outline=OUT)
    d.line((4,127,91,127),fill=edge,width=2)
    return grain(im,40+len(theme)+i,6)

def replace(path,new,record=True):
    old=Image.open(path).convert("RGBA")
    assert old.size==new.size,(path,old.size,new.size)
    assert new.getbbox() is not None, path
    if record:pairs.append((path.stem,old.copy(),new.copy()))
    new.save(path)

def strip(frames):
    w,h=frames[0].size
    im=Image.new("RGBA",(w*len(frames),h))
    for i,fr in enumerate(frames):im.paste(fr,(i*w,0))
    return im

atlas=Image.new("RGBA",(456,88))
x=0
for name,fn,w in (("Cartell",notice,60),("Maniquí",dummy,52),("Taula",table,80),("Porta",portal_prop,64),("Enclusa",anvil,72),("Armeria",rack,80),("Mirall de classes",mirror,48)):
    im=fn();assert im.size==(w,88)
    original=Image.open(assets/"props.png").convert("RGBA").crop((x,0,x+w,88))
    pairs.append((name,original,im.copy()))
    atlas.paste(im,(x,0));x+=w
replace(assets/"props.png",atlas,False)
for kind in ("chronicle","settings","altar"):
    replace(assets/"sanctuary"/(kind+".png"),stand(kind))
for kind in ("wood","iron","gold"):
    replace(assets/("chest_"+kind+".png"),strip([chest_frame(kind,i) for i in range(4)]))
for path in sorted(assets.glob("door_*.png")):
    theme=path.stem[5:]
    replace(path,strip([door_frame(theme,i) for i in range(4)]))
# Preserve the original campfire/torch animation and all contact points, add
# material shading to the static furnishings/decor already placed by the maps.
for path in sorted(assets.glob("decor_*.png")):
    if path.stem[6:] not in {"barrel","beam","cart","chain","crate","fence","grave","lamp","lantern","pickaxe","pot","sign","banner"}:continue
    im=Image.open(path).convert("RGBA")
    replace(path,grain(im,sum(map(ord,path.name)),12,1),False)
# All 44 restoration-stage room drawings keep their exact layout and silhouette.
# Selective variation only on warm wood/brass and cool decorative colors;
# the wall palette and transparent spaces remain unchanged.
for path in sorted((assets/"sanctuary").glob("*_[0-3].png")):
    im=Image.open(path).convert("RGBA")
    pix=im.load();rng=random.Random(sum(map(ord,path.name)))
    for yy in range(im.height):
        for xx in range(im.width):
            r,g,b,a=pix[xx,yy]
            if a<200:continue
            if r>g+9 and g>b+7 and r>55 or b>r+15 and g>r+12:
                if rng.random()<.30:
                    v=rng.randint(-9,12)
                    pix[xx,yy]=(max(0,min(255,r+v)),max(0,min(255,g+v)),max(0,min(255,b+v)),a)
    replace(path,im,False)
# Sprite contact sheet uses actual final PNGs, not mock-ups.
font=ImageFont.load_default()
for page,group in enumerate((pairs[:10],pairs[10:]),1):
    out=Image.new("RGB",(960,len(group)*156+42),(22,25,34));d=ImageDraw.Draw(out)
    d.text((16,12),"PHASE A  |  BEFORE / AFTER  |  actual sprite assets",fill=(235,216,179),font=font)
    for row,(name,old,new) in enumerate(group):
        y=42+row*156
        d.rectangle((8,y,951,y+149),fill=(35,39,49))
        d.text((17,y+8),name,fill=(232,226,216),font=font)
        for col,im in enumerate((old,new)):
            img=im.copy();factor=min(2,400/img.width,116/img.height)
            img=img.resize((max(1,int(img.width*factor)),max(1,int(img.height*factor))),Image.Resampling.NEAREST)
            out.paste(img,(42+col*470+(400-img.width)//2,y+24+(116-img.height)//2),img)
    out.save(preview/("objects-%d.png"%page))
print("Phase A: verified dimensions and generated",len(pairs),"before/after entries.")
