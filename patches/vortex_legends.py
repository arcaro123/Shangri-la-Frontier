"""V6: one special gameplay property for each existing weapon.
Legendary effects share native cooldowns, contact windows and primary shots.
No added hits, permanent stats, or alternate weapon art.
"""
from .weapons import WEAPONS
SPECS={
 "espasa":("Jurament del caminant","El combo final amb contacte redueix 0,45 s l’habilitat més lluny de recarregar."),
 "daga":("Pas del vent","El primer contacte després d’esquivar retorna 0,22 s d’esquiva."),
 "gran":("Bastió profund","El contacte dona 11 de guarda (6 s de recàrrega); preparació un 12% més lenta."),
 "llanca":("Horitzó","Contactar amb la punta retorna 0,35 s de l’habilitat amb més recàrrega."),
 "destral":("Ritme doble","Dos contactes diferents en un atac retornen 0,22 s d’esquiva."),
 "maca":("Ruptura del segell","Contactar amb un enemic amb armadura retorna 0,55 s de l’habilitat més lenta."),
 "fuet":("Lligam d’ombra","Contactar a l’extrem alenteix els enemics menors durant 1,3 s."),
 "escut":("Mirall antic","Retornar un projectil redueix 1 s l’habilitat més lluny de recarregar."),
 "arc":("Vent llunyà","Un contacte a més de 180 píxels retorna 0,18 s d’esquiva."),
 "ballesta":("Fil de retorn","El segon contacte d’un virot retorna 0,25 càrregues, un cop per atac."),
 "bacul_foc":("Cor solar","Esfera principal amb un radi un 15% més gran, però un 12% menys de dany."),
 "bacul_gel":("Hivern etern","El primer contacte amb un enemic menor ja alentit retorna 0,5 s d’habilitat; gel de 3 s."),
 "tom_llamps":("Tempesta antiga","Fins a dos objectius addicionals (màxim sis), amb un 10% menys de dany."),
 "estoc":("Últim alè","Amb menys del 40% de vida, el contacte retorna 0,35 s a les dues habilitats."),
 "katana":("Dansa dual","En alternar les dues armes, el contacte retorna 0,18 s d’esquiva i prepara el tall més de pressa."),
 "guadanya":("Lluna compartida","Tres contactes diferents retornen 0,5 s a les dues habilitats."),
 "daga_llancadissa":("Eco de plata","El primer contacte a més de 120 píxels retorna 0,35 càrregues."),
 "arc_llarg":("Estel errant","La fletxa principal dura 0,24 s més; el primer contacte llunyà dona 5 de guarda."),
 "bacul_veri":("Jardí adormit","Un enemic menor ja afectat pel verí queda alentit 0,8 s i renova el verí."),
}
def skill(p,amount,both=False):
    if not p.scd:return
    indices=range(len(p.scd)) if both else (max(range(len(p.scd)),key=lambda i:p.scd[i]),)
    for i in indices:p.scd[i]=max(0.,p.scd[i]-amount)
def ammo(p,wid,amount):
    p.ammo[wid]=min(p.ammo_max(wid),p.ammo_of(wid)+amount)
def active(g):return not (g.in_hub or g.in_sanct or getattr(g,"_n4_snapshot",None) is not None)
def prepare(g,p,a,item):
    # Track switches across every successful native attack, even common gear.
    previous=getattr(p,"_vortex_last_slot",None)
    p._vortex_last_slot=a["slot"]
    if item["q"]!=4 or not active(g):return
    wid=a["id"];w=a["w"];w["vortex_legend"]=wid
    if wid=="daga":a["legend_ready"]=p.roll_cd>0 and p.roll_t<=0
    elif wid=="gran":w["startup"]*=1.12
    elif wid=="bacul_foc":w["dmg"]*=.88
    elif wid=="tom_llamps":w["chain"]=min(6,w["chain"]+2);w["dmg"]*=.90
    elif wid=="estoc":a["legend_ready"]=p.hp<p.max_hp*.40
    elif wid=="katana":
        a["legend_ready"]=previous is not None and previous!=a["slot"]
        if a["legend_ready"]:w["startup"]*=.88
def melee(g,a,hits):
    if not active(g) or not hits:return
    wid=a["w"].get("vortex_legend")
    if not wid:return
    from . import weapon_mastery as WM
    p=g.player
    a["_vortex_legend_hits"]=a.get("_vortex_legend_hits",0)+hits
    if wid=="espasa" and a.get("last") and WM.once(a,"legend_combo"):skill(p,.45)
    elif wid=="daga" and a.get("legend_ready") and WM.once(a,"legend_dodge"):p.roll_cd=max(0.,p.roll_cd-.22)
    elif wid=="gran" and WM.once(a,"legend_guard"):WM.guard(g,wid,11)
    elif wid=="destral" and a["_vortex_legend_hits"]>=2 and WM.once(a,"legend_double"):p.roll_cd=max(0.,p.roll_cd-.22)
    elif wid=="estoc" and a.get("legend_ready") and WM.once(a,"legend_low"):skill(p,.35,True)
    elif wid=="katana" and a.get("legend_ready") and WM.once(a,"legend_switch"):p.roll_cd=max(0.,p.roll_cd-.18)
    elif wid=="guadanya" and a["_vortex_legend_hits"]>=3 and WM.once(a,"legend_triple"):skill(p,.5,True)
def melee_target(g,w,e):
    if not w or not active(g):return
    wid=w.get("vortex_legend");p=g.player;a=p.atk
    if not wid or not a or a["w"] is not w:return
    from . import weapon_mastery as WM
    if wid=="llanca" and abs(e.cx-p.cx)>w["reach"][0]*.78 and WM.once(a,"legend_tip"):skill(p,.35)
    elif wid=="maca" and getattr(e,"armor",False) and WM.once(a,"legend_armor"):skill(p,.55)
    elif wid=="fuet" and not e.boss and not e.dead and abs(e.cx-p.cx)>w["reach"][0]*.70:e.slow=max(e.slow,1.3)
def reflect(g,w):
    if not w or w.get("vortex_legend")!="escut" or not active(g):return
    from . import weapon_mastery as WM
    a=g.player.atk
    if a and a["w"] is w and WM.once(a,"legend_reflect"):skill(g.player,1.)
def projectiles(primary,w):
    wid=w.get("vortex_legend")
    if not wid:return
    shared=set()
    for shot in primary:
        shot._vortex_legend=wid
        shot._vortex_legend_origin=(shot.x,shot.y)
        shot._vortex_legend_contacts=0
        shot._vortex_legend_used=shared
        if wid=="bacul_foc":shot.explode=round(shot.explode*1.15)
        elif wid=="arc_llarg":shot.life+=.24
def shot_contact(g,shot,e):
    wid=getattr(shot,"_vortex_legend",None)
    if not wid or shot.hostile or not active(g):return
    from math import hypot
    from . import weapon_mastery as WM
    p=g.player;count=shot._vortex_legend_contacts;shot._vortex_legend_contacts+=1
    x,y=shot._vortex_legend_origin
    distance=hypot(shot.x-x,shot.y-y)
    used=shot._vortex_legend_used
    def once(key):
        if key in used:return False
        used.add(key);return True
    if wid=="arc" and distance>=180 and once("return"):p.roll_cd=max(0.,p.roll_cd-.18)
    elif wid=="ballesta" and count==1 and once("return"):ammo(p,wid,.25)
    elif wid=="bacul_gel" and not e.boss and not e.dead:
        if e.slow>0 and once("return"):skill(p,.5)
        e.slow=max(e.slow,3.)
    elif wid=="daga_llancadissa" and distance>=120 and once("return"):ammo(p,wid,.35)
    elif wid=="arc_llarg" and distance>=180 and once("guard"):WM.guard(g,wid,5)
    elif wid=="bacul_veri" and not e.boss and not e.dead and e.poison>0:
        e.poison=max(e.poison,4.6);e.slow=max(e.slow,.8)
def install():
    from . import weapon_mastery as WM
    old_melee=WM.melee_contact;old_reflect=WM.reflect;old_proj=WM.projectiles;old_contact=WM.shot_contact
    def target(g,w,e):
        melee_target(g,w,e);old_melee(g,w,e)
    def reflected(g,w):
        old_reflect(g,w);reflect(g,w)
    def projectile(primary,w):
        old_proj(primary,w);projectiles(primary,w)
    def contact(g,shot,e):
        shot_contact(g,shot,e);old_contact(g,shot,e)
    WM.melee_contact=target;WM.reflect=reflected
    WM.projectiles=projectile;WM.shot_contact=contact
