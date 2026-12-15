"""N8 shared interface: coherent textured ink/brass panels and bounded Catalan text.
Retains existing authored icons, portraits, wordmark, menu hitboxes and input.
"""
from functools import lru_cache
import pygame
from .settings import W,H
from . import bestiary as B, ui_polish as A, release_polish as RP

INK=(19,26,34)
GOLD=(219,185,120)
PAPER=(232,226,210)
MUTED=(166,178,185)
EDGE=(100,91,76)
def shade(c,k):return tuple(max(0,min(255,round(v*k))) for v in c[:3])
@lru_cache(maxsize=40)
def panel(w,h,color=(26,31,42),border=GOLD):
    # Fine, restrained frame based on the same ink/brass palette as the forge.
    s=pygame.Surface((w,h))
    for y in range(h):
        c=shade(color,1.10-.19*y/max(1,h-1))
        pygame.draw.line(s,c,(0,y),(w-1,y))
    pygame.draw.rect(s,shade(border,.64),s.get_rect(),1)
    if w>=18 and h>=16:
        pygame.draw.rect(s,shade(border,.30),(2,2,w-4,h-4),1)
        n=min(8,(h-5)//2,(w-5)//2)
        for x,dx in ((3,1),(w-4,-1)):
            for y,dy in ((3,1),(h-4,-1)):
                pygame.draw.line(s,border,(x,y),(x+dx*n,y))
                pygame.draw.line(s,border,(x,y),(x,y+dy*n))
    return s

def fit(text,font,width):
    text=str(text);width=max(1,int(width))
    if font.size(text)[0]<=width:return text
    suffix="…"
    if font.size(suffix)[0]>width:return ""
    lo,hi=0,len(text)
    while lo<hi:
        mid=(lo+hi+1)//2
        if font.size(text[:mid].rstrip()+suffix)[0]<=width:lo=mid
        else:hi=mid-1
    return text[:lo].rstrip()+suffix

def wrapped(text,font,width,limit):
    rows=[];row=""
    for word in str(text).split():
        trial=(row+" "+word).strip()
        if row and font.size(trial)[0]>width:rows.append(row);row=word
        else:row=trial
    if row:rows.append(row)
    if len(rows)>limit:
        rows=rows[:limit-1]+[" ".join(rows[limit-1:])]
    return [fit(x,font,width) for x in rows]

def text(r,t,x,y,size,c,width,align="left"):
    value=fit(t,B.font(size),width)
    r.text(value,x,y,size,c,align=align)

def wrap(r,t,x,y,width,size,c,limit=2):
    for i,ln in enumerate(wrapped(t,B.font(size),width,limit)):
        r.text(ln,x,y+i*(size+1),size,c)

def tab_bar(g):
    # Original journal contents use the area above y=488. Reserve footer for
    # a shared navigation bar, with real keyboard AND pointer tab selection.
    s=g.screen
    pygame.draw.rect(s,INK,(24,484,W-48,56))
    tabs=("MISSIONS","EXPEDICIONS","RECORDS","LOCALITZACIONS")
    r=B.Native(s)
    for i,label in enumerate(tabs):
        x=36+i*223;selected=i==g.journal_tab
        s.blit(panel(217,28,(51,47,38) if selected else (28,35,44),GOLD if selected else EDGE),(x,489))
        text(r,label,x+108,496,18,PAPER if selected else MUTED,197,"center")
    text(r,"A / D o clic · Canviar pestanya     Esc · Tornar",W//2,521,16,MUTED,W-48,"center")

def expedition_summary(g):
    """Read-only pause card; never change menu item rectangles or bindings."""
    if g.in_hub or g.in_sanct or getattr(g,"_n4_snapshot",None) is not None:return None
    from . import vortex_attunements as VA
    ranks=VA.ranks(g)
    active=[(k,n) for k,n in ranks.items() if n]
    if not active:return None
    rects=g.menu_rects(len(g.menu_items()))
    left=min((r[0] for r in rects),default=W//2)
    width=min(250,left-28)
    if width<152:return None
    return pygame.Rect(14,150,width,64+34*len(active))

def draw_expedition_summary(g):
    from . import vortex_attunements as VA
    box=expedition_summary(g)
    if box is None:return
    r=B.Native(g.screen)
    r.rect(box,(23,31,42),EDGE)
    text(r,"RESSONÀNCIES",box.centerx,box.y+13,18,GOLD,box.w-16,"center")
    for j,(k,n) in enumerate((pair for pair in VA.ranks(g).items() if pair[1])):
        y=box.y+44+j*34
        text(r,VA.NAMES[k],box.x+10,y,17,VA.COLORS[k],box.w-68)
        for i in range(VA.CAP):
            pygame.draw.rect(g.screen,VA.COLORS[k] if i<n else (62,67,77),(box.right-53+i*14,y+3,10,10))
    text(r,"Només aquesta expedició",box.centerx,box.bottom-20,14,MUTED,box.w-14,"center")

def install(Game):
    A.panel=panel
    original_rect=B.Native.rect
    def rect(r,b,c,border=None):
        x,y,w,h=map(int,b)
        if w<=0 or h<=0:return
        if (x,y,w,h)==(0,0,W,H):
            r.s.blit(panel(W,H,INK,EDGE),(0,0))
        elif border is not None and w>=100 and h>=24:
            r.s.blit(panel(w,h,tuple(c[:3]),tuple(border[:3])),(x,y))
        else:original_rect(r,b,c,border)
    B.Native.rect=rect
    def menu_panel(s,r,selected,enabled=True,col=GOLD):
        x,y,w,h=map(int,r)
        if not enabled:base=(26,29,34);edge=(77,79,80)
        elif selected:base=(55,48,38);edge=col
        else:base=(27,35,44);edge=EDGE
        s.blit(panel(w,h,base,tuple(edge[:3])),(x,y))
        if selected and enabled:
            pygame.draw.rect(s,edge,(x+4,y+6,3,max(1,h-12)))
    RP.menu_panel=menu_panel
    # Keep all native menu geometry and actions; replace only the titles.
    def pause(g):
        g.overlay(212);r=B.Native(g.screen)
        heading="DIARI I GUIA" if getattr(g,"_pause_archive",False) else "PAUSA"
        text(r,heading,W//2,59,48,PAPER,W-100,"center")
        text(r,"Consulta el teu progrés" if heading!="PAUSA" else "Expedició en pausa",W//2,107,20,MUTED,W-100,"center")
        g.draw_menu()
        draw_expedition_summary(g)
    def options(g):
        r=B.Native(g.screen);text(r,"OPCIONS",W//2,54,48,PAPER,W-100,"center")
        text(r,"So · pantalla · preferències",W//2,102,20,MUTED,W-100,"center")
        g.draw_menu()
        text(r,"F2 · Controls i qualitat",W//2,H-23,18,GOLD,W-100,"center")
    Game.draw_pause_panel=pause;Game.draw_options_panel=options
    from . import chronicle_ui as J
    old_draw,old_update=J.draw,J.update
    def journal(g):
        old_draw(g);tab_bar(g)
    def update(g):
        if g.inp.pressed("attack"):
            x,y=pygame.mouse.get_pos()
            if 489<=y<517 and 36<=x<922:
                i=(x-36)//223
                if 0<=i<4 and x<36+i*223+217:
                    g.journal_tab=i;g.journal_sel=0;return
        return old_update(g)
    J.draw=journal;J.update=update
