"""Export data and immutable original assets from the fully patched game."""
import os,sys,ast,json,hashlib,shutil
from pathlib import Path
os.environ["SDL_VIDEODRIVER"]="dummy";os.environ["SDL_AUDIODRIVER"]="dummy"
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(root))
import pygame
from arena_reference import configure,REV,SEED,SCRIPT
from deepcells import sprites as SPR,pixel_enemies as PX,player_attack_art as PA,full_enemy_animation as FA,ui_polish
from deepcells.settings import TILE,GRAVITY,MAX_FALL
from deepcells.entities import UNIT
from deepcells.weapons import WEAPONS,ART,SKILLS
from deepcells import ascension,combat_polish,progression,weapon_mastery,vortex_gear,vortex_legends
from deepcells.classes import CLASSES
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
    return dict(cells=getattr(e,"cells",0),id=str(e.key) if hasattr(e,"key") else "player",name=getattr(e,"name","Espadatxí"),sheet=name,x=e.x-ox,y=e.y-oy,w=e.w,h=e.h,hp=e.hp,maxHp=e.max_hp,dmg=getattr(e,"dmg",0),face=getattr(e,"face",getattr(e,"facing",1)),flying=getattr(e,"flying",False),boss=getattr(e,"boss",False),category=getattr(e,'cat','normal'),speed=85 if getattr(e,"boss",False) else 100,artHeight=art_height,cool=getattr(e,"cool",0.),armor=getattr(e,"armor",False),vulnerability=getattr(e,"vuln_mult",1.),contact=getattr(e,"contact",0.),initialTime=getattr(e,"t",0.),patrolDir=getattr(e,"dirx",1),ground=e.on_ground,stepUp=getattr(e,"step_up",False),home=[getattr(e,"home",(e.cx,e.cy))[0]-ox,getattr(e,"home",(e.cx,e.cy))[1]-oy])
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
original_apply=g.apply_lighting;original_glow=SPR.glow;original_strip=SPR.strip
from deepcells import biome_living
original_air=biome_living.air
theme=g.room.theme_at(int((ox+320)//TILE),int((oy+180)//TILE))
style=biome_living.STYLE.get(theme)
ambient=dict(theme=theme,kind=style[2],color=list(style[3])) if style else None
pygame.image.save(pygame.transform.smoothscale(SPR.load('vignette.png'),(640,360)),str(out/'vignette.png'))
# Preserve the original four torch cells separately; exclude only their
# baked sprites from the backdrop, not their static environmental light.
torch_cells=original_strip('torch.png',20)
assert len(torch_cells)>=4
th=torch_cells[0].get_height()
torch_sheet=pygame.Surface((80,th),pygame.SRCALPHA)
for i in range(4):torch_sheet.blit(torch_cells[i],(i*20,0))
pygame.image.save(torch_sheet,str(out/'torch.png'))
blank_torches=[pygame.Surface(c.get_size(),pygame.SRCALPHA) for c in torch_cells]
def capture_strip(name,frame_w):
    if name=='torch.png' and frame_w==20:return blank_torches
    return original_strip(name,frame_w)
torches=[dict(x=tx*TILE+6-ox,y=ty*TILE-oy,phase=tx%4) for tx,ty in g.room.torches if -40<tx*TILE+6-ox<660 and -50<ty*TILE-oy<380]
# Export the original unmultiplied background and low-detail static
# illumination separately. Suppress only the moving player's glow so
# it can be drawn dynamically in the new renderer, never baked twice.
def capture_glow(s,x,y,col,radius,strength=1.):
    if s is g.world and tuple(col)==(84,76,58) and radius==160 and abs(x-(p.cx-ox))<.01 and abs(y-(p.cy-oy))<.01:return
    return original_glow(s,x,y,col,radius,strength)
from deepcells import environment_lighting as N9
light_base={}
def capture_lighting(cam,theme):
    pygame.image.save(g.screen,str(out/"arena.png"))
    g.boss=boss
    old_ambient=N9.ambient
    old_cur=list(g.amb_cur)
    old_screen=g.screen
    try:
        light_base.update(initial=old_cur,target=list(old_ambient(g,theme)))
        # Save native lamp contributions without a baked-in ambient RGB.
        # The original low-detail renderer is the source of the mask.
        lights=SPR.pop_lights()
        g.amb_cur[:]=[0.,0.,0.]
        N9.ambient=lambda *_:(0,0,0)
        g.screen=old_screen.copy()
        N9.apply(g,cam,theme,lights)
        pygame.image.save(g._small_lightmap,str(out/"static-light.png"))
    finally:
        N9.ambient=old_ambient
        g.amb_cur[:]=old_cur
        g.screen=old_screen
        g.boss=None
g.enemies=[];g.boss=None;p.draw=lambda *a,**kw:None
SPR._web_low_detail=g._web_low_detail
g.screen=g.world;g.apply_lighting=capture_lighting;SPR.glow=capture_glow;SPR.strip=capture_strip;biome_living.air=lambda *args:None;SPR.set_light_target(g.world)
try:
    g.draw_world(cam)
    # Flying guardians need solid footing for the entire dive. Bake a
    # second training chamber from the same world, without one-way ledges.
    motion_out=out/'motion'
    motion_out.mkdir(exist_ok=True)
    old_grid=g.room.grid
    g.room.grid=[list(row) for row in old_grid]
    try:
        g.chunks.clear()
        for row in range(12):
            for col in range(20):
                g.room.grid[oy//TILE+row][ox//TILE+col]='#' if row>=9 else '.'
        def chamber_light(*args):
            pygame.image.save(g.screen,str(motion_out/'chamber.png'))
            SPR.pop_lights()
        g.apply_lighting=chamber_light
        g.draw_world(cam)
    finally:
        g.chunks.clear()
        g.room.grid=old_grid
    from deepcells import boss_art
    for phase in (1,2,3):
        pygame.image.save(boss_art.monument(phase),str(motion_out/f'monument_{phase}.png'))
finally:
    g.screen=screen;g.enemies=enemy_list;g.boss=boss;p.draw=draw
    g.apply_lighting=original_apply;SPR.glow=original_glow;SPR.strip=original_strip;biome_living.air=original_air
# Original SPR.glow quantization and color math, exported as immutable
# reusable masks. The low detail native field has scale 1/4.
light=g._small_lightmap.get_size()
assert light==(160,90),light
def glow_mask(name,size,radius,strength,color):
    im=pygame.Surface((size,size));im.fill((0,0,0))
    original_glow(im,size/2,size/2,color,radius,strength)
    pygame.image.save(im,str(out/(name+".png")))
glow_mask("player-direct",320,160,.55,(84,76,58))
glow_mask("player-field",96,160*1.15*.25,min(1.,.55*1.8),(84,76,58))
# Representative native weapon flash, separate from the authored sprites.
glow_mask("impact-direct",80,40,.9,(225,225,240))
glow_mask("impact-field",32,40*1.15*.25,1.,(225,225,240))
# Enemy.hp_bar's warning is below the 28px threshold for the light field.
glow_mask("warning-direct",48,24,.6,(255,200,60))
glow_mask("wave-direct",80,40,.8,(255,150,90))
glow_mask("wave-field",32,40*1.15*.25,1.,(255,150,90))
art={};hashes={name:hashlib.sha256((out/name).read_bytes()).hexdigest() for name in ("arena.png","static-light.png","player-direct.png","player-field.png","impact-direct.png","impact-field.png","warning-direct.png","wave-direct.png","wave-field.png","torch.png","vignette.png")}
for name in sorted({"player",*(a["sheet"] for a in actors)}):
    for role in PX.INDEX[name]:
        source=SPR.ASSETS/"pixel"/f"{name}_{role}.png"
        if not source.is_file():continue
        dst=out/source.name;shutil.copyfile(source,dst)
        im=pygame.image.load(str(dst));assert im.get_height()==128 and im.get_width()%128==0,source
        art[source.stem]=im.get_width()//128;hashes[source.name]=hashlib.sha256(dst.read_bytes()).hexdigest()
for name in sorted({PA.clip_name(w) for w in WEAPONS if PA.clip_name(w)}):
    source=SPR.ASSETS/"pixel"/f"player_atac_{name}.png";assert source.is_file(),source
    dst=out/source.name;shutil.copyfile(source,dst);art[source.stem]=pygame.image.load(str(dst)).get_width()//128;hashes[source.name]=hashlib.sha256(dst.read_bytes()).hexdigest()
# The social clip is outside the combat index in the original game.
social=SPR.ASSETS/'pixel/player_social.png'
assert pygame.image.load(str(social)).get_size()==(128*8,128)
shutil.copyfile(social,out/social.name)
art[social.stem]=8
hashes[social.name]=hashlib.sha256(social.read_bytes()).hexdigest()
from motion_library import export_library
export_library(out,hashes,art)
for name in ['chamber','monument_1','monument_2','monument_3']:
    path=motion_out/(name+'.png')
    hashes['motion/'+path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
# Fail if mandatory authored clips are absent. No substitute art.
for name in ["player_idle","player_run","player_jump","player_roll","player_atac_espasa","player_atac_llanca",*(a["sheet"]+"_attack" for a in actors)]:assert name in art,name
portrait=out/'hud-portrait.png'
pygame.image.save(ui_polish.portrait(),str(portrait))
hashes[portrait.name]=hashlib.sha256(portrait.read_bytes()).hexdigest()
weapons={};weapon_art={}
for wid in WEAPONS:
    icon_path=out/('hud-weapon_'+wid+'.png')
    pygame.image.save(SPR.weapon_icon(wid,36,[]),str(icon_path))
    hashes[icon_path.name]=hashlib.sha256(icon_path.read_bytes()).hexdigest()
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
# Class data always comes from the prepared native build. Preserve the custom
# sword/bow script independently of the swordsman's normal starting loadout.
classes={row["id"]:dict({"atk_speed":1.,"speed":1.,"dmg":1.,"combo":1.,"roll_cd":1.},**jsonval(row))
         for row in CLASSES}
for row in classes.values():
    assert all(w in weapons for w in row["weapons"]) and all(k in SKILLS for k in row["skills"])
c=classes["espadatxi"]
# Preserve the actual sound catalogue, native priorities, gains and limits.
from deepcells import sound as SND, browser_audio
audio_events={}
audio_durations={}
for name in SND.EVENTS:
    variants=[]
    for suffix in ("","_2","_3") if name!="roll" else ("",):
        path=SPR.ASSETS/"audio"/(name+suffix+".ogg")
        if not path.is_file():continue
        rel="sound/"+path.name;dst=out/rel;dst.parent.mkdir(exist_ok=True)
        shutil.copyfile(path,dst);hashes[rel]=hashlib.sha256(dst.read_bytes()).hexdigest()
        variants.append(rel)
        audio_durations[rel]=browser_audio.DURATIONS["audio/"+path.name]
    assert variants,name
    group=SND.EVENT_GROUP[name]
    audio_events[name]=dict(clips=variants,group=group,gain=g.opts["vol"]*(.40 if name=="roll" else SND.GAIN[group]),cooldown=SND.COOLDOWNS.get(name,.18),gap=SND.GROUP_GAP[group],priority=SND.PRIORITY.get(name,1))
music={}
shutil.copyfile(SPR.ASSETS/"audio/story_ambient.ogg",out/"sound/story_ambient.ogg")
for name in ("title_art","ui/wordmark","ui/menu_rest","ui/menu_selected"):
    shutil.copyfile(SPR.ASSETS/(name+".png"),out/(name.split("/")[-1]+".png"))
for name in sorted(p.stem for p in (SPR.ASSETS/"music").glob("*.ogg")):
    path=SPR.ASSETS/"music"/(name+".ogg")
    rel="sound/music_"+name+".ogg";dst=out/rel
    shutil.copyfile(path,dst);hashes[rel]=hashlib.sha256(dst.read_bytes()).hexdigest()
    music[name]=rel
audio=dict(events=audio_events,durations=audio_durations,music=music,musicGain=g.opts["music"]*SND.MUSIC_GAIN)
# Combat properties are read after the native patches have been installed.
rules=dict(floors={w:combat_polish.FLOORS[combat_polish.FAMILIES[w]] for w in weapons},
           incomingDamage=[[ascension.factors(tier,act2)[0] for tier in range(5)] for act2 in (False,True)],
           masteryXp=weapon_mastery.XP,signatures=weapon_mastery.SIGNATURES,
           legends=vortex_legends.SPECS,affixes=vortex_gear.AFFIXES,
           engravings={book:[node.effect for node in progression.nodes(book)] for book in [*weapons,"paths"]})
assert set(weapons)==set(rules['legends'])==set(rules['signatures'])
fixture=dict(rules=rules,lightBase=light_base,ambient=ambient,torchHeight=th,torches=torches,initialTime=g.real_t,lightSize=list(light),audio=audio,revision=REV,seed=SEED,tile=TILE,grid=grid,camera=list(cam),width=640,height=360,floor=g.boss.floor_px-oy,player=actor(p,"player",p.SPRITE_H),actors=actors,weapons=weapons,kit=["espasa","arc"],classInfo=c,classes=classes,skills=jsonval(SKILLS),gravity=GRAVITY,maxFall=MAX_FALL,unit=UNIT,clips={**PX.INDEX,"player":{**PX.INDEX["player"],"social":8}},geometry=PX.GEOMETRY,art=art,weaponArt=weapon_art,weaponScale=SPR.WEAPON_SCALE,script=SCRIPT)
from enemy_roster import export_roster
fixture["roster"]=export_roster(g,actor,cam)
from boss_roster import export_bosses
from deepcells import boss_motion
fixture["bosses"]=export_bosses(g,actor,cam)
for key in boss_motion.CELL:
    fixture["clips"][key]={role:boss_motion.N for role in boss_motion.ROLES}
from deepcells import exceptional_enemies
fixture["variants"]={"rare":{k:data[0] for k,data in exceptional_enemies.SPECS.items()},"ascension":list(ascension.NAMES)}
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
from difficulty_traces import export_difficulty
fixture["difficultyRules"]=export_difficulty(audit_dir)
(out/"fixture.json").write_text(json.dumps(fixture,ensure_ascii=False))
(audit_dir/"audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2))
(audit_dir/"fixture.json").write_text(json.dumps(fixture,ensure_ascii=False))
# Compare the actual native low-detail ambient renderer, not a second
# Python implementation of the TypeScript equations.
samples=[]
original_rect,original_line=pygame.draw.rect,pygame.draw.line
old_screen,old_time=g.screen,g.real_t
commands=[]
def draw_rect(surface,color,rect,*args,**kwargs):
    commands.append(dict(kind="rect",color=list(color)[:3],rect=list(rect)))
def draw_line(surface,color,start,end,*args,**kwargs):
    commands.append(dict(kind="line",color=list(color)[:3],start=list(start),end=list(end)))
try:
    g.screen=pygame.Surface((640,360))
    pygame.draw.rect=draw_rect;pygame.draw.line=draw_line
    for step in (0,1,15,30,60,90,120,180,240,360,480,600):
        g.real_t=fixture["initialTime"]+step/60
        commands.clear()
        biome_living.air(g,cam,theme)
        samples.append(dict(time=g.real_t,commands=list(commands)))
finally:
    pygame.draw.rect=original_rect;pygame.draw.line=original_line
    g.screen=old_screen;g.real_t=old_time
(audit_dir/"ambient-traces.json").write_text(json.dumps(samples))
print("Native ambient differential:",len(samples),"samples;",sum(len(s["commands"]) for s in samples),"draw commands")
from player_art_traces import export_player_art
from creature_traces import export_creatures
from guardian_traces import export_guardians
export_player_art(g,audit_dir)
export_creatures(g,audit_dir)
export_guardians(g,audit_dir)
from heavy_traces import export_heavy
export_heavy(g,audit_dir)
from defender_traces import export_defenders
from jumper_traces import export_jumpers
export_defenders(g,audit_dir)
export_jumpers(g,audit_dir)
from special_traces import export_special
export_special(g,audit_dir)
from boss_roster import export_openings
export_openings(g,audit_dir)
from native_traces import export_traces
export_traces(g,audit_dir)
# Immutable source evidence for parity reviews; not packaged into preview.
import zipfile
with zipfile.ZipFile(audit_dir/"patched-python-source.zip","w",zipfile.ZIP_DEFLATED) as z:
    for path in sorted((root/"deepcells").glob("*.py")):z.write(path,path.name)
# Native actual initial frame, separate from the static exported terrain.
g.draw();pygame.image.save(g.screen,str(audit_dir/"native-initial.png"))
print("Audited",len(inventory),"patched modules;",len(WEAPONS),"weapons;",len(CLASSES),"classes;",len(LEVELS),"biomes;",len(art),"original sheets")
from audio_traces import export_audio_traces
export_audio_traces(audit_dir)
from world_export import export_worlds
from world_art import export_landscapes
from world_objects import export_objects
export_worlds(g,out,audit_dir)
export_landscapes(g,out)
export_objects(g,out)
from home_export import export_home
export_home(g,root,out)
from save_samples import samples
samples(audit_dir)
pygame.quit()

from combat_traces import export_combat_traces
export_combat_traces(audit_dir)

from modifier_traces import export_modifier_traces
export_modifier_traces(audit_dir)
