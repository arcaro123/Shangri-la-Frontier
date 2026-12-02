"""Distinct pixel-art silhouettes for the existing 64px weapon atlas."""
from PIL import Image,ImageDraw
from pathlib import Path
import sys,runpy,random
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
data=runpy.run_path(str(root/"deepcells/weapons.py"))
art=data["ART"];path=root/"assets/weapons.png"
sheet=Image.open(path).convert("RGBA")
assert sheet.width%64==0 and sheet.height%64==0
cols=sheet.width//64
assert cols*(sheet.height//64)>20
OL=(25,22,32,255);steel=(130,150,167,255);edge=(224,238,240,255);shade=(72,85,110,255);gold=(192,140,68,255);wood=(110,67,46,255)
def render(key,grip,drawn=False):
    im=Image.new("RGBA",(64,64));d=ImageDraw.Draw(im);x,y=grip
    def poly(pts,c,outline=OL):d.polygon(pts,fill=c,outline=outline)
    def line(pts,c,width=1):d.line(pts,fill=c,width=width)
    def shaft(end,width=4):
        d.rounded_rectangle((max(1,x-5),y-width//2,min(62,end),y+width//2),radius=1,fill=wood,outline=OL)
        line([(x,y-1),(end-1,y-1)],gold)
        for k in range(max(2,x-4),min(end,x+10),3):line([(k,y-2),(k,y+2)],shade)
    def blade(start,end,half,c=steel):
        end=min(end,62);poly([(start,y-half),(end-7,y-half+1),(end,y),(end-7,y+half-1),(start,y+half)],c)
        line([(start+1,y-half+1),(end-8,y-half+1),(end-1,y)],edge)
        line([(start+2,y+half-1),(end-7,y+half-1),(end-1,y)],shade)
        line([(start+3,y),(end-8,y)],shade,1)
    if key in ("espasa","daga","gran","estoc","katana","daga_llancadissa"):
        half={"espasa":5,"daga":4,"gran":10,"estoc":2,"katana":4,"daga_llancadissa":4}[key]
        end={"daga":39,"daga_llancadissa":46}.get(key,62)
        shaft(x+10);blade(x+12,end,half)
        d.rounded_rectangle((x+8,y-half-3,x+12,y+half+3),radius=2,fill=gold,outline=OL)
        if key=="gran":
            line([(x+16,y-3),(54,y-3)],edge,2);line([(x+17,y+3),(52,y+3)],shade,2)
        elif key=="espasa":
            for k in (x+18,x+26,x+35):d.point((k,y+2),fill=(156,89,61,255))
        elif key=="katana":line([(x+13,y+1),(end-5,y+1)],(240,189,174,255))
    elif key=="llanca":
        shaft(51,4);blade(46,62,7);d.rectangle((44,y-3,48,y+3),fill=gold,outline=OL)
    elif key=="destral":
        shaft(56,5);poly([(44,y-3),(42,y-16),(54,y-19),(61,y-13),(61,y+10),(53,y+17),(42,y+13),(46,y+3)],steel)
        line([(55,y-17),(59,y-12),(59,y+10),(53,y+15)],edge,2)
        d.rectangle((46,y-4,51,y+4),fill=gold,outline=OL)
    elif key=="maca":
        shaft(50,5)
        poly([(45,y-12),(51,y-15),(60,y-10),(62,y),(59,y+11),(51,y+14),(44,y+10),(43,y)],steel)
        for a,b in ((46,-9),(54,-11),(56,1),(46,8)):
            poly([(a-3,y+b),(a,y+b-3),(a+3,y+b),(a,y+b+3)],edge)
        line([(45,y+10),(52,y+12),(59,y+8)],shade,2)
    elif key=="guadanya":
        shaft(54,5)
        poly([(49,y),(46,y-13),(36,y-25),(24,y-31),(44,y-30),(58,y-20),(61,y-8),(55,y+1)],steel)
        line([(25,y-30),(43,y-29),(56,y-19),(60,y-8)],edge,2)
        line([(34,y-27),(48,y-17),(52,y-8)],shade,2)
    elif key=="fuet":
        shaft(x+13,5)
        pts=[(x+10,y),(x+18,y-3),(x+29,y-11),(x+39,y-10),(x+48,y+1),(x+42,y+12),(x+32,y+12)]
        line(pts,OL,5);line(pts,(170,105,66,255),3);line(pts,(211,150,93,255))
    elif key=="escut":
        poly([(32,8),(50,16),(52,38),(43,51),(32,58),(21,51),(12,38),(14,16)],shade)
        poly([(32,12),(46,19),(47,37),(39,48),(32,53),(25,48),(17,37),(18,19)],wood,gold)
        for a in range(22,45,6):line([(a,20),(a,44)],(147,93,54,255))
        d.ellipse((25,25,39,39),fill=steel,outline=OL,width=2);d.arc((27,27,37,37),180,290,fill=edge,width=2)
    elif key in ("arc","arc_llarg"):
        h=28 if key=="arc_llarg" else 23
        pts=[(19,32-h),(34,32-h+4),(43,19),(45,32),(43,45),(34,32+h-4),(19,32+h)]
        line(pts,OL,6);line(pts,wood,4);line(pts,gold,2)
        line([(19,32-h),(8 if drawn else 19,32),(19,32+h)],edge)
        d.rectangle((42,27,47,37),fill=shade,outline=OL)
    elif key=="ballesta":
        shaft(54,7)
        pts=[(43,7),(54,17),(58,32),(54,47),(43,57)]
        line(pts,OL,6);line(pts,wood,4);line([(43,7),(24,32),(43,57)],edge)
        blade(43,62,3);d.rectangle((x+8,y-6,x+18,y+6),fill=shade,outline=OL)
    else:
        gem={"bacul_foc":(245,116,48,255),"bacul_gel":(104,217,250,255),"tom_llamps":(255,215,76,255),"bacul_veri":(121,222,102,255)}[key]
        shaft(49,4)
        poly([(42,y-7),(50,y-13),(60,y-8),(62,y),(60,y+8),(50,y+13),(42,y+7)],gold)
        poly([(51,y-9),(58,y-5),(60,y),(56,y+8),(50,y+9),(45,y)],gem)
        poly([(51,y-9),(54,y),(50,y+9),(45,y)],edge)
        for k in range(24,43,6):d.rectangle((k,y-3,k+2,y+3),fill=gold,outline=OL)
    return im

for key,a in art.items():
    i=a["i"];cell=render(key,a["grip"])
    sheet.paste(cell,((i%cols)*64,(i//cols)*64))
    if "drawn" in a:
        i=a["drawn"];sheet.paste(render(key,a["grip"],True),((i%cols)*64,(i//cols)*64))
sheet.save(path)
preview=Image.new("RGB",(7*128,3*144),(19,23,34))
for i,(key,a) in enumerate(art.items()):
    x=(i%7)*128;y=(i//7)*144
    tile=render(key,a["grip"]).resize((116,116),Image.Resampling.NEAREST)
    preview.paste(tile,(x+6,y),tile)
    ImageDraw.Draw(preview).text((x+5,y+119),key,fill=(233,220,192))
preview.save(out/"weapons.png")
print("Redesigned 19 weapons and two drawn bow frames, preserving atlas indexes and grips.")
