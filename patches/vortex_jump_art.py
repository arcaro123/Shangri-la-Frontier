"""VORTEX: five new articulated descent poses with original pixel textures.
Each limb is isolated and mapped separately; the original upper-body art
and tabard are retained. The complete sprite is never stretched or rotated.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import sys

# Explicit source masks and joint locations from the supplied apex frame.
PARTS=(
 ([(65,58),(72,57),(80,62),(84,69),(82,75),(75,76),(69,71),(65,66)],(69,60),(77,71)),
 ([(72,70),(77,71),(75,76),(70,78),(70,85),(71,89),(67,91),(63,88),(61,81),(60,75),(64,71)],(73,72),(66,85)),
 ([(45,58),(53,57),(55,64),(48,72),(43,76),(37,75),(34,71),(38,65)],(49,60),(40,72)),
 ([(36,68),(42,71),(43,76),(37,79),(35,85),(33,90),(29,92),(25,89),(24,84),(26,77),(30,73)],(39,72),(30,87)),
)
# Far hip/knee/ankle followed by near hip/knee/ankle. The two
# legs follow independent trajectories, rather than a whole-image transform.
POSES=(
 ((69,60),(78,73),(68,86),(49,61),(40,74),(32,89)),
 ((69,61),(79,76),(72,89),(49,62),(43,76),(37,93)),
 ((69,62),(78,77),(76,92),(50,63),(47,79),(42,97)),
 ((69,63),(77,79),(79,96),(51,63),(50,81),(47,100)),
 ((69,64),(76,81),(81,99),(52,64),(53,82),(52,103)),
)
def masked(src,poly):
    mask=Image.new('L',(128,128))
    ImageDraw.Draw(mask).polygon(poly,fill=255)
    im=Image.new('RGBA',(128,128));im.paste(src,(0,0),mask)
    return im

def place(im,a,b,c,d):
    sx,sy=b[0]-a[0],b[1]-a[1]
    tx,ty=d[0]-c[0],d[1]-c[1]
    den=tx*tx+ty*ty
    u=(sx*tx+sy*ty)/den;v=(sy*tx-sx*ty)/den
    return im.transform((128,128),Image.Transform.AFFINE,
        (u,-v,a[0]-u*c[0]+v*c[1],v,u,a[1]-v*c[0]-u*c[1]),
        Image.Resampling.NEAREST)

def bake(path):
    path=Path(path);atlas=Image.open(path).convert('RGBA')
    assert atlas.size==(1664,128)
    original=atlas.copy();source=original.crop((7*128,0,8*128,128))
    parts=[(masked(source,poly),a,b) for poly,a,b in PARTS]
    for i,j in enumerate(POSES,8):
        src=original.crop((i*128,0,(i+1)*128,128))
        pose=Image.new('RGBA',(128,128))
        for (im,a,b),c,d in zip(parts,(j[0],j[1],j[3],j[4]),(j[1],j[2],j[4],j[5])):
            pose.alpha_composite(place(im,a,b,c,d))
        pose.alpha_composite(src.crop((0,0,128,64)),(0,0))
        cloth=masked(src,[(56,58),(69,59),(70,68),(65,72),(56,77),(48,75),(53,69)])
        pose.alpha_composite(cloth)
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

def bake_wordmark(path):
    """Replace the original raster brand, retaining its ornamental border.
    title_art.png is independent and remains byte-for-byte unchanged."""
    from PIL import ImageFont
    path=Path(path)
    im=Image.open(path).convert("RGBA")
    assert im.size==(880,124),im.size
    border_top=im.crop((0,0,880,30)).tobytes()
    border_bottom=im.crop((0,96,880,124)).tobytes()
    # The obsolete lettering occupies the central strip only.
    im.paste((0,0,0,0),(0,30,880,96))
    font=ImageFont.truetype("DejaVuSerif-Bold.ttf",77)
    d=ImageDraw.Draw(im)
    label="VORTEX"
    box=d.textbbox((0,0),label,font=font,stroke_width=0)
    x=round((880-(box[2]-box[0]))/2-box[0])
    y=round((120-(box[3]-box[1]))/2-box[1])
    d.text((x,y+4),label,font=font,fill=(32,22,32,255),stroke_width=5,stroke_fill=(32,22,32,255))
    d.text((x,y),label,font=font,fill=(249,226,176,255),stroke_width=3,stroke_fill=(109,74,60,255))
    d.text((x,y),label,font=font,fill=(249,226,176,255),stroke_width=1,stroke_fill=(185,141,93,255))
    assert im.crop((0,0,880,30)).tobytes()==border_top
    assert im.crop((0,96,880,124)).tobytes()==border_bottom
    assert im.crop((0,30,180,96)).getbbox() is None
    assert im.crop((700,30,880,96)).getbbox() is None
    im.save(path)
    print("VORTEX: replaced legacy raster wordmark, preserved original ornaments and background.")

if __name__=='__main__':
    root=Path(sys.argv[1])/'assets/pixel'
    bake(root/'player_jump.png')
    bake_idle(root/'player_idle.png')
    bake_wordmark(root.parent/'ui/wordmark.png')
