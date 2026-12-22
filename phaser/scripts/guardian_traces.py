"""Sample the installed guardian animation adapters without running their AI.

Only the observed actors are changed. Timed states include chained telegraphs,
short casts, airborne strikes, phase transitions, fades and defeat animations.
"""
import json
import random
from unittest.mock import patch

from deepcells import approved_enemy_roster as roster
from deepcells import boss_motion as motion, bosses, minibosses
from deepcells import full_enemy_animation as full, pixel_enemies as pixel


class Cell:
    """Keep the original cell identity when smooth_draw copies and fades it."""
    def __init__(self, kind, role, index, phase, face):
        self.args = (kind, role, index, phase, face)
        self.alpha = 255

    def copy(self):
        return Cell(*self.args)

    def set_alpha(self, alpha):
        self.alpha = alpha

    def get_size(self):
        return motion.SIZE[self.args[0]]


class Layers:
    def __init__(self):
        self.stack = []

    def blit(self, cell, position):
        _, role, index, _, face = cell.args
        self.stack.append(dict(role=role, index=index, alpha=cell.alpha / 255, face=face))

    def pose(self):
        pose = self.stack.pop()
        if self.stack:
            previous = self.stack.pop()
            assert previous.pop("face") == pose["face"]
            pose["previous"] = previous
        assert not self.stack
        return pose


def major_inputs(kind):
    flying = kind == "king"
    for phase in (1, 2, 3):
        start = (phase - 1) * 5
        for tick in range(276):
            t = start + tick / 60
            s = dict(time=t, phase=phase, flying=flying, ground=not flying,
                     face=-1 if 80 <= tick < 188 else 1)
            if tick < 57:
                if phase > 1:
                    s.update(phaseChange=(57-tick)/60, flash=.06)
                else:
                    s.update(awake=False)
            elif tick < 76:
                s.update(vx=-125)
            elif tick < 88:
                s.update(tele=(88-tick)/60)
            elif tick < 110:
                # The second attack begins before the first telegraph expires.
                s.update(tele=(110-tick)/60)
            elif tick < 128:
                s.update(swing=(128-tick)/60)
            elif tick < 141:
                s.update(castUntil=start+141/60, variant=1)
            elif tick < 163:
                s.update(castUntil=start+163/60, variant=1)
            elif tick < 172:
                s.update(flash=(172-tick)/75)
            elif tick < 186:
                s.update(vx=230, vy=-480, ground=False)
            elif tick < 210:
                s.update(landUntil=start+210/60)
            elif tick >= 250:
                s.update(vx=36, vy=12)
            yield s


def major(cls, kind):
    b = cls(300, 240, (0, 9004))
    layers, rows = Layers(), []
    for s in major_inputs(kind):
        b.t, b.face, b.flying, b.on_ground = s["time"], s["face"], s["flying"], s["ground"]
        b.awake, b.vx, b.vy = s.get("awake", True), s.get("vx", 0), s.get("vy", 0)
        b.hp = b.max_hp * (1., .5, .2)[s["phase"]-1]
        assert b.phase() == s["phase"]
        b.swing, b.tele, b.flash = s.get("swing", 0), s.get("tele", 0), s.get("flash", 0)
        b._flow_variant = s.get("variant", 0)
        b._phase_change = s.get("phaseChange", 0)
        b._visual_cast_until = s.get("castUntil", 0)
        b._visual_land_until = s.get("landUntil", 0)
        role, index = motion.state(b)
        cell = Cell(kind, role, index, b.phase(), b.face)
        motion.smooth_draw(b, layers, cell, 0, 0, role, b.phase())
        rows.append((s, layers.pose()))
    corpse = motion.Defeat(b)
    with patch.object(motion, "frame", Cell):
        for tick in range(111):
            corpse.t = tick / 60
            corpse.draw(layers, (0, 0))
            pose = layers.pose()
            if corpse.dead:
                pose["alpha"] = 0
            rows.append((dict(time=b.t+corpse.t, age=corpse.t, face=b.face, dead=True, phase=b.phase()), pose))
    return rows


def material_inputs(sheet):
    for i in range(14):
        q = i/14
        yield {}
        yield dict(vx=80)
        yield dict(flying=True, vy=-54)
        yield dict(tele=.53*(1-q), tell=.53, swing=.2)
        yield dict(warning=1.1*(1-q), pulse=1.1, tell=.42)
        yield dict(actionAge=.45*q, swing=.2)
        yield dict(actionAge=.45*q)
        yield dict(state="charge", age=1.6*q)
        yield dict(state="dizzy", age=1.3*q)
        yield dict(hurt=.28*(1-q))
        if sheet == "ogre":
            yield dict(state="windup", action="slam", tell=.53, tele=.53*(1-q))
            yield dict(state="leap", age=.7*q)
            yield dict(state="land_attack", age=.6*q)
        if sheet == "mage":
            for direction in (False, True):
                yield dict(alpha=int(q*255), fadeIn=direction, tele=.2)
        if sheet == "spider":
            yield dict(script=True, ground=False, vy=1600*q-800)


def material(cls, sheet):
    b = cls(300, 240, (0, 9005))
    rows = []
    observed = {}

    class Receiver:
        def blit(self, surface, position):
            observed["alpha"] = surface.get_alpha()/255

    original = full.draw_pose
    def capture(kind, name, role, index, face, *args):
        assert kind == cls.__name__ and name == sheet
        observed.update(role=role, index=index, face=face)
        original(kind, name, role, index, face, *args)

    with patch.object(full, "draw_pose", capture):
        for i, s in enumerate(material_inputs(sheet)):
            b.t, b.face = 2+i/60, 1 if i%2 else -1
            s.update(time=b.t, face=b.face)
            b.state = s.get("state", "idle")
            entered = b.t - s.get("age", 0)
            b._m0_state = (b.state, entered, 1., None)
            s["age"] = b.t - entered
            b.vx, b.vy = s.get("vx", 0), s.get("vy", 0)
            b.flying, b.on_ground = s.get("flying", False), s.get("ground", True)
            b.tele, b.swing = s.get("tele", 0), s.get("swing", 0)
            b._full_tell = s.get("tell", b.tele)
            b._special = dict(warning=s.get("warning", 0), pulse=s.get("pulse", 0))
            b._pixel_hurt_until = b.t+s.pop("hurt") if "hurt" in s else 0
            s["hurtUntil"] = b._pixel_hurt_until
            b._full_action_at = b.t-s.get("actionAge", 100.)
            s["actionAge"] = b.t-b._full_action_at
            b.ogre_action = s.get("action")
            b.script = True if s.get("script") else None
            b.alpha = s.get("alpha", 255)
            b._full_fade_in = s.get("fadeIn", False)
            role, index = full.boss_pose(b, sheet)
            observed.clear()
            full.draw_pose(cls.__name__, sheet, role, index, b.face, b.cx, b.y+b.h+1,
                           b.h, Receiver(), (0, 0), b.alpha)
            rows.append((s, observed.copy()))
        corpse = pixel.PixelDeath(b, sheet)
        for tick in range(90):
            corpse.t = tick / 60
            observed.clear()
            corpse.draw(Receiver(), (0, 0))
            rows.append((dict(time=b.t+corpse.t, age=corpse.t, face=b.face, dead=True), observed.copy()))
    return rows


def export_guardians(g, audit_dir):
    rng = random.getstate()
    try:
        cases = {}
        for name, sheet in full.BOSS_SHEETS.items():
            cases[name] = dict(sheet=sheet, rows=material(getattr(minibosses, name), sheet))
        for name, sheet in (("DragonBoss", "dragon"), ("KingBoss", "king")):
            cases[name] = dict(sheet=sheet, rows=major(getattr(bosses, name), sheet))
        assert set(cases) == roster.BOSSES
        (audit_dir / "guardian-traces.json").write_text(json.dumps(cases, separators=(",", ":")))
        print("Native guardian animation samples:", sum(len(x["rows"]) for x in cases.values()))
    finally:
        random.setstate(rng)
