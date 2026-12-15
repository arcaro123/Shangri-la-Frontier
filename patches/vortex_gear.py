"""V2 equipment: independent item instances, bounded compatible affixes.
Only copied runtime weapon dictionaries are affected. Historic saves keep
their existing four-field ground drop rows and two weapon IDs.
"""
import random
from functools import lru_cache
from .weapons import WEAPONS
from . import vortex_legends as LEG
KEY="vortex_gear_v2"
NAMES=("Comuna","Millorada","Rara","Èpica","Llegendària")
COLORS=((165,175,185),(135,204,154),(125,179,236),(192,145,232),(244,198,103))
# name, group, scope, field, operation, value, condition, description
# Conflicting groups are mutually exclusive on one item.
AFFIXES={
 "power":("Força","damage","all","dmg","mul",1.08,"always","+8% de dany"),
 "resolve":("Resolució","damage","all","dmg","mul",1.15,"low","+15% de dany amb menys de 40% de vida"),
 "clarity":("Claredat","damage","all","dmg","mul",1.12,"full","+12% de dany amb més de 90% de vida"),
 "air":("Alada","damage","all","dmg","mul",1.12,"air","+12% de dany en l'aire"),
 "finish":("Clausura","damage","combo","dmg","mul",1.15,"last","+15% de dany al combo final"),
 "opening":("Obertura","damage","combo","dmg","mul",1.12,"first","+12% de dany al primer cop"),
 "focus":("Concentració","damage","magic","dmg","mul",1.14,"ground","+14% de dany màgic a terra"),
 "precision":("Precisió","damage","ranged","dmg","mul",1.12,"ground","+12% de dany a distància a terra"),
 "tempo":("Cadència","recovery","all","recovery","mul",.93,"always","−7% de recuperació"),
 "flow":("Flux aeri","recovery","all","recovery","mul",.88,"air","−12% de recuperació en l'aire"),
 "rhythm":("Ritme final","recovery","combo","recovery","mul",.86,"last","−14% de recuperació al combo final"),
 "calm":("Calma","recovery","all","recovery","mul",.89,"full","−11% de recuperació amb vida alta"),
 "quick":("Lleugeresa","startup","all","startup","mul",.90,"always","−10% de preparació"),
 "swift":("Desvetllament","startup","all","startup","mul",.86,"after_roll","−14% de preparació després d'esquivar"),
 "first":("Inici","startup","combo","startup","mul",.85,"first","−15% de preparació al primer cop"),
 "anchor":("Àncora","force","all","kb","mul",1.18,"ground","+18% d'empenta a terra"),
 "soft":("Tacte","force","all","kb","mul",.75,"always","−25% d'empenta"),
 "wind":("Vent","force","all","kb","mul",1.25,"air","+25% d'empenta en l'aire"),
 "reach":("Abast","reach","melee","reach","mul",1.09,"always","+9% d'abast"),
 "reach_end":("Arc final","reach","combo","reach","mul",1.13,"last","+13% d'abast al combo final"),
 "reach_low":("Últim impuls","reach","melee","reach","mul",1.12,"low","+12% d'abast amb vida baixa"),
 "guard":("Guarda lleugera","contact","melee","guard","add",4,"always","Guarda 4 en connectar; recàrrega 6 s"),
 "guard_end":("Bastió final","contact","combo","guard","add",7,"last","Guarda 7 al combo final; recàrrega 6 s"),
 "roll":("Retorn","contact","melee","roll","add",.08,"always","−0,08 s d'esquiva en connectar"),
 "roll_air":("Retorn aeri","contact","melee","roll","add",.12,"air","−0,12 s d'esquiva en connectar a l'aire"),
 "projectile":("Corrent","velocity","projectile","speed","mul",1.10,"always","+10% de velocitat del projectil"),
 "projectile_low":("Ràfega urgent","velocity","projectile","speed","mul",1.15,"low","+15% de velocitat amb vida baixa"),
 "chain":("Conducció","arcane","lightning","chain","add",1,"always","+1 objectiu de llamp (màxim 6)"),
 "range":("Eco distant","arcane","lightning","range","mul",1.12,"always","+12% d'abast del llamp"),
 "range_air":("Eco suspès","arcane","lightning","range","mul",1.18,"air","+18% d'abast del llamp en l'aire"),
}
@lru_cache(maxsize=600)
def compatible(wid,k):
    w=WEAPONS[wid];scope=AFFIXES[k][2]
    return (scope=="all" or scope==w["kind"] or scope=="combo" and w["kind"]=="melee" and w["combo"]>1
            or scope=="projectile" and "speed" in w or scope=="lightning" and "chain" in w)
def common(wid):return {"id":wid,"q":0,"mods":[]}
def clean(wid,data):
    if not isinstance(data,dict) or data.get("id")!=wid:return common(wid)
    q=data.get("q",0)
    if type(q) is not int or not 0<=q<=4:return common(wid)
    limit=2 if q==4 else min(q,3);mods=[];groups=set()
    raw=data.get("mods",[])
    if not isinstance(raw,list):raw=[]
    for k in raw:
        if len(mods)>=limit:break
        if not isinstance(k,str) or k not in AFFIXES or not compatible(wid,k):continue
        group=AFFIXES[k][1]
        if group in groups:continue
        groups.add(group);mods.append(k)
    if q==4 and (wid not in LEG.SPECS or data.get("legend")!=wid):q=3
    result={"id":wid,"q":q,"mods":mods}
    if q==4:result["legend"]=wid
    return result
def state(g):
    data=g.expedition_state.get(KEY)
    if not isinstance(data,dict):
        data={};g.expedition_state[KEY]=data
    return data
def equipped(g,i):
    wid=g.player.weapons[i];data=g.expedition_state.get(KEY,{})
    rows=data.get("slots",[]) if isinstance(data,dict) else []
    return clean(wid,rows[i] if isinstance(rows,list) and i<len(rows) else None)
def roll(g,wid):
    data=state(g);serial=data.get("serial",0)
    if type(serial) is not int or serial<0:serial=0
    data["serial"]=serial+1
    rng=random.Random(int(g.seed)*1099511628211+g.level_no*1000003+serial*8191+sum(map(ord,wid)))
    from .levels import LEVELS
    return generate(wid,LEVELS[g.level_no]["tier"],rng)
def generate(wid,tier,rng):
    # Independent RNG: loot quality never consumes level or encounter RNG.
    tier=max(0,min(4,tier))
    rare=0 if tier==0 else .7+tier*.65
    weights=(58-7*tier-rare,29,11+4*tier,2+3*tier,rare)
    q=rng.choices(range(5),weights=weights,k=1)[0]
    pool=[k for k in AFFIXES if compatible(wid,k)];mods=[]
    for _ in range(2 if q==4 else q):
        if not pool:break
        k=rng.choice(pool);mods.append(k);pool=[j for j in pool if AFFIXES[j][1]!=AFFIXES[k][1]]
    result={"id":wid,"q":q,"mods":mods}
    if q==4:result["legend"]=wid
    return result
def drop(g,wid,x,y):
    from .entities import Drop
    d=Drop("weapon",wid,x,y)
    d.vortex_gear=roll(g,wid)
    return d
def on_drop(d):return clean(d.id,getattr(d,"vortex_gear",None))
def swap(g,slot,d):
    old=equipped(g,slot)
    rows=[equipped(g,i) for i in range(len(g.player.weapons))]
    rows[slot]=on_drop(d)
    state(g)["slots"]=rows
    return old
def inherit(g):
    return {"slots":[equipped(g,i) for i in range(len(g.player.weapons))]}
def condition(p,a,k):
    if k=="always":return True
    if k=="low":return p.hp<p.max_hp*.4
    if k=="full":return p.hp>p.max_hp*.9
    if k=="air":return not p.on_ground
    if k=="ground":return p.on_ground
    if k=="last":return a.get("last",False)
    if k=="first":return a.get("combo",0)==0
    if k=="after_roll":return p.roll_cd>0 and p.roll_t<=0
    return False
def prepare(g,p,a):
    if g.in_hub or g.in_sanct:return
    item=equipped(g,a["slot"])
    if item["id"]!=a["id"]:return
    w=a["w"];active=[]
    for k in item["mods"]:
        _,_,_,field,op,value,cond,_=AFFIXES[k]
        if not condition(p,a,cond):continue
        active.append(k)
        if field in ("guard","roll"):continue
        if field=="reach":w[field]=tuple(v*value for v in w[field])
        elif op=="mul":w[field]*=value
        elif field=="chain":w[field]=min(6,w[field]+value)
    LEG.prepare(g,p,a,item)
    if active or item["q"]==4:
        a["vortex_mods"]=tuple(active)
        from .combat_polish import balance
        balance(w,WEAPONS[a["id"]])
def contact(g,a,hits):
    LEG.melee(g,a,hits)
    if not hits or not a.get("vortex_mods") or g.in_hub or g.in_sanct:return
    from . import weapon_mastery as WM
    for k in a["vortex_mods"]:
        _,_,_,field,_,value,_,_=AFFIXES[k]
        if field=="guard" and WM.once(a,"gear_guard"):WM.guard(g,"vortex_gear",value)
        elif field=="roll" and WM.once(a,"gear_roll"):g.player.roll_cd=max(0.,g.player.roll_cd-value)
def run_details(g,data):
    # Parallel metadata keeps the existing recovery validator and old saves valid.
    data["vortex_ground_gear"]=[on_drop(o) if o.kind=="weapon" else None for o in g.drops if not o.taken]
    return data
def restore_details(g,data):
    rows=data.get("vortex_ground_gear",[])
    if not isinstance(rows,list):return
    # Native restore may ignore invalid old entries. Match original indexes
    # and accepted item identity; never apply metadata to a different weapon.
    raw=data.get("drops",[])
    from .weapons import SKILLS
    valid=[i for i,(kind,wid,x,y) in enumerate(raw) if (kind in ("weapon","blueprint") and wid in WEAPONS) or (kind=="skill" and wid in SKILLS)]
    for i,o in zip(valid,g.drops[-len(valid):] if valid else []):
        if o.kind=="weapon" and i<len(rows):o.vortex_gear=clean(o.id,rows[i])
def label(item):return NAMES[item["q"]]
def quality_color(item):return COLORS[item["q"]]
def choose(g):
    """Actual item selection uses native keyboard/mouse handling unchanged."""
    from .bestiary import Native,font
    from . import interface_theme as UI,sprites as SPR
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("TRIA L’EQUIPAMENT",480,24,32,(225,203,151),align="center")
    r.text("Els modificadors duren tota l’expedició.",480,62,18,(175,187,198),align="center")
    from . import vortex_overview as OVER
    items=(on_drop(g.choice["drop"]),equipped(g,0),equipped(g,1))
    figures=[OVER.stats(item) for item in items]
    for j,item in enumerate(items):
        x=24+j*308;y=100;w=296;c=quality_color(item)
        r.rect((x,y,w,350),(25,33,45),c)
        r.text(("ARMA TROBADA","ARMA 1","ARMA 2")[j],x+w//2,y+12,17,(189,199,210),align="center")
        g.screen.blit(SPR.weapon_icon(item["id"],48),(x+w//2-24,y+31))
        UI.text(r,WEAPONS[item["id"]]["name"],x+w//2,y+84,21,c,w-20,"center")
        r.text(label(item),x+w//2,y+109,19,c,align="center")
        dmg,duration=figures[j]
        r.text("Dany base %.1f · Cicle %.2f s"%(dmg,duration),x+w//2,y+134,16,(223,228,234),align="center")
        if j:
            dd=figures[0][0]-dmg;dt=figures[0][1]-duration
            r.text("Nova: %+.1f dany · %+.2f s"%(dd,dt),x+w//2,y+157,15,(171,182,193),align="center")
        else:r.text("Sense efectes condicionals ni del jugador",x+w//2,y+157,14,(171,182,193),align="center")
        if not item["mods"]:r.text("Sense modificadors",x+w//2,y+218,17,(171,182,193),align="center")
        for i,k in enumerate(item["mods"]):
            line=y+194+i*(38 if item["q"]==4 else 48)
            r.text(AFFIXES[k][0],x+13,line,16,c)
            UI.wrap(r,AFFIXES[k][-1],x+13,line+17,w-26,14 if item["q"]==4 else 15,(223,228,234),1 if item["q"]==4 else 2)
        if item["q"]==4:
            title,desc=LEG.SPECS[item["id"]]
            UI.text(r,title,x+13,y+276,17,c,w-26)
            UI.wrap(r,desc,x+13,y+298,w-26,14,(244,219,161),3)
    r.text("1 / M1: equipar a l’esquerra   ·   2 / M2: equipar a la dreta",480,475,19,(215,221,227),align="center")
    r.text("3 / Esc: deixar l’arma al terra",480,505,18,(166,181,194),align="center")
def install(Game):
    LEG.install()
    from . import persistence as P
    old_run,old_restore=P.run_details,P.restore_details
    def save(g):return run_details(g,old_run(g))
    def restore(g,data):
        old_restore(g,data)
        if data.get("layout")==P.LAYOUT_VERSION:restore_details(g,data)
    P.run_details=save;P.restore_details=restore
    old=Game.draw_choose
    def draw(g):
        if g.choice and g.choice["kind"]=="weapon":return choose(g)
        return old(g)
    Game.draw_choose=draw
