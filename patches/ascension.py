"""The second act, installed after the existing game patches.

Use the engine's expedition_state and atomic browser persistence; never replace saves.
The new enemies are animated palette variants of the original authored creatures.
"""
import math
from functools import lru_cache

import pygame

from . import memories, progression as pg, pixel_enemies as px, sprites as SPR
from . import boss_motion, release_polish as RP
from .entities import Enemy, Player
from .levels import LEVELS, NEXT
from .settings import KEYS

KEY = "ascension_v1"
NAMES = ("Errant de la Fractura", "Caçador del Llindar", "Guardià de Cristall", "Arcont de l’Abisme")
GIFTS = ("Instint del Caminant", "Pell de Cristall", "Alè de la Muntanya", "Voluntat del Llegat")
COLORS = ((126,224,190),(239,174,88),(146,203,255),(223,132,235))
GOLD = (246,215,156)
RITE_CAP = 3
DAMAGE = (1.,1.09,1.18,1.26,1.35)
HEALTH = (1.,1.05,1.09,1.14,1.18)

def world(g):
    return hasattr(g,"expedition_state") and not getattr(g,"in_hub",True) and not getattr(g,"in_sanct",True)

def record(g):
    return g.meta.setdefault("longquest",{})

def state(g):
    return g.expedition_state.setdefault(KEY,{})

def second(g):
    return state(g).get("phase") == "return"

def depth(g):
    n=getattr(g,"level_no",-1)
    return min(4,max(0,int(LEVELS[n].get("tier",0)))) if 0<=n<len(LEVELS) else 0

def factors(tier, act2=False):
    tier=min(4,max(0,int(tier)))
    return (DAMAGE[tier]*(1.08+.035*tier if act2 else 1),
            HEALTH[tier]*(1.10+.035*tier if act2 else 1))

def scale_enemy(e,g):
    if not world(g) or getattr(e,"_asc_scaled",False) or e.dead:return
    e._asc_scaled=True
    _,hp=factors(depth(g),second(g))
    e.hp*=hp;e.max_hp*=hp

def mark_variant(e,kind):
    if getattr(e,"_asc_kind",None) is not None:return
    e._asc_kind=kind
    e.name=NAMES[kind]
    e._asc_ward=0.
    e._asc_regen=e.max_hp*.24
    e._asc_vuln=e.vuln_mult
    e.cells+=3+kind*2

def variants(g):
    if not second(g):return
    tier=min(depth(g),3)
    eligible=[e for e in g.enemies if not e.boss and not e.flying
              and px.SPECIES.get(type(e).__name__) in px.INDEX
              and isinstance(e.key,tuple) and len(e.key)==2 and isinstance(e.key[1],int)]
    selected=[e for e in eligible if (e.key[1]+g.level_no)%4==0]
    if eligible and not selected:selected=eligible[:1]
    for i,e in enumerate(selected):
        kind=tier if i==0 else (i-1)%(tier+1)
        mark_variant(e,kind)

def final_refuge(g):
    return getattr(g,"in_sanct",False) and any(LEVELS[n]["final"] for n in NEXT.get(g.level_no,()))

def rank(g,n):
    legacy=int("path:"+str(n) in g.blessings)
    return min(RITE_CAP,legacy+sum("asc:rite:%d:%d"%(n,i) in g.blessings for i in range(1,RITE_CAP+1)))

def rite_label(g,n):
    if rank(g,n)>=RITE_CAP or (n==3 and g.player.max_flasks>=5):return "AL MÀXIM"
    return "%d/%d · %d cel·les"%(rank(g,n),RITE_CAP, g.upgrade_cost(n))

def rite(g,n):
    p=g.player;r=rank(g,n)
    if n not in (1,2,3) or g.in_hub:return "El ritu només es pot fer durant una expedició."
    if r>=RITE_CAP or (n==3 and p.max_flasks>=5):return "Millora al màxim."
    cost=g.upgrade_cost(n)
    if p.cells<cost:return "No tens prou cel·les."
    p.cells-=cost
    g.blessings.add("asc:rite:%d:%d"%(n,r+1))
    if n==1:p.max_hp+=20;p.hp=float(p.max_hp)
    elif n==2:p.dmg_lvl+=1
    else:p.max_flasks+=1;p.flasks=p.max_flasks
    g.save()
    return "Millora adquirida: %d/%d."%(r+1,RITE_CAP)

def prepare(g):
    """Offer the actual tree's initial nodes, not a second incompatible tree."""
    if not final_refuge(g) or second(g) or state(g).get("prepared"):return False
    state(g)["prepared"]=True
    meta=record(g)
    if not isinstance(meta.get("ascension_training_books"),list):
        meta["ascension_training_books"]=["paths"]
        for wid in dict.fromkeys(g.player.weapons):
            meta["ascension_training_books"].append(wid)
            g.unlock(wid)
            g.meta["mastery"][wid]=max(g.meta["mastery"].get(wid,0),max(n.xp for n in pg.nodes(wid)))
    p=g.player
    for key in ("brut","tact","surv"):
        missing=max(0,3-getattr(p,key,0))
        setattr(p,key,getattr(p,key,0)+missing)
        if key=="surv":p.max_hp+=12*missing
    p.hp=float(p.max_hp)
    g.save_meta();g.save()
    g.show_msg("Preparació final: gravats inicials i ritus disponibles sense cost.",6)
    return True

def apply_gifts(g):
    if not second(g):return
    p=g.player
    earned=state(g).setdefault("gifts",[])
    applied=getattr(p,"_asc_applied",set())
    for i in earned:
        if i in applied:continue
        if i==0:p.speed_mult*=1.08;p.roll_cd_mult*=.85
        elif i==1:p.reduction=min(.65,p.reduction+.10)
        elif i==2:p.skill_cd_mult*=.80
        elif i==3:p.heal_pct=min(.90,p.heal_pct+.10)
        applied.add(i)
    p._asc_applied=applied

def unlock_gifts(g):
    if not second(g):return
    earned=state(g).setdefault("gifts",[])
    new=[i for i in range(min(depth(g),3)+1) if i not in earned]
    earned.extend(new);apply_gifts(g)
    if new:
        g.show_msg("Nou do · "+" / ".join(GIFTS[i] for i in new),6)
        g.save()

def begin_fall(g):
    if second(g) or record(g).get("ascension_complete"):return
    state(g)["phase"]="pending"
    g.player.hidden=False
    g.save()
    g.win_t=0.;g.mode="ascension_fall";g._asc_time=0.;g.iris=None
    g.sfx.play("boss")

def restart(g):
    """Keep the live player and all permanent upgrades. Only regenerate the world."""
    if state(g).get("phase")!="pending":return
    st=state(g);st["phase"]="return";st["gifts"]=[];st["guard_cd"]=0.
    st.pop("prepared",None)  # Training is a first-act benefit, not unlimited second-act upgrades.
    # A new seed invalidates all room-specific expedition data.
    g.expedition_state={KEY:st}
    g.seed=(int(g.seed)*48271+17)%999983+1
    for key in ("killed","collected","bosses","cursed_opened","growth_used"):
        getattr(g,key).clear()
    p=g.player
    for key,value in (("dead",False),("hidden",False),("atk",None),("stun",0.),
                      ("roll_t",0.),("roll_cd",0.),("heal_t",0.),("shield",0.),
                      ("shield_t",0.),("invuln",0.),("vx",0.),("vy",0.),
                      ("last_light_used",False)):
        setattr(p,key,value)
    p.scd=[0.,0.];p.ammo={};p.hp=p.shown_hp=float(p.max_hp);p.flasks=p.max_flasks
    g.win_t=0.;g.door_anim=None;g.iris=None;g.hitstop=0.;g.slowmo=0.;g.mode="play"
    g.load_level(0)
    record(g)["ascension_seen"]=True
    g.save_meta();g.save()
    g.show_msg("ACTE II — L’ASCENSIÓ · Conserves l’equip i les millores.",6)

def variant_symbol(s,e,cam,kind):
    """Small pixel-art sigils distinguish variants without changing original sprites."""
    if e.dead:return
    size=2
    x=round(e.cx-cam[0])-5
    y=round(e.y-cam[1])-18
    patterns=(
        ("00100","01110","11011","00100","00100"),
        ("00110","01100","11110","00110","01100"),
        ("11111","10001","10001","01010","00100"),
        ("00100","01010","10001","01010","00100"),
    )
    pygame.draw.rect(s,(19,17,28),(x-2,y-2,14,14))
    for j,row in enumerate(patterns[kind]):
        for i,pixel in enumerate(row):
            if pixel=="1":pygame.draw.rect(s,COLORS[kind],(x+i*size,y+j*size,size,size))

def variant_tick(e,dt):
    k=getattr(e,"_asc_kind",None)
    if k==0 and e.stun>0:e.stun=max(0.,e.stun-dt*.3)
    elif k==1:e.cool=max(0.,e.cool-dt*.3)
    elif k==2:
        e._asc_ward=(e._asc_ward+dt)%4.
        e.vuln_mult=e._asc_vuln*(.58 if e._asc_ward<1.6 else 1.)
    elif k==3 and e.flash<=0 and 0<e.hp<e.max_hp and e._asc_regen>0:
        amount=min(dt*e.max_hp*.015,e._asc_regen,e.max_hp-e.hp)
        e.hp+=amount;e._asc_regen-=amount

# Context is strictly scoped to one authored sprite draw. Cached source sprites are untouched.
_drawing_kind=None
_original_frame=px.frame
@lru_cache(maxsize=240)
def colored_frame(kind,name,role,idx,face,height):
    # Baked sheets preserve the original 128px cells, alpha and geometry.
    fr=SPR.strip("pixel/ascension/%s_%s_%s.png"%(kind,name,role),128)[idx]
    geo=px.GEOMETRY[name];fr=SPR.scaled(fr,height/geo["height"])
    actual=fr.get_width()/128;ax=geo["x"]*actual;ay=geo["y"]*actual
    if face<0:fr=SPR.variant(fr,"flip");ax=fr.get_width()-ax
    return fr,ax,ay,actual

def frame(name,role,idx,face,height):
    if _drawing_kind is None or name not in px.SPECIES.values() or role not in px.INDEX.get(name,{}):
        return _original_frame(name,role,idx,face,height)
    return colored_frame(_drawing_kind,name,role,idx,face,height)

@lru_cache(maxsize=3)
def scenery(w,h):
    s=pygame.transform.smoothscale(SPR.load("title_art.png",False),(w,h))
    dim=pygame.Surface((w,h),pygame.SRCALPHA);dim.fill((10,7,18,104));s.blit(dim,(0,0))
    return s

@lru_cache(maxsize=32)
def cut_frame(kind,role,i,height):
    if kind=="hero":im=px.frame("player",role,i,1,height)[0]
    else:im=boss_motion.frame("king",role,i,3,1)
    b=im.get_bounding_rect()
    if not b.w or not b.h:return im
    im=im.subsurface(b)
    return pygame.transform.scale(im,(max(1,round(im.get_width()*height/im.get_height())),height))

def draw_fall(g):
    s=g.screen;w,h=s.get_size();t=g._asc_time
    pygame.mouse.set_visible(False);s.blit(scenery(w,h),(0,0))
    floor=int(h*.74);center=int(w*.60)
    # A doorway with a warm light, then a widening void in the stone ledge.
    door=pygame.Rect(int(w*.80),int(h*.19),int(w*.15),int(h*.55))
    for i in range(16,0,-1):
        r=door.inflate(i*6,i*3)
        layer=pygame.Surface((r.w,r.h),pygame.SRCALPHA)
        pygame.draw.ellipse(layer,(246,184,100,6+i//3),layer.get_rect())
        s.blit(layer,r.topleft)
    pygame.draw.rect(s,(82,67,61),door,border_top_left_radius=door.w//2,border_top_right_radius=door.w//2)
    inner=door.inflate(-12,-10)
    pygame.draw.rect(s,(255,224,159),inner,border_top_left_radius=inner.w//2,border_top_right_radius=inner.w//2)
    gap=int(w*.10*max(0.,min(1.,(t-3.05)/.55)))
    for x in range(0,w,28):
        if gap and center-gap-20<x<center+gap:continue
        r=pygame.Rect(x,floor+(x//28%3)*2,27,h-floor+4)
        pygame.draw.rect(s,(34,25,39),r)
        pygame.draw.rect(s,(93,69,65),(x,r.y,27,5))
        pygame.draw.line(s,(49,39,49),(x+1,r.y+25),(x+26,r.y+25),2)
    hero_x=int(w*(.43+.17*min(1,t/1.65))) if t<3.05 else center+int(w*.055*min(1,(t-3.05)/.6))
    role="run" if t<1.65 else "idle"
    if role not in px.INDEX["player"]:role="idle"
    idx=int(t*10)%px.INDEX["player"][role]
    hero=cut_frame("hero",role,idx,max(30,int(h*.24)))
    fall=max(0,t-3.55)
    hy=floor-hero.get_height()+int(h*.48*fall*fall)
    s.blit(hero,(hero_x-hero.get_width()//2,hy))
    krole="recover" if t<1.6 else "windup" if t<3.1 else "attack_alt" if t<3.7 else "idle"
    king=cut_frame("king",krole,min(23,int(t*8)%24),int(h*.36))
    kx=int(w*(.14+.15*min(1,max(0,(t-1.6)/1.4))))
    s.blit(king,(kx-king.get_width()//2,floor-king.get_height()))
    if 3.05<=t<3.68:
        q=(t-3.05)/.63
        for j in range(3):
            r=max(1,int((q+j*.09)*w*.36))
            pygame.draw.arc(s,(221,153,222),(center-r,floor-int(h*.18)-r,r*2,r*2),0,math.tau,2)
    for j in range(36):
        x=(j*83+int(t*(18+j%8)))%w;y=(j*37-int(t*(8+j%5)))%h
        pygame.draw.rect(s,(224,158,102),(x,y,2,2))
    if t>5:
        dim=pygame.Surface((w,h),pygame.SRCALPHA);dim.fill((3,3,10,int(255*min(1,(t-5)/.9))));s.blit(dim,(0,0))
    line=("La llum. Per fi..." if t<1.65 else "REI PODRIT · La muntanya encara no t’ha alliberat." if t<3.05 else
          "El terra cedeix sota els teus peus." if t<5.35 else "ACTE II · L’ASCENSIÓ")
    g.draw_text(line,g.f_mid if t>5.35 else g.f,GOLD,w//2,int(h*.88),center=True)

def install(Game):
    if getattr(Game,"_ascension_installed",False):return
    Game._ascension_installed=True
    px.frame=frame
    old_reset=Game.reset_progress
    def reset(g,*a,**kw):
        old_reset(g,*a,**kw)
        if record(g).get("ascension_seen") and not record(g).get("ascension_complete"):
            state(g)["phase"]="return"
    Game.reset_progress=reset
    old_spawn=Game.spawn_all
    def spawn(g):
        old_spawn(g)
        if world(g):
            for e in g.enemies:scale_enemy(e,g)
            variants(g)
    Game.spawn_all=spawn
    old_enemy_update=Enemy.update
    def enemy_update(e,dt,g):
        if world(g):
            scale_enemy(e,g);variant_tick(e,dt)
        return old_enemy_update(e,dt,g)
    Enemy.update=enemy_update
    old_enemy_render=Enemy.render
    def render(e,s,cam):
        global _drawing_kind
        prev=_drawing_kind;_drawing_kind=getattr(e,"_asc_kind",None)
        try:
            old_enemy_render(e,s,cam)
            if _drawing_kind is not None:variant_symbol(s,e,cam,_drawing_kind)
            if _drawing_kind==2 and e._asc_ward<1.6:
                r=pygame.Rect(round(e.x-cam[0]-4),round(e.y-cam[1]-4),round(e.w+8),round(e.h+8))
                pygame.draw.ellipse(s,COLORS[2],r,1)
        finally:_drawing_kind=prev
    Enemy.render=render
    old_death_init=px.PixelDeath.__init__
    def death_init(self,e,name):
        old_death_init(self,e,name);self._asc_kind=getattr(e,"_asc_kind",None)
    px.PixelDeath.__init__=death_init
    old_death_draw=px.PixelDeath.draw
    def death_draw(self,s,cam):
        global _drawing_kind
        prev=_drawing_kind;_drawing_kind=getattr(self,"_asc_kind",None)
        try:return old_death_draw(self,s,cam)
        finally:_drawing_kind=prev
    px.PixelDeath.draw=death_draw
    old_hurt=Player.hurt
    def hurt(p,dmg,src_x,g,*a,**kw):
        if world(g):dmg*=factors(depth(g),second(g))[0]
        return old_hurt(p,dmg,src_x,g,*a,**kw)
    Player.hurt=hurt
    old_level=Game.load_level
    def level(g,n,*a,**kw):
        result=old_level(g,n,*a,**kw)
        if second(g):unlock_gifts(g)
        return result
    Game.load_level=level
    old_sanct=Game.load_sanctuary
    def sanct(g,*a,**kw):
        result=old_sanct(g,*a,**kw)
        if not getattr(g,"_restoring",False):prepare(g)
        return result
    Game.load_sanctuary=sanct
    old_load=Game.load_save
    def load(g):
        result=old_load(g)
        if result:
            if state(g).get("phase")=="pending":begin_fall(g)
            elif second(g):
                record(g)["ascension_seen"]=True;apply_gifts(g);g.save_meta()
            elif final_refuge(g):prepare(g)
        return result
    Game.load_save=load
    old_cost=Game.upgrade_cost
    def cost(g,n):
        return 0 if state(g).get("prepared") and not second(g) and final_refuge(g) else max(20,old_cost(g,n))
    Game.upgrade_cost=cost
    old_mem_select=memories.select
    def select(g,key,n):
        if key=="paths" and n in (1,2,3) and not g.in_hub:return rite(g,n)
        return old_mem_select(g,key,n)
    memories.select=select
    old_door=Game.start_door
    def door(g,x,y,biome,action):
        if world(g) and g.is_final_level() and g.portal_open() and (x,y)==tuple(g.room.portal):
            if not second(g) and not record(g).get("ascension_complete"):
                action=lambda:begin_fall(g)
        return old_door(g,x,y,biome,action)
    Game.start_door=door
    old_update=Game.update
    def update(g,dt):
        if g.mode=="ascension_fall":
            g.iris=None;g._asc_time+=dt
            if g._asc_time>=7.:restart(g)
            return
        return old_update(g,dt)
    Game.update=update
    old_play=Game.update_play
    def play(g,dt):
        old_play(g,dt)
        if g.mode=="play" and world(g) and second(g):
            st=state(g);st["guard_cd"]=max(0.,float(st.get("guard_cd",0.))-dt)
            p=g.player
            if 3 in st.get("gifts",[]) and st["guard_cd"]<=0 and not p.dead and g.inp.pressed("brace"):
                p.shield=max(p.shield,p.max_hp*.18);p.shield_t=max(p.shield_t,4.)
                st["guard_cd"]=28.;g.show_msg("Voluntat del Llegat · Guarda reforçada",3)
    Game.update_play=play
    old_finish=Game.record_expedition
    def finish(g,result):
        if result=="win" and second(g):
            record(g)["ascension_complete"]=True
            record(g)["ascension_seen"]=True
            g.save_meta()
        return old_finish(g,result)
    Game.record_expedition=finish
    old_win=Game.draw_win
    def win(g):
        if second(g):
            RP.epilogue(g,"VICTÒRIA · LA SEGONA ALBA",(
                "El Rei Podrit ha perdut el seu darrer poder.",
                "La sortida és oberta. El refugi i nous reptes t’esperen."))
        else:old_win(g)
    Game.draw_win=win
    old_draw=Game.draw
    def draw(g):
        if g.mode=="ascension_fall":draw_fall(g);return
        old_draw(g)
        if g.mode=="play" and world(g) and second(g) and 3 in state(g).get("gifts",[]):
            cd=state(g).get("guard_cd",0.)
            key=pygame.key.name(KEYS["brace"][0]).upper()
            label="%s · Guarda del llegat · %s"%(key,("%ds"%math.ceil(cd) if cd else "A punt"))
            g.draw_text(label,g.f_small,GOLD,g.screen.get_width()//2,56,center=True)
    Game.draw=draw
