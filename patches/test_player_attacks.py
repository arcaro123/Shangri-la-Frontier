import os
os.environ['SDL_VIDEODRIVER']='dummy';os.environ['SDL_AUDIODRIVER']='dummy'
import pygame
from pathlib import Path
pygame.init();pygame.display.set_mode((960,540))
from deepcells import player_attack_art as A, fracture, sprites as SPR
from deepcells.weapons import WEAPONS
from deepcells.entities import Player,Proj
from deepcells.game import Game
assert fracture.LOOT['Mage']=='bacul_gel'
assert WEAPONS['bacul_foc']['name']=='Esfera de Foc'
assert WEAPONS['bacul_foc']['startup']>=1.6
assert WEAPONS['bacul_foc']['ammo'][0]==1
assert len(WEAPONS)==19
assert A.clip_name('espasa')=='espasa' and A.clip_name('katana')=='katana'
if A.strip('petita') is not None:
    assert A.strip('espasa') is not None and A.strip('katana') is not None
    for i in (1,2,4,6,9,10):
        keys=[pygame.image.tobytes(A.strip(name)[i],'RGBA') for name in ('petita','espasa','katana')]
        assert len(set(keys))==3,(i,'distinct weapon drawings')
old=pygame.display.set_mode
pygame.display.set_mode=lambda size,flags=0,*a,**kw:old(size,0)
g=Game();pygame.display.set_mode=old
g.seed=1804;g.load_level(0);g.mode='play';p=g.player
p.on_ground=True;p.invuln=0;p.stun=0;p.roll_t=0;p.hurt_anim_t=0
s=pygame.Surface((400,240),pygame.SRCALPHA)
for wid in ('llanca','estoc','daga','espasa','katana','escut','bacul_gel','bacul_veri','tom_llamps','bacul_foc'):
    w=dict(WEAPONS[wid],wid=wid,arts=())
    p.weapons=[wid,'espasa'];p.cur=0
    for t in (w['startup']*.75,w['startup']+w['active']*.4,w['startup']+w['active']+w['recovery']*.7):
        p.atk=dict(w=w,id=wid,t=t,last=False,dir='side',slot=0,combo=0,hit=set(),fired=False)
        idx=A.frame_index(p.atk);assert 0<=idx<A.CLIPS[A.role(wid)][0]
        if A.strip(A.clip_name(wid)) is not None:
            for face in (-1,1):
                p.facing=face;s.fill((0,0,0,0))
                result=A.draw(p,s,(p.cx-180,p.y+p.h-170),p.y+p.h+1,False)
                assert result and s.get_bounding_rect().width>0
            p.facing=1
        g.draw()
# Reproduce the reported issue: attack while temporarily invulnerable.
# Use the actual installed Player.draw on a transparent surface, with no
# enemy, particles or scenery that could hide a missing player body.
from unittest.mock import patch
p.hidden=False;p.dead=False;p.heal_t=0.;p.trail=[];p.shield=0
p.roll_t=p.stun=p.hurt_anim_t=0.
cam=(p.cx-200,p.y+p.h+1-175)
g.opts["flashes"]=True
checked=0
for wid,base in WEAPONS.items():
    p.weapons=[wid,'espasa'];p.cur=0
    w=dict(base,wid=wid,arts=())
    # Sample the entire animation, including every combo segment.
    end=w["startup"]+w["active"]+w["recovery"]*1.4
    for combo in range(3):
        for i in range(41):
            p.atk=dict(w=w,id=wid,t=end*i/40,last=(combo==2),dir="side",slot=0,combo=combo,hit=set(),fired=False)
            for facing in (-1,1):
                p.facing=facing;p.invuln=.5;p.anim=.10 # former blink-out phase
                s.fill((0,0,0,0));p.draw(s,cam,g)
                body=s.subsurface((170,90,60,80))
                assert body.get_bounding_rect(min_alpha=24).width>0,(wid,combo,i,facing)
                # Compare the body pixels to the same pose without damage
                # feedback. Only the new foot indicator may differ.
                expected=pygame.image.tobytes(body,"RGBA")
                p.invuln=0.;s.fill((0,0,0,0));p.draw(s,cam,g)
                assert pygame.image.tobytes(s.subsurface((170,90,60,80)),"RGBA")==expected,(wid,combo,i,facing)
                checked+=1
# Force an invalid custom cell. A.draw returns None, and Player.draw must
# choose the normal pose instead of returning an invisible authored one.
p.weapons=['espasa','espasa'];p.cur=0;p.facing=1
w=dict(WEAPONS['espasa'],wid='espasa',arts=())
p.atk=dict(w=w,id='espasa',t=0.,last=False,dir="side",slot=0,combo=0,hit=set(),fired=False)
empty=pygame.Surface((128,128),pygame.SRCALPHA)
with patch.object(A,"strip",return_value=[empty]*13):
    assert A.draw(p,s,cam,p.y+p.h+1,False) is None
    s.fill((0,0,0,0));p.draw(s,cam,g)
    assert s.subsurface((170,90,60,80)).get_bounding_rect(min_alpha=24).width>0
print("Player visibility:",checked,"real attack poses; both directions, invulnerability, and empty authored cell fallback.")
p.invuln=0.;p.atk=None
p.weapons=['bacul_foc','espasa'];p.cur=0;p.facing=1
w=dict(WEAPONS['bacul_foc'],wid='bacul_foc',arts=())
p.atk=dict(w=w,id='bacul_foc',t=0.,last=False,dir='side',slot=0,combo=0,hit=set(),fired=False)
g.projs=[]
for i in range(90):p.update_attack(1/60,g)
assert not g.projs
for i in range(16):p.update_attack(1/60,g)
assert len(g.projs)==1 and g.projs[0].kind=='giant_fire' and g.projs[0].w==76
assert g.projs[0].explode==210
assert WEAPONS['bacul_foc']['dmg']==64
for i in range(20):p.update_attack(1/60,g)
assert len(g.projs)==1
from types import SimpleNamespace
calls=[]
dummy=SimpleNamespace(explode=lambda *a,**kw:calls.append((a,kw)),add_shake=lambda n:calls.append(n),impacts=[])
shot=g.projs[0];shot.detonate(dummy)
assert calls[0][0][2]==210 and calls[0][0][3]==shot.dmg
assert 18 in calls and dummy.impacts[0][5]=="giant_fire"
s.fill((0,0,0,0));dummy.impacts[0][2]=.24
A.draw_fire_impact(s,dummy.impacts[0],(shot.x-200,shot.y-120))
assert s.get_bounding_rect().width>200
s.fill((0,0,0,0));A.giant_fire(s,200,120,35,0.3);assert s.get_bounding_rect().width>=60
pygame.quit()
print('Player attack timing, giant fire and ice staff loot passed; authored sheets checked when present.')
