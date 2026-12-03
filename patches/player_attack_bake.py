"""Convert the five supplied 128-pixel grids into horizontal engine atlases."""
from pathlib import Path
from PIL import Image
import colorsys,sys,base64,io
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
        if name=='magia':
            for v in ('magia_gel','magia_veri'):tint(atlas,v).save(out/f'player_atac_{v}.png')
    print('Player animation atlases: 57 original frames, two spell recolours.')
    return True
if __name__=='__main__':bake(sys.argv[1],Path(__file__).with_name('player_sprites'))
