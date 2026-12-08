"""M2: unique mastery signatures for the 19 existing fantasy-game weapons.
No new inventory or save schema; unlocks are derived from existing mastery XP.
Effects operate within the current attack/contact windows, never grant new hits.
"""
from .weapons import WEAPONS
XP=24
SIGNATURES={
 "espasa":("Ritme del caminant","Completar un combo amb contacte redueix un 12% la recuperació."),
 "daga":("Pas lleuger","Després d'una esquiva, la preparació és un 15% més curta."),
 "gran":("Bastió de pedra","Un impacte concedeix 8 punts de guarda durant 2 s. Recàrrega: 6 s."),
 "llanca":("Punta precisa","Un contacte a l'extrem de l'abast augmenta el dany un 12%."),
 "destral":("Arc de guerra","Si un atac toca dos enemics, la recuperació es redueix un 15%."),
 "maca":("Ressonància fèrria","Un contacte amb armadura redueix la recuperació un 12%; no allarga l'atordiment."),
 "fuet":("Distància flexible","Un impacte llunyà redueix 0,12 s la recàrrega de l'esquiva, una vegada per atac."),
 "escut":("Guarda de roure","Retornar un projectil concedeix 6 punts de guarda durant 2 s. Recàrrega: 6 s."),
 "arc":("Vol de ploma","Una fletxa principal que recorre 180 píxels guanya un 10% de dany."),
 "ballesta":("Fil d'argent","El segon contacte del virot principal guanya un 12% de dany."),
 "bacul_foc":("Nucli de brasa","Radi de l'esfera principal un 8% més gran, sense accelerar la conjuració."),
 "bacul_gel":("Gebre persistent","El gel principal alenteix els enemics menors durant 2,2 s."),
 "tom_llamps":("Conducció antiga","La descàrrega arriba a un objectiu addicional, màxim sis."),
 "estoc":("Retorn del duel","Un contacte redueix 0,10 s la recàrrega de l'esquiva, una vegada per atac."),
 "katana":("Tall de seda","El segon tall del combo es pot preparar un 12% més de pressa."),
 "guadanya":("Lluna de sega","Tocar tres enemics concedeix 6 punts de guarda durant 2 s. Recàrrega: 6 s."),
 "daga_llancadissa":("Retorn de plata","El primer contacte del ganivet principal retorna 0,2 càrregues."),
 "arc_llarg":("Vol del falcó","La fletxa principal dura 0,18 s més, sense augmentar-ne la velocitat."),
 "bacul_veri":("Espora persistent","El projectil principal manté el verí dels enemics menors 0,6 s més."),
}
def unlocked(meta,wid):
    return wid in SIGNATURES and meta.get("mastery",{}).get(wid,0)>=XP

def prepare(a,p,g):
    w=a["w"];wid=a["id"]
    if not unlocked(g.meta,wid):return
    w["signature"]=wid
    if wid=="daga" and p.roll_cd>0 and p.roll_t<=0:
        w["startup"]=max(WEAPONS[wid]["startup"]*.72,w["startup"]*.85)
    if wid=="katana" and a.get("combo",0)==1:
        w["startup"]=max(WEAPONS[wid]["startup"]*.72,w["startup"]*.88)
    if wid=="tom_llamps":
        w["chain"]=min(6,w["chain"]+1)

def once(a,key):
    used=a.setdefault("_signature_used",set())
    if key in used:return False
    used.add(key);return True

def quicken(a,factor):
    if once(a,"recovery"):
        from .combat_polish import FLOORS,FAMILIES
        w=a["w"];wid=a["id"]
        w["recovery"]=max(WEAPONS[wid]["recovery"]*FLOORS[FAMILIES[wid]],w["recovery"]*factor)

def guard(g,wid,amount):
    p=g.player
    # Shared cooldown prevents cycling three mastery signatures for permanent shields.
    if g.in_hub or g.in_sanct:return
    if getattr(p,"_m2_guard_until",-1)>g.real_t:return
    p.shield=max(p.shield,amount);p.shield_t=max(p.shield_t,2.)
    p._m2_guard_until=g.real_t+6.

def melee_damage(w,p,e,d):
    if w and w.get("signature")=="llanca" and abs(e.cx-p.cx)>max(0.,w["reach"][0]*.78):
        return d*1.12
    return d

def melee_contact(g,w,e):
    if not w:return
    wid=w.get("signature");a=g.player.atk
    if not a or a["w"] is not w:return
    p=g.player
    if wid=="gran" and once(a,"guard"):guard(g,wid,8)
    elif wid=="maca" and getattr(e,"armor",False):quicken(a,.88)
    elif wid=="fuet" and abs(e.cx-p.cx)>w["reach"][0]*.7 and once(a,"roll"):
        p.roll_cd=max(0.,p.roll_cd-.12)
    elif wid=="estoc" and once(a,"roll"):p.roll_cd=max(0.,p.roll_cd-.10)

def after_melee(g,a,hits):
    if not hits:return
    wid=a["w"].get("signature")
    a["_signature_hits"]=a.get("_signature_hits",0)+hits
    if wid=="espasa" and a.get("last"):quicken(a,.88)
    elif wid=="destral" and a["_signature_hits"]>=2:quicken(a,.85)
    elif wid=="guadanya" and a["_signature_hits"]>=3 and once(a,"guard"):
        guard(g,wid,6)

def reflect(g,w):
    if w and w.get("signature")=="escut":guard(g,"escut",6)

def projectiles(primary,w):
    # Apply only to original projectiles, never to extra copies from engravings.
    wid=w.get("signature")
    if not wid:return
    for shot in primary:
        shot._m2_signature=wid
        shot._m2_origin=(shot.x,shot.y)
        shot._m2_contacts=0
        if wid=="arc_llarg":shot.life+=.18
        elif wid=="bacul_foc":shot.explode=round(shot.explode*1.08)

def shot_damage(shot):
    from math import hypot
    wid=getattr(shot,"_m2_signature",None)
    if shot.hostile:return shot.dmg
    if wid=="arc":
        x,y=shot._m2_origin
        if hypot(shot.x-x,shot.y-y)>=180:return shot.dmg*1.10
    if wid=="ballesta" and shot._m2_contacts==1:return shot.dmg*1.12
    return shot.dmg

def shot_contact(g,shot,e):
    wid=getattr(shot,"_m2_signature",None)
    if not wid or shot.hostile:return
    count=shot._m2_contacts;shot._m2_contacts+=1
    if wid=="bacul_gel" and not e.boss and not e.dead:e.slow=max(e.slow,2.2)
    if wid=="bacul_veri" and not e.boss and not e.dead:e.poison=max(e.poison,4.6)
    if wid=="daga_llancadissa" and count==0:
        p=g.player;p.ammo[wid]=min(p.ammo_max(wid),p.ammo_of(wid)+.2)

def draw_card(g,wid):
    import pygame
    import textwrap
    s=g.screen;title,description=SIGNATURES[wid]
    active=unlocked(g.meta,wid)
    box=pygame.Rect(18,325,226,164)
    edge=(91,165,148) if active else (112,102,90)
    from . import interface_theme as UI
    s.blit(UI.panel(box.w,box.h,(22,25,35),edge),box.topleft)
    def line(value,y,color):
        im=g.f_small.render(UI.fit(value,g.f_small,box.w-16),True,color);s.blit(im,(box.centerx-im.get_width()//2,y))
    line("TÈCNICA DE MESTRATGE",333,(211,185,125))
    line(title,354,(229,224,205))
    xp=max(0,min(XP,g.meta.get("mastery",{}).get(wid,0)))
    line("DESBLOQUEJADA" if active else f"{xp}/{XP} XP",376,(110,220,202) if active else (176,165,140))
    pygame.draw.rect(s,(51,53,64),(31,397,200,4))
    pygame.draw.rect(s,edge,(31,397,round(200*xp/XP),4))
    # Pixel-based wrapping keeps long Catalan words within the left column.
    lines=[];row=""
    for word in description.split():
        trial=(row+" "+word).strip()
        if row and g.f_small.size(trial)[0]>205:lines.append(row);row=word
        else:row=trial
    if row:lines.append(row)
    for i,value in enumerate(lines[:5]):line(value,410+i*15,(181,183,191))
