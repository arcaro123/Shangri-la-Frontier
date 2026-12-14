"""Convert the five supplied 128-pixel grids into horizontal engine atlases."""
from pathlib import Path
from PIL import Image,ImageDraw
import colorsys,sys,base64,io,math
N={'llanca':13,'petita':13,'magia':9,'escut':9,'bola':13}

def tint(im,role):
    im=im.copy();p=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=p[x,y]
            if not a:continue
            h,s,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
            col=x%128;row=y
            if role=='bola':
                match=.39<h<.62 and s>.11 and v>.32 and col>=78 and row<88
                hue=.015 if h>.48 else .045
            else:
                match=.085<h<.19 and s>.30 and v>.68 and (col>=84 or row<27)
                hue=.55 if role=='magia_gel' else .28
            if match:
                c=colorsys.hsv_to_rgb(hue,max(.38,s),v)
                p[x,y]=tuple(round(k*255) for k in c)+(a,)
    return im

# New pixel-painted fantasy blades for the existing articulated attack poses.
# Each grip follows the source drawing; the character and slash arcs remain.
BLADE_POSES={1:((96,71),(114,69)),2:((87,71),(104,66)),
    3:((49,74),(66,71)),4:((21,59),(15,41)),
    6:((85,70),(104,58)),7:((49,74),(67,71)),
    8:((21,59),(15,41)),9:((96,71),(114,69)),
    10:((87,71),(105,66)),11:((49,74),(67,71))}
def blade_variant(atlas,kind):
    out=atlas.copy()
    for i,(base,tip) in BLADE_POSES.items():
        frame=out.crop((i*128,0,(i+1)*128,128))
        d=ImageDraw.Draw(frame)
        x,y=base;dx,dy=tip[0]-x,tip[1]-y
        length=math.hypot(dx,dy);ux,uy=dx/length,dy/length
        nx,ny=-uy,ux
        L=29 if kind=='espasa' else 31
        if ux>0:L=min(L,(125-x)/ux)
        def pt(t,b):return round(x+ux*t+nx*b),round(y+uy*t+ny*b)
        ink=(23,21,25,255);steel=(153,165,177,255);edge=(225,232,224,255)
        if kind=='espasa':
            d.polygon([pt(0,-3),pt(L-6,-3),pt(L,0),pt(L-6,3),pt(0,3)],fill=steel,outline=ink)
            d.line([pt(1,-2),pt(L-7,-2),pt(L-2,0)],fill=edge,width=1)
            d.line([pt(2,1),pt(L-6,1)],fill=(92,106,120,255),width=1)
            d.line([pt(0,-5),pt(0,5)],fill=(134,102,53,255),width=2)
            d.line([pt(1,-4),pt(1,4)],fill=(218,178,94,255))
        else:
            d.polygon([pt(0,-2),pt(L*.56,-3),pt(L-4,-5),pt(L,-6),pt(L-3,-1),pt(L*.56,2),pt(0,3)],fill=steel,outline=ink)
            d.line([pt(1,-1),pt(L*.56,-2),pt(L-4,-4),pt(L-2,-5)],fill=edge)
            d.line([pt(2,2),pt(L*.56,1),pt(L-4,-1)],fill=(89,108,124,255))
            d.line([pt(0,-4),pt(0,4)],fill=(83,65,58,255),width=2)
            d.point(pt(1,-3),fill=(209,173,104,255))
        out.paste(frame,(i*128,0))
    return out

def bake(game,source):
    src=Path(source);out=Path(game)/'assets/pixel';out.mkdir(parents=True,exist_ok=True)
    bundle=src.parent/'player_sprites.txt';data={}
    if bundle.is_file():
        name=None;buf=[]
        for line in bundle.read_text().splitlines():
            if line.startswith('ASSET '):name=line[6:];buf=[]
            elif line.startswith('END '):
                assert name==line[4:];data[name]=base64.b64decode(''.join(buf),validate=True);name=None
            elif name:buf.append(line.strip())
    missing=[name for name in N if not (src/(name+'.webp')).is_file() and name not in data]
    if missing:
        print('Player authored animations not installed: missing',missing)
        return False
    for name,n in N.items():
        im=Image.open(src/(name+'.webp') if (src/(name+'.webp')).is_file() else io.BytesIO(data[name])).convert('RGBA');cols=im.width//128
        assert im.width%128==0 and im.height%128==0 and cols*(im.height//128)>=n
        atlas=Image.new('RGBA',(128*n,128))
        for i in range(n):
            x=(i%cols)*128;y=(i//cols)*128
            fr=im.crop((x,y,x+128,y+128));assert fr.getbbox(),(name,i)
            atlas.paste(fr,(i*128,0))
        if name=='bola':atlas=tint(atlas,'bola')
        atlas.save(out/f'player_atac_{name}.png')
        if name=='petita':
            for weapon in ('espasa','katana'):
                blade_variant(atlas,weapon).save(out/f'player_atac_{weapon}.png')
        if name=='magia':
            for v in ('magia_gel','magia_veri'):tint(atlas,v).save(out/f'player_atac_{v}.png')
    print('Player animation atlases: 57 original frames, two spell recolours.')
    return True
if __name__=='__main__':bake(sys.argv[1],Path(__file__).with_name('player_sprites'))
