"""Biome-coloured shared map atlas; fog, geometry and markers remain unchanged."""
import pygame

UNIT=3
PALETTE={
    "coves":(67,100,115), "mines":(133,95,60), "panta":(58,108,83),
    "gel":(79,125,155), "cristall":(106,85,155), "tron":(130,73,109),
    "fortalesa":(116,84,85), "cripta":(61,115,119), "torre":(100,91,139),
    "santuari":(112,98,77), "exterior":(111,107,74), "arena":(120,76,80),
}
def vary(col,n):
    return tuple(max(0,min(255,c+n)) for c in col)
def build(room):
    canvas=pygame.Surface((room.w*UNIT,room.h*UNIT),pygame.SRCALPHA)
    canvas.fill((0,0,0,0))
    for y,row in enumerate(room.grid):
        for x,tile in enumerate(row):
            xx,yy=x*UNIT,y*UNIT
            cell=(xx,yy,UNIT,UNIT)
            h=(x*37+y*53+x*y*7)&255
            base=PALETTE.get(room.theme_at(x,y),(76,100,120))
            if tile=="#":
                if any(room.tile(x+dx,y+dy)!="#" for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):
                    canvas.fill(vary(base,38+h%8),cell)
                    canvas.fill(vary(base,13),(xx,yy+2,UNIT,1))
                elif h%11==0:
                    canvas.fill(vary(base,-45),cell)
            elif tile=="=":
                canvas.fill(vary(base,12),cell)
                canvas.fill((190,169,116),(xx,yy,UNIT,1))
            elif tile=="S":
                canvas.fill((170,83,70),cell)
                canvas.fill((231,143,109),(xx+1,yy,1,1))
            else:
                col=vary(base,(h%11)-5)
                canvas.fill(col,cell)
                # Retain the classic dotted detail, now muted rather than white.
                canvas.fill(vary(base,-22),(xx+1,yy+1,1,1))
                if h%13==0:canvas.fill(vary(base,16),(xx,yy,1,1))
    return canvas

def copy_cell(g,x,y):
    if getattr(g,"_map_art_room",None) is not g.room:return
    g._map_art_revision=getattr(g,"_map_art_revision",0)+1
    rect=(x*UNIT,y*UNIT,UNIT,UNIT)
    g._map_art_seen.fill((0,0,0,0),rect)
    if g.reveal[y][x] and not g.room.secret_hidden(x,y):
        g._map_art_seen.blit(g._map_art_master,rect[:2],rect)

def revealed(g):
    if getattr(g,"_map_art_room",None) is not g.room or getattr(g,"_map_art_reveal",None) is not g.reveal:
        g._map_art_room=g.room
        g._map_art_reveal=g.reveal
        g._map_art_revision=0
        g._map_view_cache={}
        g._map_art_master=build(g.room)
        g._map_art_seen=pygame.Surface(g._map_art_master.get_size(),pygame.SRCALPHA)
        g._map_art_seen.fill((0,0,0,0))
        for y,row in enumerate(g.reveal):
            for x,v in enumerate(row):
                if v:copy_cell(g,x,y)
    return g._map_art_seen
