"""Derive distinct original-resolution material palettes from the existing sprite sheets.
Every animation cell and silhouette is retained; no upscaling or flat halo.
"""
from pathlib import Path
from PIL import Image
import json,sys
def recolor(name,im):
    result=im.copy();pix=result.load()
    # Restrict the color change to material hues; retain shadows and highlights.
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=pix[x,y]
            if not a:continue
            hi=max(r,g,b);lo=min(r,g,b);l=(r*3+g*6+b)//10
            if l<28:continue
            if name=="archer":
                if hi-lo<65 or b<r*.93:
                    q=.65 if hi-lo<26 else .46
                    dest=(l*.79,l*1.04,l*1.12)
                else:continue
            elif name=="knight":
                if hi-lo<64 or b>=r*.92:
                    q=.67;dest=(l*1.18,l*.89,l*.52)
                else:continue
            else:
                if b>r*1.02 or r>b*1.12 and b>g*.83:
                    q=.82;dest=(l*.68,l*1.18,l*.88)
                else:continue
            pix[x,y]=tuple(max(0,min(255,round(v*(1-q)+t*q))) for v,t in zip((r,g,b),dest))+(a,)
    return result
def bake(root):
    root=Path(root);src=root/"pixel";out=root/"exceptional";out.mkdir(exist_ok=True)
    index=json.loads((src/"index.json").read_text())
    for name in ("archer","knight","mage"):
        for role,n in index[name].items():
            im=Image.open(src/f"{name}_{role}.png").convert("RGBA")
            new=recolor(name,im)
            assert im.size==new.size and im.getchannel("A").tobytes()==new.getchannel("A").tobytes()
            assert im.tobytes()!=new.tobytes(),(name,role)
            new.save(out/f"{name}_{role}.png",optimize=True)
    print("N3: original-resolution variant strips, unchanged alpha and frame layout.")
if __name__=="__main__":bake(sys.argv[1])
