"""Record native ordinary-enemy draw calls at controlled animation states.
This isolates the installed artwork selectors from AI, attacks and world updates.
"""
import json
import random
from copy import copy
from unittest.mock import patch

from deepcells import approved_enemy_roster as roster
from deepcells import enemy_animation_upgrade as timing
from deepcells import entities, impact_polish, pixel_enemies as pixel


def export_creatures(g, audit_dir):
    records = {}
    captured = []

    def frame(surface, cam, name, role, index, face, cx, bottom, height, alpha=255):
        captured.append([role, index, face, alpha])

    # Make the ten native classes without advancing the campaign's random stream.
    rng = random.getstate()
    try:
        actors = {pixel.SPECIES[cls]: getattr(entities, cls)(320, 288, (0, 9800+i))
                  for i, cls in enumerate(sorted(roster.NORMAL))}
    finally:
        random.setstate(rng)

    def sample(state, age, duration=0., *, face=1, **values):
        # Record actual native direction and opacity at the final draw boundary.
        e = copy(actor)
        e.face = face
        e.state, e.t, e.st = state, 2., duration
        if 'previousState' in values:
            e._m0_state = (values['previousState'], 1.5, .5, None)
        timing.track(e)
        e.t += age
        e.st = max(0., duration-age)
        data = dict(state=state, age=age, time=e.t, timer=e.st, face=face,
                    visualStateAt=2., visualDuration=e._m0_state[2], **values)
        if e.flying:
            data['flying'] = True
        for key, field in (
            ('vx','vx'), ('vy','vy'), ('ground','on_ground'), ('stun','stun'),
            ('hitWall','hit_wall'), ('moved','_vortex_moved'), ('walkPhase','_full_walk'),
            ('flightPhase','_vortex_flight_phase'), ('recoverAt','_vortex_recover_at'),
            ('flash','flash'), ('hurtUntil','_pixel_hurt_until'), ('ogreAttack','_ogre_attack'),
            ('jumpingAttack','jumping_attack'), ('variant','_n3_kind'),
        ):
            if key in data:
                setattr(e, field, data[key])
        if 'shotAt' in data:
            # Exercise the native fired/release tracking even after changing face.
            e.t, e.face = data['shotAt'], data['shotFace']
            timing.fired(e)
            e.t, e.face = data['time'], face
        if state in ('fade', 'appear'):
            # Native Mage.ai opacity while the teleport is in progress. Stop
            # short of its endpoint so the actor never queries the world.
            e.st = duration
            e.ai(age, g)
            assert e.state == state
        if state == 'dead':
            defeat = impact_polish.ArcherDefeat(e) if name == 'archer' else pixel.PixelDeath(e, name)
            defeat.update(age, g)
            defeat.draw(None, (0, 0))
        else:
            assert pixel.draw_enemy(e, None, (0, 0), name)
        assert len(captured) == 1
        records[name].append([data, captured.pop()])

    def sequence(state, duration, *, timed=True, **values):
        for tick in range(round(60*duration)):
            age = tick/60
            if age < duration:
                sample(state, age, duration if timed else 0., **values)

    with patch.object(pixel, 'draw_frame', frame):
        for name, actor in sorted(actors.items()):
            records[name] = []
            for i in range(13):
                sample('idle', i/8)
                sample('idle', i/8, vx=77, walkPhase=i/13, moved=1.28)
                sample('idle', i/8, vx=-77, walkPhase=i/13, moved=1.28, face=-1 if i%2 else 1)
            sample('idle', .43, vx=77, moved=0, hitWall=1)
            sample('idle', .43, flash=.064)
            sequence('idle', .28, timed=False, hurtUntil=2.28)
            sequence('windup', .55, hurtUntil=2.28, stun=.5)
            sequence('windup', .55, hurtUntil=2.28)
            sequence('dead', pixel.INDEX[name]['death']/14+1.3, timed=False, face=-1)
            if name in ('mage', 'archer'):
                sequence('idle', .46, timed=False, shotAt=2., shotFace=-1)
                sequence('windup', .55, shotAt=2., shotFace=-1)
            if name == 'archer':
                sequence('n3_reposition', .65, variant=name)
            elif name == 'mage':
                sequence('fade', .3)
                sequence('appear', .3)
                sequence('n3_channel', .95, variant=name)
            elif name == 'spider':
                sequence('drop', .52, timed=False)
                sequence('air', .52, timed=False)
                sequence('chase', .24, timed=False, recoverAt=2.)
            elif name == 'slime':
                for i in range(33):
                    sample('air', i/60, vy=-500+i*32, jumpingAttack=True, ground=False)
                sequence('recover', .4)
            elif name == 'ogre':
                sequence('windup', .4, ogreAttack='swing')
                sequence('slam', .24)
                sequence('recover', .42, previousState='slam')
                sequence('windup', .72, ogreAttack='jump')
                sequence('leap', .75, timed=False)
                sequence('land_attack', .28)
                sequence('recover', .62, previousState='land_attack')
            elif name == 'bat':
                sequence('swoop', .6)
                for i in range(17):
                    sample('idle', i/60, flightPhase=i/17)
                    sample('return', i/60, vx=-121, vy=150, flightPhase=i/17)
            elif name == 'minotaur':
                sequence('charge', 1.3)
                sequence('dizzy', 1.4)
                sequence('recover', .5)
            elif name == 'golem':
                sequence('slam', .35)
                sequence('recover', .7)
            elif name == 'skeleton':
                sequence('bones', 3.5)
                sequence('attack', .16)
                sequence('recover', .55)
            elif name == 'knight':
                sequence('stagger', .6)
                sequence('attack', .2)
                sequence('recover', .36)
            assert {row[1][0] for row in records[name]} == set(pixel.INDEX[name]), name
    (audit_dir/'creature-traces.json').write_text(json.dumps(records, separators=(',', ':')))
    print('Native creature animation:', len(records), 'species,',
          sum(map(len, records.values())), 'draw calls')
