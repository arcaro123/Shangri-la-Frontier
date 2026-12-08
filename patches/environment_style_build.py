"""Native-size, locally graded chamber art from the game's actual texture atlas.
No replacement background, upscaled prop, bright line-art or artificial collision.
"""
from pathlib import Path
import math,random,sys
from PIL import Image,ImageChops,ImageDraw,ImageEnhance,ImageFilter,ImageStat
THEMES=("coves","mines","panta","gel","cristall","tron","fortalesa","cripta")
# Geometry is only a mask for the original textured material. No flat-color drawings.
PROFILES={
 "coves":(.61,.76,((0,156),(8,138),(20,121),(28,89),(42,71),(49,39),(62,20),(76,51),(92,59),(101,93),(119,102),(134,133),(151,156))),
 "mines":(.69,.85,((12,156),(12,32),(25,24),(25,14),(137,14),(137,24),(148,32),(148,156),(130,156),(130,43),(30,43),(30,156))),
 "panta":(.55,.73,((0,156),(13,128),(20,108),(16,78),(30,51),(29,27),(44,9),(54,38),(46,63),(63,100),(80,133),(97,111),(102,78),(123,61),(131,23),(145,9),(148,58),(133,92),(140,156))),
 "gel":(.63,.82,((0,156),(12,126),(30,115),(43,81),(56,55),(69,22),(77,63),(91,96),(108,73),(122,104),(130,120),(151,156))),
 "cristall":(.64,.8,((2,156),(15,128),(22,83),(35,101),(49,35),(70,10),(84,43),(86,99),(103,52),(127,82),(137,119),(155,156))),
 "tron":(.58,.8,((8,156),(8,53),(22,40),(22,24),(80,5),(138,24),(138,40),(152,53),(152,156),(137,156),(137,59),(125,43),(80,23),(35,43),(23,59),(23,156))),
 "fortalesa":(.65,.85,((9,156),(9,20),(20,20),(20,10),(40,10),(40,20),(120,20),(120,10),(140,10),(140,20),(151,20),(151,156),(134,156),(134,45),(26,45),(26,156))),
 "cripta":(.55,.72,((8,156),(8,63),(17,43),(37,25),(80,13),(123,25),(143,43),(152,63),(152,156),(137,156),(137,69),(128,51),(110,39),(80,30),(50,39),(32,51),(23,69),(23,156))),
}
PROPS={
 "coves":(("stalagmite",26,152),("boulder",62,156),("moss",91,150),("fern",119,156)),
 "mines":(("beam",23,151),("beam",137,151),("cart",71,153),("ore",111,153),("chain",106,78)),
 "panta":(("vines",43,66),("roots",122,71),("bigshroom",35,153),("fern",68,155),("moss",123,155)),
 "gel":(("icespike",32,155),("rock",90,154),("crystal_big",121,155)),
 "cristall":(("crystal_big",49,153),("crystal",76,151),("crystal_big",112,153),("rock",139,156)),
 "tron":(("banner",80,87),("rubble",25,156),("grave",117,156),("lamp",45,153)),
 "fortalesa":(("banner",48,85),("banner",112,85),("barrel",30,156),("pot",130,156)),
 "cripta":(("roots",36,81),("roots",124,73),("grave",80,156),("pot",38,155),("moss",115,155)),
}
def source(root,theme,name):
    p=root/"terrain_detail"/f"{theme}_{name}.png"
    if not p.exists():p=root/f"decor_{name}.png"
    return Image.open(p).convert("RGBA")
def compose(root,theme,variant):
    strength,prop_strength,shape=PROFILES[theme]
    rng=random.Random(301+THEMES.index(theme)*71+variant)
    atlas=Image.open(root/"terrain_detail"/f"{theme}_atlas.png").convert("RGBA")
    # Sample opaque interior rock tiles, preserving the original native pixels.
    tiles=[]
    # Same fully interior, non-floor cells as terrain_detail.rock_frame.
    # Excluding top tiles avoids false ledges in the background texture.
    for variant_index in range(4):
        i=(80*4+variant_index)*2
        x,y=(i%36)*32,(i//36)*32
        a=atlas.crop((x,y,x+32,y+32))
        if a.getchannel("A").getextrema()[0]==255:tiles.append(a)
    if not tiles:raise ValueError("No opaque rock texture for "+theme)
    background=Image.open(root/"biome_depth"/f"{theme}_far.png").convert("RGB")
    tint=tuple(round(v) for v in ImageStat.Stat(background.resize((32,16))).mean)
    texture=Image.new("RGBA",(160,156))
    for y in range(0,156,32):
        for x in range(0,160,32):
            tile=rng.choice(tiles)
            if rng.randrange(2):tile=tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            texture.paste(tile,(x,y))
    mask=Image.new("L",texture.size);d=ImageDraw.Draw(mask)
    # A thin, irregular edge follows the existing rock; no drawn outline.
    d.polygon([(max(0,min(159,x+rng.choice((-2,0,2)))),max(0,min(155,y))) for x,y in shape],fill=255)
    feather=1.1 if theme in ("mines","fortalesa") else 2.4
    mask=ImageChops.multiply(mask,mask.filter(ImageFilter.GaussianBlur(feather)))
    # Shade texture against the actual background palette, not a generic tint.
    graded=ImageEnhance.Brightness(texture).enhance(strength)
    graded=Image.blend(graded,Image.new("RGBA",texture.size,(*tint,255)),.16)
    graded.putalpha(mask.point(lambda a:round(a*.76)))
    result=graded
    for name,x,y in PROPS[theme]:
        im=source(root,theme,name)
        alpha=im.getchannel("A");im=ImageEnhance.Brightness(im).enhance(prop_strength)
        im=Image.blend(im,Image.new("RGBA",im.size,(*tint,255)),.10)
        im.putalpha(alpha.point(lambda a:round(a*.9)))
        result.alpha_composite(im,(x-im.width//2+(variant-1)*3,y-im.height))
    return result
def bake(root):
    root=Path(root);dest=root/"environment_style";dest.mkdir(exist_ok=True)
    for theme in THEMES:
        for i in range(3):compose(root,theme,i).save(dest/f"{theme}_{i}.png",optimize=True)
    print("M8: 24 native textured compositions; original terrain and biome palettes, no upscaled sprite.")
if __name__=="__main__":bake(sys.argv[1])
