"""Export data and immutable original assets from the fully patched game."""
import os,sys,ast,json,hashlib,shutil
from pathlib import Path
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(root))
import pygame
from arena_reference import configure,REV,SEED,SCRIPT
from deepcells import sprites as SPR,pixel_enemies as PX,player_attack_art as PA,full_enemy_animation as FA
from deepcells.settings import TILE,GRAVITY,MAX_FALL
from deepcells.entities import UNIT
from deepcells.weapons import WEAPONS,ART
from deepcells.classes import CLASSES,CLASS_BY_ID
from deepcells.levels import LEVELS,NEXT
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g,cam=configure();pygame.display.set_mode=old
p=g.player;ox,oy=cam
def jsonval(x):
    if isinstance(x,dict):return {str(k):jsonval(v) for k,v in x.items()}
    if isinstance(x,(tuple,list,set,frozenset)):return [jsonval(v) for v in x]
    if x is None or isinstance(x,(str,int,float,bool)):return x
    return repr(x)
def actor(e,name,art_height):
    return dict(id=str(e.key) if hasattr(e,"key") else "player",name=getattr(e,"name","Espadatxí"),sheet=name,x=e.x-ox,y=e.y-oy,w=e.w,h=e.h,hp=e.hp,maxHp=e.max_hp,dmg=getattr(e,"dmg",0),face=getattr(e,"face",getattr(e,"facing",1)),flying=getattr(e,"flying",False),boss=getattr(e,"boss",False),speed=85 if getattr(e,"boss",False) else 100,artHeight=art_height,cool=getattr(e,"cool",0.),armor=getattr(e,"armor",False),vulnerability=getattr(e,"vuln_mult",1.))
actors=[]
for e in g.enemies:
    name=PX.SPECIES[type(e).__name__];a=actor(e,name,e.h)
    if e.boss:
        col=FA.MATERIAL[type(e).__name__];a["tint"]=(col[0]<<16)|(col[1]<<8)|col[2]
        a["arena"]=[x-ox for x in e.arena];a["idle"]=e.idle_t
    actors.append(a)
# Export the original terrain and backdrop by invoking the actual renderer
# with the actors hidden for this one export only. The native benchmark
# draws its full dynamic world each frame (explicit comparability gap).
enemy_list=g.enemies;boss=g.boss;draw=p.draw;screen=g.screen
g.enemies=[];g.boss=None;p.draw=lambda *a,**kw:None
g.screen=g.world;SPR.set_light_target(g.world)
try:g.draw_world(cam);pygame.image.save(g.world,str(out/"arena.png"))
finally:g.screen=screen;g.enemies=enemy_list;g.boss=boss;p.draw=draw
art={};hashes={}
for name in sorted({"player",*(a["sheet"] for a in actors)}):
    for role in PX.INDEX[name]:
        source=SPR.ASSETS/"pixel"/f"{name}_{role}.png"
        if not source.is_file():continue
        dst=out/source.name;shutil.copyfile(source,dst)
        im=pygame.image.load(str(dst));assert im.get_height()==128 and im.get_width()%128==0,source
        art[source.stem]=im.get_width()//128;hashes[source.name]=hashlib.sha256(dst.read_bytes()).hexdigest()
for name in sorted({PA.clip_name(w) for w in ("espasa","llanca","arc") if PA.clip_name(w)}):
    source=SPR.ASSETS/"pixel"/f"player_atac_{name}.png";assert source.is_file(),source
    dst=out/source.name;shutil.copyfile(source,dst);art[source.stem]=pygame.image.load(str(dst)).get_width()//128;hashes[source.name]=hashlib.sha256(dst.read_bytes()).hexdigest()
# Fail if mandatory authored clips are absent. No substitute art.
for name in ["player_idle","player_run","player_jump","player_roll","player_atac_espasa","player_atac_llanca",*(a["sheet"]+"_attack" for a in actors)]:assert name in art,name
weapons={};weapon_art={}
for wid in ("espasa","llanca","arc"):
    # Export the actual weapon cell and native grip, including the drawn bow.
    path=out/("weapon_"+wid+".png")
    pygame.image.save(SPR.weapon_cell(wid),str(path))
    hashes[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
    weapon_art[wid]=jsonval(ART[wid])
    if ART[wid].get("drawn") is not None:
        path=out/("weapon_"+wid+"_drawn.png")
        pygame.image.save(SPR.strip("weapons.png",64)[ART[wid]["drawn"]],str(path))
        hashes[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
    # Native effective startup/active/recovery, including all installed
    # balancing patches, with a clean class and no permanent upgrades.
    p.weapons=[wid,"arc"];p.atk=None;p.combo_t=0.;p.start_attack(0,g.inp,g)
    assert p.atk and p.atk["id"]==wid
    weapons[wid]=jsonval(dict(p.atk["w"],id=wid,clip=PA.clip_name(wid)))
p.weapons=["espasa","arc"];p.atk=None
grid=["".join(g.room.tile(x+ox//TILE,y+oy//TILE) for x in range(20)) for y in range(12)]
c=CLASS_BY_ID["espadatxi"]
fixture=dict(revision=REV,seed=SEED,tile=TILE,grid=grid,camera=list(cam),width=640,height=360,floor=g.boss.floor_px-oy,player=actor(p,"player",p.SPRITE_H),actors=actors,weapons=weapons,kit=["espasa","arc"],classInfo={k:c.get(k,1.) for k in ("atk_speed","speed","dmg","combo","roll_cd")},gravity=GRAVITY,maxFall=MAX_FALL,unit=UNIT,clips=PX.INDEX,geometry=PX.GEOMETRY,art=art,weaponArt=weapon_art,weaponScale=SPR.WEAPON_SCALE,script=SCRIPT)
(out/"fixture.json").write_text(json.dumps(fixture,ensure_ascii=False))
inventory={}
for path in sorted((root/"deepcells").glob("*.py")):
    data=path.read_bytes();tree=ast.parse(data);inventory[path.name]={"sha256":hashlib.sha256(data).hexdigest(),"lines":len(data.splitlines()),"symbols":[n.name for n in tree.body if isinstance(n,(ast.ClassDef,ast.FunctionDef,ast.AsyncFunctionDef))]}
asset_inventory={}
for path in sorted((root/"assets").rglob("*")):
    if path.is_file():
        asset_inventory[str(path.relative_to(root/"assets"))]={"size":path.stat().st_size,"sha256":hashlib.sha256(path.read_bytes()).hexdigest()}
audit={"revision":REV,"modules":inventory,"weapons":jsonval(WEAPONS),"classes":jsonval(CLASSES),"levels":jsonval(LEVELS),"routes":jsonval(NEXT),"sprite_hashes":hashes,"all_asset_count":len(asset_inventory),"assets":asset_inventory}
audit_dir=out.parents[1]/"phaser-audit"
audit_dir.mkdir(exist_ok=True)
(audit_dir/"audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2))
(audit_dir/"fixture.json").write_text(json.dumps(fixture,ensure_ascii=False))
from native_traces import export_traces
export_traces(g,audit_dir)
# Immutable source evidence for parity reviews; not packaged into preview.
import zipfile
with zipfile.ZipFile(audit_dir/"patched-python-source.zip","w",zipfile.ZIP_DEFLATED) as z:
    for path in sorted((root/"deepcells").glob("*.py")):z.write(path,path.name)
# Native actual initial frame, separate from the static exported terrain.
g.draw();pygame.image.save(g.screen,str(audit_dir/"native-initial.png"))
print("Audited",len(inventory),"patched modules;",len(WEAPONS),"weapons;",len(CLASSES),"classes;",len(LEVELS),"biomes;",len(art),"original sheets")
pygame.quit()
