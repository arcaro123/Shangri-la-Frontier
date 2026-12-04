"""Create new, coherent animated enemy palettes from the existing pixel-art strips."""
from pathlib import Path
import json,sys
from PIL import Image,ImageOps
root=Path(sys.argv[1])/"assets"/"pixel"
index=json.loads((root/"index.json").read_text())
dest=root/"ascension";dest.mkdir(exist_ok=True)
# Three luminance bands preserve fine outlines, midtones and pixel highlights.
palettes=(
 ((12,18,25),(48,112,100),(169,232,193)),
 ((28,17,25),(142,76,45),(255,216,135)),
 ((14,21,41),(62,103,166),(188,225,255)),
 ((26,14,39),(122,57,139),(241,174,237)),
)
count=0
for name,roles in index.items():
    if name=="player":continue
    for role in roles:
        path=root/f"{name}_{role}.png"
        if not path.is_file():continue
        im=Image.open(path).convert("RGBA")
        lum=ImageOps.grayscale(im.convert("RGB"))
        for k,(dark,mid,light) in enumerate(palettes):
            tint=ImageOps.colorize(lum,dark,light,mid=mid,midpoint=112)
            tint=Image.blend(im.convert("RGB"),tint,.72).convert("RGBA")
            tint.putalpha(im.getchannel("A"))
            tint.save(dest/f"{k}_{name}_{role}.png",optimize=True)
            count+=1
assert count>40,count
print("Baked",count,"animated variant strips; original pixel silhouettes and alpha preserved.")
