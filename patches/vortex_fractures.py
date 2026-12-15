"""V13–V15: selectable cumulative difficulty and permanent skill milestones.
Ranks are snapshotted at expedition start and carried across Ascension.
Legacy trials remain compatible and never stack with positive Fractures.
"""
import pygame
from . import longquest
KEY="vortex_fracture_v2"
MODE="vortex_fracture_menu"
MAX=5
GOLD=(224,191,127);PAPER=(225,229,234);MUTED=(156,174,189)
TITLES=("Camí original","Ritme alterat","Reserves escasses","Custodis desperts","Biomes inestables","Ressonància final")
DETAILS=("Expedició habitual.","Enemics recuperen els seus atacs un 8% més de pressa.",
         "Recàrregues de flascons reduïdes en un (mínim un).",
         "Una variant addicional a cada bioma avançat.",
         "Fins a tres zones dinàmiques; activacions més llargues.",
         "Els guardians encadenen noves pulsacions anunciades.")
def integer(value,lo=0,hi=MAX):
    return min(hi,max(lo,value)) if type(value) is int else lo
def record(meta):
    root=meta.setdefault("longquest",{})
    r=root.get(KEY)
    if not isinstance(r,dict):r={};root[KEY]=r
    return r
def unlocked(meta):
    r=record(meta)
    return max(integer(r.get("unlocked")),int(longquest.won(meta)))
def selected(meta):
    return min(unlocked(meta),integer(record(meta).get("choice")))
def rank(g):
    if getattr(g,"_n4_snapshot",None) is not None:return 0
    return integer(getattr(g,"expedition_state",{}).get(KEY))
def choose(g,n):
    if not g.in_hub or type(n) is not int or not 0<=n<=unlocked(g.meta):return False
    record(g.meta)["choice"]=n;g.save_meta();return True
def begin(g):
    n=selected(g.meta);g.expedition_state[KEY]=n
    if n:g.trial=0
def refill(g,p):
    return max(1,p.max_flasks-1) if rank(g)>=2 and not g.in_hub else p.max_flasks
def scale(e,g):
    if rank(g)>=1 and not g.in_hub and not g.in_sanct and not e.boss:
        e._vortex_fracture_speed=.08
def award(g,token,amount):
    if getattr(g,"_n4_snapshot",None) is not None or g.in_hub:return False
    r=record(g.meta);rows=r.setdefault("mastery",[])
    if not isinstance(rows,list):rows=[];r["mastery"]=rows
    if token in rows:return False
    rows.append(token);g.meta["fragments"]=g.meta.get("fragments",0)+amount
    g.save_meta();return True
def finish(g,result):
    if result!="win" or getattr(g,"_n4_snapshot",None) is not None or g.in_hub or g.in_sanct:return
    if not g.is_final_level() or "boss2" not in g.bosses or not all(k in g.bosses for k in g.room.boss_keys):return
    n=rank(g);r=record(g.meta)
    if n>unlocked(g.meta):return
    r["unlocked"]=max(unlocked(g.meta),min(MAX,n+1))
    award(g,"fracture:"+str(n),2+2*n)
    g.save_meta()
def open_menu(g):
    if not g.in_hub:return False
    g._fracture_sel=selected(g.meta);g._fracture_notice="";g.mode=MODE;return True
def boxes():
    return [pygame.Rect(26,104+i*60,908,54) for i in range(6)]
def update(g):
    inp=g.inp
    if inp.pressed("m_back") or inp.pressed("pause"):
        g.mode="pause";g.menu_sel=0;return
    if inp.pressed("m_up"):g._fracture_sel=(g._fracture_sel-1)%6
    if inp.pressed("m_down"):g._fracture_sel=(g._fracture_sel+1)%6
    if inp.pressed("attack"):
        for i,b in enumerate(boxes()):
            if b.collidepoint(pygame.mouse.get_pos()):
                g._fracture_sel=i;return
    if inp.pressed("m_ok"):
        g._fracture_notice="Seleccionada per a la pròxima expedició." if choose(g,g._fracture_sel) else "Completa la Fractura anterior per desbloquejar-la."
def draw(g):
    from .bestiary import Native
    from . import interface_theme as UI
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("FRACTURES DEL VÒRTEX",26,17,30,GOLD)
    r.text("Els efectes són acumulatius · Canvia només la pròxima expedició.",26,58,18,MUTED)
    current=selected(g.meta);available=unlocked(g.meta)
    mastery=record(g.meta).get("mastery",[])
    for i,box in enumerate(boxes()):
        active=i<=available;c=GOLD if active else (106,115,126)
        r.rect(box,(52,47,37) if i==g._fracture_sel else (26,35,46),c if i==g._fracture_sel else (81,94,105))
        r.text(str(i),box.x+16,box.y+13,25,c)
        UI.text(r,TITLES[i],box.x+55,box.y+6,21,c,302)
        UI.text(r,DETAILS[i],box.x+55,box.y+31,16,PAPER if active else MUTED,box.w-220)
        flag="ACTIVA" if i==current else "SUPERADA" if "fracture:"+str(i) in mastery else "DISPONIBLE" if active else "BLOQUEJADA"
        r.text(flag,box.right-16,box.y+18,17,c,align="right")
    UI.text(r,g._fracture_notice or "↑ ↓ Seleccionar · Enter Confirmar · Esc Tornar",480,484,18,GOLD,920,"center")
    r.text("La primera victòria de cada grau concedeix fragments del llegat.",480,511,17,MUTED,align="center")
def install(Game):
    from . import entities as E
    old_spawn=Game.spawn_all;old_single=Game.spawn_enemy
    def spawn(g):
        result=old_spawn(g)
        for e in g.enemies:scale(e,g)
        return result
    def single(g,*a,**kw):
        e=old_single(g,*a,**kw);scale(e,g);return e
    Game.spawn_all=spawn;Game.spawn_enemy=single
    old_intro=Game.start_boss;old_hurt=E.Player.hurt;old_boss=Game.on_boss_dead
    def intro(g,b):
        result=old_intro(g,b)
        if not getattr(b,"_vortex_mastery_started",False):
            b._vortex_mastery_started=True;b._vortex_mastery_hit=False
        return result
    def hurt(p,dmg,src_x,g,*a,**kw):
        hp=p.hp;b=getattr(g,"boss",None)
        result=old_hurt(p,dmg,src_x,g,*a,**kw)
        if b is not None and getattr(b,"_vortex_mastery_started",False) and p.hp<hp:b._vortex_mastery_hit=True
        return result
    def boss(g,e):
        eligible=(g.boss is e and e.awake and getattr(e,"_vortex_mastery_started",False)
                  and not getattr(e,"_vortex_mastery_hit",True) and not g.player.dead
                  and e.key not in g.bosses)
        result=old_boss(g,e)
        if eligible and award(g,"guardian:"+type(e).__name__,2):
            g.sfx.play("vortex_mastery")
            g.show_msg("Domini perfecte · "+e.title+" · +2 fragments",5)
        return result
    Game.start_boss=intro;E.Player.hurt=hurt;Game.on_boss_dead=boss
    old_chest=Game.open_chest
    def chest(g,c):
        was=c.taken;result=old_chest(g,c)
        if not was and c.taken and c.extra.get("vortex_annex"):
            if award(g,"annex:"+str(g.level_no),1):g.show_msg("Exploració experta · +1 fragment",4)
        return result
    Game.open_chest=chest
    old_finish=Game.record_expedition
    def completed(g,result):
        value=old_finish(g,result);finish(g,result);return value
    Game.record_expedition=completed
    old_items,old_do=Game.menu_items,Game.do_menu
    def items(g):
        rows=old_items(g)
        if g.mode=="pause" and getattr(g,"in_hub",False) and not getattr(g,"_pause_archive",False):
            return rows[:2]+[("Fractures del Vòrtex","vortex_fractures")]+rows[2:]
        return rows
    def action(g,act):
        if act=="vortex_fractures":return open_menu(g)
        return old_do(g,act)
    Game.menu_items=items;Game.do_menu=action
    old_update,old_draw=Game.update,Game.draw
    def tick(g,dt):
        if g.mode==MODE:return update(g)
        return old_update(g,dt)
    def render(g):
        if g.mode==MODE:
            pygame.mouse.set_visible(True);return draw(g)
        return old_draw(g)
    Game.update=tick;Game.draw=render
