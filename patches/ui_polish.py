"""Cached pixel-art sanctuary props and consistent dark-fantasy interfaces."""
import math,random
from functools import lru_cache
import pygame
from . import sprites as SPR
from .pixel_enemies import frame
from .settings import W,H
GOLD=(197,156,87)
IVORY=(238,229,207)
INK=(13,19,29)
def shade(c,k):return tuple(max(0,min(255,int(v*k))) for v in c)
def ornate(s,r,col=GOLD):
    r=pygame.Rect(r);pygame.draw.rect(s,shade(col,.42),r,1)
    pygame.draw.rect(s,col,r.inflate(-6,-6),1)
    for x,dx in ((r.left+2,1),(r.right-3,-1)):
        for y,dy in ((r.top+2,1),(r.bottom-3,-1)):
            pygame.draw.lines(s,col,False,[(x,y+dy*12),(x+dx*4,y+dy*12),(x+dx*4,y+dy*4),(x+dx*12,y+dy*4),(x+dx*12,y)],2)
def gem(s,x,y,c,r=5):
    pygame.draw.polygon(s,shade(c,.55),[(x,y-r),(x+r,y),(x,y+r),(x-r,y)])
    pygame.draw.polygon(s,c,[(x,y-r),(x+1,y),(x,y+r),(x-r,y)])
    pygame.draw.lines(s,shade(c,1.35),True,[(x,y-r),(x+r,y),(x,y+r),(x-r,y)],1)
@lru_cache(maxsize=24)
def panel(w,h,color=(26,31,42),border=GOLD):
    s=pygame.Surface((w,h))
    for y in range(h):
        c=shade(color,1.18-.38*y/max(1,h))
        pygame.draw.line(s,c,(0,y),(w,y))
    rng=random.Random(w*103+h)
    for _ in range(w*h//34):
        x,y=rng.randrange(w),rng.randrange(h)
        rgb=s.get_at((x,y))[:3]
        s.set_at((x,y),shade(rgb,rng.uniform(.91,1.13)))
    ornate(s,s.get_rect().inflate(-4,-4),border)
    return s
@lru_cache(maxsize=4)
def hero_frame(height):
    img,*_=frame("player","idle",0,1,height)
    return img
@lru_cache(maxsize=1)
def portrait():
    s=pygame.Surface((62,62),pygame.SRCALPHA)
    pts=[(13,2),(49,2),(60,13),(60,49),(49,60),(13,60),(2,49),(2,13)]
    pygame.draw.polygon(s,(13,20,29),pts)
    pygame.draw.lines(s,(81,66,47),True,pts,3)
    pygame.draw.lines(s,GOLD,True,[(14,5),(48,5),(57,14),(57,48),(48,57),(14,57),(5,48),(5,14)],1)
    img=hero_frame(144);b=img.get_bounding_rect()
    b.height=max(1,int(b.height*.46))
    head=img.subsurface(b)
    factor=min(49/max(1,head.get_width()),48/max(1,head.get_height()))
    head=pygame.transform.scale(head,(max(1,int(head.get_width()*factor)),max(1,int(head.get_height()*factor))))
    s.blit(head,head.get_rect(center=(31,31)))
    gem(s,31,57,(111,191,156),3)
    return s
def health(g,bx,by,bw,bh):
    s,p=g.screen,g.player
    s.blit(portrait(),(8,4))
    pygame.draw.rect(s,(11,16,24),(bx-6,by-6,bw+12,bh+12))
    ornate(s,(bx-6,by-6,bw+12,bh+12))
    pygame.draw.rect(s,(48,30,38),(bx,by,bw,bh))
    frac=max(0,min(1,p.hp/max(1,p.max_hp)));shown=max(0,min(1,p.shown_hp/max(1,p.max_hp)))
    pygame.draw.rect(s,(160,139,112),(bx,by,int(bw*shown),bh))
    c=(174,52,58) if frac<=.3 else (47,142,102)
    width=int(bw*frac)
    if width:
        pygame.draw.rect(s,shade(c,.72),(bx,by,width,bh))
        pygame.draw.rect(s,c,(bx,by,width,bh-4))
        pygame.draw.rect(s,shade(c,1.45),(bx,by,width,3))
    for i in range(1,5):
        x=bx+bw*i//5
        pygame.draw.line(s,(45,55,50),(x,by+bh-4),(x,by+bh-1))
    g.draw_text("%d / %d"%(max(0,int(p.hp)),p.max_hp),g.f_small,IVORY,bx+bw//2,by+4,center=True)
@lru_cache(maxsize=1)
def tree_background():
    s=panel(W,H,(17,23,35),(91,75,52)).copy()
    for r in ((12,52,238,453),(254,52,694,294),(254,350,694,155)):
        rr=pygame.Rect(r);s.blit(panel(rr.w,rr.h,(26,31,40),(132,108,66)),rr.topleft)
    for x in (328,454,580,706,832):
        pygame.draw.line(s,(56,61,64),(x,137),(x,313),1)
        gem(s,x,137,(102,91,66),3)
    pygame.draw.line(s,GOLD,(25,46),(935,46),1)
    gem(s,480,46,GOLD)
    return s
@lru_cache(maxsize=32)
def node_art(col,sel,owned):
    s=pygame.Surface((74,74),pygame.SRCALPHA)
    cx=cy=37
    for radius,c in ((33,shade(col,.45)),(30,col if sel else shade(col,.78)),(26,(15,21,30)),(23,shade(col,.68)),(21,(37,44,52))):
        pygame.draw.polygon(s,c,[(cx,cy-radius),(cx+radius,cy),(cx,cy+radius),(cx-radius,cy)])
    if sel:
        for x,y in ((37,3),(3,37),(71,37),(37,71)):gem(s,x,y,IVORY,3)
    if owned:gem(s,37,63,(103,215,179),4)
    return s
def node(s,x,y,col,sel,owned):s.blit(node_art(col,sel,owned),(x-37,y-37))
def button(s,r,enabled):
    s.blit(panel(r.w,r.h,(39,55,56) if enabled else (30,32,41),GOLD if enabled else (88,89,101)),r.topleft)
@lru_cache(maxsize=3)
def scroll_icon(i):
    s=pygame.Surface((110,110),pygame.SRCALPHA)
    c=((180,65,56),(130,90,178),(69,145,98))[i]
    rng=random.Random(44+i)
    pygame.draw.polygon(s,(62,40,30),[(23,14),(83,14),(91,23),(84,91),(22,94),(18,84)])
    pygame.draw.polygon(s,(193,157,99),[(24,19),(80,18),(85,26),(79,87),(26,88),(23,78)])
    pygame.draw.polygon(s,(229,204,147),[(28,21),(77,20),(81,26),(75,84),(30,85)])
    for _ in range(70):
        x,y=rng.randrange(31,74),rng.randrange(25,82)
        s.set_at((x,y),(205,176,121))
    for y in (18,84):
        pygame.draw.rect(s,(59,38,28),(17,y-5,76,11),border_radius=3)
        pygame.draw.rect(s,shade(c,.72),(19,y-4,72,8),border_radius=2)
        pygame.draw.line(s,shade(c,1.45),(23,y-3),(88,y-3),2)
        for x in (20,88):gem(s,x,y,GOLD,4)
    pygame.draw.circle(s,shade(c,.65),(54,53),21,2)
    if i==0:
        pygame.draw.polygon(s,c,[(42,67),(64,35),(70,33),(68,41),(46,70)])
        pygame.draw.line(s,(103,63,38),(37,57),(53,69),3)
    elif i==1:
        pygame.draw.polygon(s,c,[(56,32),(43,53),(53,53),(47,75),(68,47),(56,48)])
    else:
        pygame.draw.polygon(s,c,[(54,72),(34,48),(38,41),(49,40),(54,47),(61,40),(71,41),(75,49)])
    return s
def wrap(font,line,width):
    result=[];row=""
    for word in line.split():
        trial=(row+" "+word).strip()
        if row and font.size(trial)[0]>width:result.append(row);row=word
        else:row=trial
    if row:result.append(row)
    return result
def scrolls(g):
    s=g.screen;p=g.player
    g.draw_text("PERGAMINS DE PODER",g.f_mid,GOLD,W//2,56,center=True)
    g.draw_text("Tria un gravat · un pergamí per santuari",g.f_small,IVORY,W//2,93,center=True)
    levels=(p.brut,p.tact,p.surv)
    for i,(rect,(name,col,desc)) in enumerate(zip(g.scroll_rects(),g.SCROLLS)):
        r=pygame.Rect(rect);sel=i==g.scroll_sel
        col=((231,126,105),(190,150,233),(130,210,157))[i]
        bg=shade(col,.18 if sel else .12)
        s.blit(panel(r.w,r.h,bg,col if sel else (104,91,72)),r.topleft)
        s.blit(scroll_icon(i),(r.centerx-55,r.y+13))
        g.draw_text(name.upper(),g.f_mid,col,r.centerx,r.y+124,center=True)
        pygame.draw.line(s,shade(col,.55),(r.x+28,r.y+153),(r.right-28,r.y+153))
        for j,line in enumerate(wrap(g.f_small,desc,r.w-28)):
            g.draw_text(line,g.f_small,IVORY,r.centerx,r.y+165+j*19,center=True)
        g.draw_text("Nivell actual: %d"%levels[i],g.f_small,(180,178,171),r.centerx,r.y+220,center=True)
        if sel:gem(s,r.centerx,r.bottom-7,col,4)
@lru_cache(maxsize=2)
def station_art(key):
    # Hand-pixelled forms, cached; the foot of the plinth is always at y=88.
    s=pygame.Surface((116,88),pygame.SRCALPHA)
    d=pygame.draw
    rng=random.Random(301 if key=="forge" else 802)
    stone=(83,82,91);metal=(118,136,149)
    def block(r,c):
        r=pygame.Rect(r);d.rect(s,(30,29,39),r);d.rect(s,c,r.inflate(-2,-2));d.line(s,shade(c,1.4),(r.left+1,r.top+1),(r.right-2,r.top+1),1)
        for _ in range(max(1,r.w*r.h//30)):
            x=rng.randrange(r.left+1,r.right-1);y=rng.randrange(r.top+1,r.bottom-1)
            s.set_at((x,y),shade(c,rng.uniform(.7,1.18)))
    block((13,79,90,9),stone)
    block((22,69,72,11),shade(stone,.9))
    block((29,47,58,22),(91,75,64))
    block((23,42,70,7),stone)
    for x in (35,80):d.line(s,GOLD,(x,51),(x,66),2)
    if key=="forge":
        pts=[(10,25),(29,27),(34,24),(83,24),(105,30),(88,39),(72,40),(68,53),(45,53),(41,41),(25,40)]
        d.polygon(s,(26,29,40),pts)
        d.polygon(s,metal,[(15,27),(31,29),(35,26),(82,26),(98,30),(86,36),(69,37),(65,50),(48,50),(44,38),(29,38)])
        d.polygon(s,(66,78,94),[(32,35),(85,35),(67,40),(65,50),(48,50),(45,40)])
        d.line(s,(221,221,202),(35,26),(82,26),2)
        d.line(s,(165,178,186),(15,27),(29,30),2)
        d.rect(s,(50,44,42),(48,55,20,11));gem(s,58,60,(228,121,53),5)
        for x in (28,85):d.line(s,(138,100,61),(x,73),(x+3,77),1)
    else:
        block((22,35,72,10),(119,114,111))
        for x in (30,79):
            block((x,19,8,17),stone)
            d.line(s,GOLD,(x+1,19),(x+1,34))
        d.arc(s,GOLD,(32,1,52,46),0,math.pi,2)
        gem(s,58,19,(110,218,191),13)
        gem(s,58,59,(87,163,148),6)
    return s
def station(g,key,x,y):
    s=g.screen
    img=station_art(key);s.blit(img,(round(x-img.get_width()/2),round(y-img.get_height()+1)))
    if key=="forge":
        for i in range(5):
            phase=(g.real_t*.9+i*.21)%1
            pygame.draw.rect(s,(255,174,75),(int(x-10+i*5+phase*6),int(y-65-phase*19),1,1))
