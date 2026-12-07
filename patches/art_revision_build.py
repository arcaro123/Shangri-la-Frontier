"""Recompose existing game art at native resolution, never magnify hand-drawn props."""
from pathlib import Path
import sys
from PIL import Image,ImageDraw,ImageEnhance

KINDS=("map","hall","archive","garden","guard")
THRESHOLDS={"map":1,"hall":2,"archive":2,"garden":1,"guard":3}
# Coordinates are within original 404x240 sanctuary panels, feet aligned to furniture/floor.
EXTRAS={
 "map":{"share":(("pot",91,236),("lantern",231,166)),"preserve":(("crate",91,236),("pot",231,236))},
 "hall":{"share":(("pot",123,236),("fern",291,236)),"preserve":(("crate",123,236),("lantern",293,181))},
 "archive":{"share":(("pot",180,236),("fern",212,236)),"preserve":(("crate",180,236),("lantern",208,179))},
 "garden":{"share":(("fern",69,236),("flower",89,236)),"preserve":(("pot",69,236),("fern",89,236))},
 "guard":{"share":(("lamp",102,236),("barrel",287,236)),"preserve":(("crate",102,236),("lantern",287,182))},
}
SITE_SOURCE={"routes":"map","glasshouse":"garden","observatory":"compass","tides":"archive"}
SITE_EXTRAS={
 "routes":(("rubble",24,157),("lamp",47,157),("crate",243,157),("lantern",252,71)),
 "glasshouse":(("vines",24,60),("fern",26,157),("flower",52,157),("moss",255,157),("vines",265,51)),
 "observatory":(("crystal_big",35,157),("crystal",252,157),("rubble",54,157),("crystal",233,157)),
 "tides":(("puddle",68,159),("puddle",208,159),("moss",23,157),("rubble",258,157)),
}
# Retain different silhouettes without large opaque, rectangular edges.
SILHOUETTES={
 "routes":((0,160),(0,106),(12,106),(12,55),(36,55),(36,25),(68,25),(68,9),(220,9),(220,25),(252,25),(252,55),(276,55),(276,106),(287,106),(287,160)),
 "glasshouse":((0,160),(0,119),(12,119),(12,76),(28,76),(28,41),(48,41),(48,21),(76,21),(76,6),(211,6),(211,21),(239,21),(239,41),(260,41),(260,76),(276,76),(276,119),(287,119),(287,160)),
 "observatory":((0,160),(0,122),(16,122),(16,81),(31,81),(31,52),(52,52),(52,30),(81,30),(81,8),(207,8),(207,30),(236,30),(236,52),(257,52),(257,81),(272,81),(272,122),(287,122),(287,160)),
 "tides":((0,160),(0,104),(9,104),(9,42),(36,42),(36,18),(72,18),(72,8),(216,8),(216,18),(252,18),(252,42),(279,42),(279,104),(287,104),(287,160)),
}
def compose(root,out):
    root=Path(root);out=Path(out);out.mkdir(parents=True,exist_ok=True)
    def original(kind,stage):return Image.open(root/'sanctuary'/f'{kind}_{stage}.png').convert('RGBA')
    def prop(im,name,x,bottom,brightness=.85):
        a=Image.open(root/f'decor_{name}.png').convert('RGBA');a=a.crop(a.getbbox())
        # Original pixels and proportions; trim alpha only, never enlarge.
        alpha=a.getchannel('A');a=ImageEnhance.Brightness(a).enhance(brightness);a.putalpha(alpha)
        im.alpha_composite(a,(x-a.width//2,bottom-a.height))
    for kind in KINDS:
        for stage in range(THRESHOLDS[kind],4):
            for choice in ('share','preserve'):
                im=original(kind,stage)
                for name,x,y in EXTRAS[kind][choice]:prop(im,name,x,y)
                im.save(out/f'hub_{kind}_{stage}_{choice}.png')
    for kind,source in SITE_SOURCE.items():
        for restored in (False,True):
            # Native-size crop from the original artist-made alcove. No resizing.
            im=original(source,3 if restored else 2).crop((58,80,346,240))
            mask=Image.new('L',im.size);ImageDraw.Draw(mask).polygon(SILHOUETTES[kind],fill=255)
            # Feather only the outer 3 pixels of the clipped silhouette.
            from PIL import ImageFilter,ImageChops
            mask=ImageChops.multiply(mask,mask.filter(ImageFilter.GaussianBlur(2)))
            im.putalpha(ImageChops.multiply(im.getchannel('A'),mask))
            # Slightly recess the original wall to preserve the foreground depth.
            alpha=im.getchannel('A');im=ImageEnhance.Brightness(im).enhance(.88 if restored else .72);im.putalpha(alpha)
            for name,x,y in SITE_EXTRAS[kind]:prop(im,name,x,y,.95 if restored else .7)
            im.save(out/f'site_{kind}_{int(restored)}.png')
if __name__=='__main__':
    root=Path(sys.argv[1]);compose(root,root/'art_revision')
    print('Art revision: native sanctuary panels and eight landmark variants composed from existing assets.')
