"""Release polish: accessible settings, consistent panels and an animated epilogue."""
import math, pygame
from .settings import KEYS,W,H
from . import ui_polish as art, sprites as SPR
GOLD=(219,185,120);PAPER=(232,226,210);MUTED=(159,171,182)
ACTIONS=(("left","Esquerra","Izquierda","Left"),("right","Dreta","Derecha","Right"),("jump","Salt","Salto","Jump"),("dash","Esquiva","Esquiva","Dodge"),("heal","Curar","Curar","Heal"),("interact","Interactuar","Interactuar","Interact"),("attack","Arma 1","Arma 1","Weapon 1"),("attack2","Arma 2","Arma 2","Weapon 2"),("spell","Habilitat 1","Habilidad 1","Skill 1"),("skill","Habilitat 2","Habilidad 2","Skill 2"),("map","Mapa","Mapa","Map"))
DEFAULT_KEYS={k:list(v) for k,v in KEYS.items()}
LANGS=("ca","es","en")
LABELS={
"Diari i guia":("Diario y guía","Journal and guide"),"DIARI I GUIA":("DIARIO Y GUÍA","JOURNAL AND GUIDE"),
"JUGAR":("JUGAR","PLAY"),"PAUSA":("PAUSA","PAUSED"),"OPCIONS":("OPCIONES","OPTIONS"),
"Jugar":("Jugar","Play"),"Continuar":("Continuar","Continue"),"Opcions":("Opciones","Options"),
"Tornar":("Volver","Back"),"Sortir":("Salir","Quit"),"HAS MORT":("HAS MUERTO","YOU DIED"),
"ARMERIA":("ARMERÍA","ARMORY"),"Arma bloquejada":("Arma bloqueada","Locked weapon"),
"OBJECTE TROBAT":("OBJETO ENCONTRADO","ITEM FOUND"),"PERGAMINS DE PODER":("PERGAMINOS DE PODER","POWER SCROLLS"),
"LA BASE":("LA BASE","THE REFUGE"),"EL SANTUARI":("EL SANTUARIO","THE SANCTUARY"),
"RELIQUIARI":("RELICARIO","RELIQUARY"),"ARXIU DEL LLEGAT":("ARCHIVO DEL LEGADO","LEGACY ARCHIVE"),
"CONFIGURACIÓ AVANÇADA":("CONFIGURACIÓN AVANZADA","ADVANCED SETTINGS"),
"Qualitat gràfica":("Calidad gráfica","Graphics quality"),"Idioma de menús":("Idioma de menús","Menu language"),
"Límit de FPS":("Límite de FPS","FPS limit"),"Auto · fins a 144":("Auto · hasta 144","Auto · up to 144"),
"Restablir controls":("Restablecer controles","Reset controls"),
"Prem una tecla nova":("Pulsa una tecla nueva","Press a new key"),
"Tecla reservada o en ús":("Tecla reservada o en uso","Reserved or already used key"),
"F2 · Controls i qualitat":("F2 · Controles y calidad","F2 · Controls and quality"),
"Esc · Tornar":("Esc · Volver","Esc · Back"),
"Temps":("Tiempo","Time"),"Enemics derrotats":("Enemigos derrotados","Enemies defeated"),
"Cel·les":("Células","Cells"),"Fragments":("Fragmentos","Fragments"),
"EXPEDICIÓ ACABADA":("EXPEDICIÓN TERMINADA","EXPEDITION COMPLETE"),
"TORNA A INTENTAR-HO":("VUELVE A INTENTARLO","TRY AGAIN"),
"El llegat continua":("El legado continúa","The legacy continues"),
"Enter · Tornar al refugi":("Enter · Volver al refugio","Enter · Return to refuge"),
"Mode automàtic":("Modo automático","Automatic"),"Qualitat alta":("Calidad alta","High quality"),"Qualitat baixa":("Calidad baja","Low quality"),
"Altar dels camins":("Altar de los caminos","Altar of paths"),
}
def translate(s,lang):
    if lang not in ("es","en"):return s
    ix=0 if lang=="es" else 1
    if s in LABELS:return LABELS[s][ix]
    for prefix,values in (("Volum dels efectes:",("Volumen de efectos:","Effects volume:")),("Volum música:",("Volumen música:","Music volume:")),("Flaixos de dany:",("Destellos de daño:","Damage flashes:")),("Partícules completes:",("Partículas completas:","Full particles:")),("Tremolor de pantalla:",("Sacudida de pantalla:","Screen shake:")),("Numeros de dany:",("Números de daño:","Damage numbers:")),("Pantalla completa",("Pantalla completa","Fullscreen")),("Mort definitiva",("Muerte permanente","Permadeath")),("Il.luminacio dinamica:",("Iluminación dinámica:","Dynamic lighting:")),("Bloom (resplendor):",("Bloom (resplandor):","Bloom:"))):
        if s.startswith(prefix):
            result=values[ix]+s[len(prefix):]
            return result.replace(": Si",": Sí" if ix==0 else ": Yes").replace(": No",": No")
    return s
def install_keys(opts):
    for k,v in DEFAULT_KEYS.items():KEYS[k]=list(v)
    saved=opts.get("keybinds",{})
    if isinstance(saved,dict):
        for action,*_ in ACTIONS:
            value=saved.get(action)
            if type(value) is int and value not in (pygame.K_ESCAPE,pygame.K_F2,pygame.K_F3,pygame.K_F11,pygame.K_RETURN):
                KEYS[action]=[value]
def bind(g,action,key):
    if key in (pygame.K_ESCAPE,pygame.K_F2,pygame.K_F3,pygame.K_F11,pygame.K_RETURN) or any(key in KEYS[k] for k,*_ in ACTIONS if k!=action):
        return False
    g.opts["keybinds"][action]=key
    install_keys(g.opts);g.save_settings()
    return True
def quality(g,level):
    return {"high":0,"low":2}.get(g.opts.get("quality","auto"),level)
def open_settings(g):
    g._advanced_return=g.mode
    g.mode="advanced_settings";g._adv_sel=0;g._adv_wait=False;g._adv_notice=""
def advanced_event(g,ev):
    if ev.type!=pygame.KEYDOWN:return False
    if g.mode!="advanced_settings":
        if ev.key==pygame.K_F2 and g.mode in ("title","pause","options"):
            open_settings(g);return True
        return False
    if ev.key==pygame.K_ESCAPE:
        if g._adv_wait:g._adv_wait=False
        else:g.mode=g._advanced_return
        return True
    if g._adv_wait:
        g._adv_notice="" if bind(g,ACTIONS[g._adv_sel-3][0],ev.key) else "Tecla reservada o en ús"
        g._adv_wait=False;return True
    count=len(ACTIONS)+4
    if ev.key in (pygame.K_UP,pygame.K_w):g._adv_sel=(g._adv_sel-1)%count
    elif ev.key in (pygame.K_DOWN,pygame.K_s):g._adv_sel=(g._adv_sel+1)%count
    elif ev.key in (pygame.K_RETURN,pygame.K_LEFT,pygame.K_RIGHT,pygame.K_SPACE):
        step=-1 if ev.key==pygame.K_LEFT else 1
        if g._adv_sel==0:
            seq=("auto","high","low");g.opts["quality"]=seq[(seq.index(g.opts.get("quality","auto"))+step)%3];g.save_settings()
        elif g._adv_sel==1:
            g.opts["language"]=LANGS[(LANGS.index(g.opts.get("language","ca"))+step)%3];g.save_settings()
        elif g._adv_sel==2:
            g.opts["fps_limit"]="60" if g.opts.get("fps_limit","auto")=="auto" else "auto";g.save_settings()
        elif g._adv_sel==count-1:
            g.opts["keybinds"]={};install_keys(g.opts);g.save_settings()
        else:g._adv_wait=True
    return True
def draw_advanced(g):
    s=g.screen;s.blit(art.panel(W,H,(17,23,34),(92,77,53)),(0,0))
    g.draw_text("CONFIGURACIÓ AVANÇADA",g.f_mid,GOLD,W//2,20,center=True)
    lang=g.opts.get("language","ca");ix=LANGS.index(lang)
    rows=[("Qualitat gràfica",{"auto":"Mode automàtic","high":"Qualitat alta","low":"Qualitat baixa"}[g.opts["quality"]]),("Idioma de menús",("Català","Español","English")[ix])]
    rows.append(("Límit de FPS","60 FPS" if g.opts.get("fps_limit","auto")=="60" else "Auto · fins a 144"))
    rows += [(row[ix+1],pygame.key.name(KEYS[row[0]][0]).upper()) for row in ACTIONS]
    rows.append(("Restablir controls","↵"))
    for i,(name,val) in enumerate(rows):
        x=52+(i//8)*440;y=82+(i%8)*45
        s.blit(art.panel(416,40,(47,50,53) if i==g._adv_sel else (25,31,43),GOLD if i==g._adv_sel else (83,84,86)),(x,y))
        g.draw_text(name,g.f,MUTED if i!=g._adv_sel else PAPER,x+14,y+11)
        g.draw_text(val,g.f_small,GOLD,x+402,y+14,right=True)
    g.draw_text("Prem una tecla nova" if g._adv_wait else g._adv_notice or "Esc · Tornar",g.f,GOLD,W//2,478,center=True)
def menu_panel(s,r,selected,enabled=True,col=GOLD):
    x,y,w,h=r
    s.blit(art.panel(w,h,(47,51,54) if selected else (24,30,40),col if selected else (87,82,75)),(x,y))
def death(g):
    s=g.screen;g.overlay(226)
    s.blit(art.panel(660,310,(34,24,34),(127,88,68)),(150,106))
    g.draw_text("HAS MORT",g.f_big,(204,105,98),W//2,125,center=True)
    for i,(label,val) in enumerate((("Enemics derrotats",g.run_kills),("Cel·les",g.player.cells),("Temps","%d:%02d"%(int(g.run_time)//60,int(g.run_time)%60)))):
        x=270+i*210
        g.draw_text(str(val),g.f_mid,GOLD,x,244,center=True)
        g.draw_text(label,g.f_small,PAPER,x,290,center=True)
    g.draw_text("El llegat continua",g.f,PAPER,W//2,338,center=True)
    if g.dead_t>1.6 and g.opts["perma"]:g.draw_text("Enter · Tornar al refugi",g.f_small,GOLD,W//2,375,center=True)
def epilogue(g,title,lines):
    s=g.screen;g.overlay(240)
    s.blit(art.panel(820,428,(24,37,44),(125,105,68)),(70,50))
    # A small animated dawn over an original silhouetted arch.
    x,y=480,150
    for radius in range(52,5,-4):
        pygame.draw.circle(s,(int(72+radius*.8),int(62+radius*.65),52),(x,y),radius)
    pygame.draw.circle(s,(242,205,126),(x,y),29)
    for d in (-1,1):
        pygame.draw.rect(s,(35,37,44),(x+d*92-12,y-47,24,113))
        pygame.draw.line(s,GOLD,(x+d*92-10,y-45),(x+d*92-10,y+65),2)
    pygame.draw.arc(s,(117,103,75),(x-93,y-101,186,186),0,math.pi,8)
    for j in range(14):
        px=x-130+((j*37+int(g.real_t*8))%260);py=85+((j*29-int(g.real_t*11))%115)
        pygame.draw.rect(s,(211,185,125),(px,py,2,2))
    g.draw_text(title,g.f_mid,GOLD,W//2,222,center=True)
    for i,line in enumerate(lines):g.draw_text(line,g.f_small,PAPER,W//2,273+i*24,center=True)
    g.draw_text("Temps: %d:%02d · %d morts"%(int(g.playtime)//60,int(g.playtime)%60,g.deaths),g.f,MUTED,W//2,344,center=True)
    g.draw_text("El llegat continua",g.f,GOLD,W//2,382,center=True)
    g.draw_text("Enter · Tornar al refugi",g.f_small,PAPER,W//2,433,center=True)
