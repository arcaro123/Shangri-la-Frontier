"""Experimental Pygbag entrypoint; never installed in the published build."""
import asyncio, time, sys, json, math
import pygame
import platform
from arena_reference import configure,tick,SCRIPT,REV
from deepcells import full_enemy_animation as FA, enemy_animation_upgrade as AU
from deepcells import pixel_enemies as PX, player_attack_art as PA
from deepcells.vortex_routes import FramePacer
async def main():
    g,cam=configure()
    contacts=0;gross_damage=0;trace=[]
    actors=list(g.enemies);initial=sum(e.hp for e in actors)
    guardian=next(e for e in actors if e.boss)
    # Observe the actual selected cell, including the native fallback for
    # transparent attack cells. Player afterimages precede the body draw.
    player_pose=None
    enemy_poses={}
    # Defeat sprites are drawn by g.corpses after the enemy leaves g.enemies.
    # This arena has exactly one ordinary actor of each species.
    by_species={PX.SPECIES[type(e).__name__]:j for j,e in enumerate(actors) if e is not guardian}
    assert len(by_species)==len(actors)-1
    original_draw_frame=PX.draw_frame
    def observed_draw_frame(surface,cam,name,role,idx,face,cx,bottom,height,alpha=255):
        if name in by_species and alpha>0:
            enemy_poses[by_species[name]]=dict(sheet=name+'_'+role,index=idx,face=face,alpha=alpha)
        return original_draw_frame(surface,cam,name,role,idx,face,cx,bottom,height,alpha)
    PX.draw_frame=observed_draw_frame
    original_frame=PX.frame
    original_attack_draw=PA.draw
    def observed_frame(name,role,idx,face,height):
        nonlocal player_pose
        frame=original_frame(name,role,idx,face,height)
        if name=='player':player_pose=dict(sheet='player_'+role,index=idx,face=face)
        return frame
    def observed_attack(p,*args,**kwargs):
        nonlocal player_pose
        drawn=original_attack_draw(p,*args,**kwargs)
        if drawn:
            clip=PA.clip_name(p.atk['id'])
            index=max(0,min(len(PA.strip(clip))-1,PA.frame_index(p.atk)))
            player_pose=dict(sheet='player_atac_'+clip,index=index,face=p.facing)
        return drawn
    PX.frame=observed_frame
    PA.draw=observed_attack
    def watch_hit(e):
        original=e.hit
        def hit(*a,**kw):
            nonlocal contacts,gross_damage
            before=e.hp;result=original(*a,**kw)
            if result is not False and e.hp<before:
                contacts+=1;gross_damage+=before-e.hp
            return result
        e.hit=hit
    for actor in actors:watch_hit(actor)
    g.draw();pygame.display.flip()
    await asyncio.sleep(0)
    try:platform.window.dcLoading.ready()
    except Exception:pass
    frames=[];sim=[];draw=[];i=0;live_ticks=0
    first_input=None;first_attack=None;first_jump=None;first_dash=None
    wall_start=time.perf_counter()
    pacer=FramePacer(wall_start)
    try:capture_tick=int(platform.window.vortexNative.captureTick)
    except (TypeError,ValueError,AttributeError):capture_tick=0
    platform.window.vortexNative.ready(REV)
    while i<len(SCRIPT):
        elapsed=pacer.tick(time.perf_counter())
        if elapsed is None:
            await asyncio.sleep(0);continue
        if g.mode=="play" and not g.player.dead:live_ticks+=1
        if first_input is None and "attack" in SCRIPT[i]:first_input=i
        a=time.perf_counter();tick(g,i);b=time.perf_counter()
        if first_attack is None and g.player.stats["atk1"]>0:first_attack=i
        if first_jump is None and g.player.stats["jumps"]>0:first_jump=i
        if first_dash is None and g.player.stats["rolls"]>0:first_dash=i
        trace.append(dict(tick=i+1,x=g.player.x-cam[0],y=g.player.y-cam[1],hp=g.player.hp,shownHp=g.player.shown_hp,damageSource=getattr(g,'last_damage',None),enemyHp=[e.hp for e in actors],contacts=contacts,grossDamage=gross_damage,actors=[dict(kind=type(e).__name__,x=e.x-cam[0],y=e.y-cam[1],vx=e.vx,vy=e.vy,state=str(getattr(e,'state','')),hp=e.hp) for e in actors]))
        player_pose=None;enemy_poses.clear()
        g.draw();pygame.display.flip();c=time.perf_counter()
        trace[-1]['enemyPoses']=[dict(actor=j,kind=PX.SPECIES[type(e).__name__],pose=enemy_poses.get(j),visual=dict(time=e.t,state=str(getattr(e,'state','')),vx=e.vx,vy=e.vy,face=e.face,hp=e.hp)) for j,e in enumerate(actors) if e is not guardian]
        trace[-1]['playerPose']=player_pose
        p=g.player
        trace[-1]['playerVisual']=dict(ground=p.on_ground,vx=p.vx,vy=p.vy,anim=p.anim,roll=p.roll_t,stun=p.stun,hurt=getattr(p,'hurt_anim_t',0.),jump=getattr(p,'jump_t',0.),land=getattr(p,'land_t',0.),stride=getattr(p,'_vortex_stride_clock',None),transition=getattr(p,'_vortex_transition_t',0.),attack=None if p.atk is None else dict(id=p.atk['id'],t=p.atk['t'],combo=p.atk.get('combo',0)))
        # Sample the original renderer's selector after drawing, not a
        # reimplementation. Keep these diagnostics outside the measured draw.
        if guardian.dead:trace[-1]['bossPose']=None
        else:
            role,index=FA.boss_pose(guardian,FA.BOSS_SHEETS[type(guardian).__name__])
            trace[-1]['bossPose']=dict(sheet='ogre_'+role,index=index,face=guardian.face)
            trace[-1]['bossVisual']=dict(time=guardian.t,tele=guardian.tele,swing=guardian.swing,actionAge=guardian.t-getattr(guardian,'_full_action_at',-100.),stateAge=guardian.t-AU.track(guardian)[1])
        frames.append(elapsed*1000);sim.append((b-a)*1000);draw.append((c-b)*1000);i+=1
        if i%15==0:platform.window.vortexNative.progress(i)
        if capture_tick and i==capture_tick:
            platform.window.vortexNative.progress(i)
            platform.window.vortexNative.captured=i
            while True:await asyncio.sleep(0)
        await asyncio.sleep(0)
    def pct(a,p):return sorted(a)[max(0,math.ceil(p*len(a))-1)]
    stable=frames[60:]
    steady=dict(frames=len(stable),fps=1000*len(stable)/sum(stable),p50=pct(stable,.5),p95=pct(stable,.95),p99=pct(stable,.99),max=max(stable),stalls50=sum(x>50 for x in stable),stalls250=sum(x>250 for x in stable),simP95=pct(sim[60:],.95),drawP95=pct(draw[60:],.95))
    report=dict(steady=steady,frames=len(frames),fps=1000*len(frames)/sum(frames),p50=pct(frames,.5),p95=pct(frames,.95),p99=pct(frames,.99),max=max(frames),stalls50=sum(x>50 for x in frames),stalls250=sum(x>250 for x in frames),simP95=pct(sim,.95),drawP95=pct(draw,.95),ticks=i,contacts=contacts,damageDealt=gross_damage,netDamage=initial-sum(e.hp for e in actors),trace=trace,playerHp=g.player.hp,attacks=g.player.stats["atk1"]+g.player.stats["atk2"],rolls=g.player.stats["rolls"],jumps=g.player.stats["jumps"]+g.player.stats["djumps"],renderer="Pygame/Pygbag",sceneParity=False,revision=REV,liveTicks=live_ticks,wallMs=(time.perf_counter()-wall_start)*1000,firstAttackInputTick=first_input,firstAttackTick=first_attack,firstJumpTick=first_jump,firstDashTick=first_dash,logicalAttackLatencyMs=None if first_attack is None or first_input is None else (first_attack-first_input)*1000/60)
    platform.window.vortexNative.finish(json.dumps(report))
    while True:await asyncio.sleep(0)
asyncio.run(main())
