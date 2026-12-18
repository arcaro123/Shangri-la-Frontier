"""Sample the installed arena pulse scheduler in isolation from random attacks."""
import json
import random
from types import SimpleNamespace

from deepcells import approved_enemy_roster, bosses, minibosses
from deepcells import boss_identity, boss_patterns, vortex_fractures


def sample(kind, fracture):
    module = bosses if kind in ("DragonBoss", "KingBoss") else minibosses
    b = getattr(module, kind)(380, 288, kind)
    b.arena, b.awake = (0, 640), True
    b.x = 380 - b.w / 2
    cues, bursts, hits = [], [], []
    p = SimpleNamespace(cx=240, cy=264,
                        hurt=lambda amount, x, g, source: hits.append([amount, x, source]))
    sim = SimpleNamespace(
        boss=b, player=p, sfx=SimpleNamespace(play=cues.append),
        expedition_state={vortex_fractures.KEY: fracture},
        burst=lambda x, y, *args: bursts.append([x, y]),
        room=SimpleNamespace(line_clear=lambda *args: clear))
    b.g = sim
    segments, events = [], []
    # Interrupt the first high-rank warning, then run two complete cycles in
    # each later phase. Gates straddle expiry of the post-transition cooldown.
    for phase, duration, gate, target in (
        (1, 295, "", "left"),
        (2, 1, "", "left"), (2, 12, "phase", "left"),
        (2, 162, "script", "left"), (2, 5, "tele", "left"),
        (2, 5, "swing", "left"), (2, 5, "", "left"),
        (2, 90, "", "hit"), (2, 35, "", "left"), (2, 85, "", "blocked"),
        (2, 650, "", "right"),
        (3, 170, "", "right"), (3, 110, "", "jump"),
        (3, 90, "", "hit"), (3, 690, "", "left"),
    ):
        b.hp = b.max_hp * (1., .50, .20)[phase-1]
        assert b.phase() == phase
        b._phase_change = float(gate == "phase")
        b.script = True if gate == "script" else None
        b.tele, b.swing = float(gate == "tele"), float(gate == "swing")
        clear = target != "blocked"
        active = getattr(b, "_special", {}).get("zones", [])
        p.cx = 475 if target == "right" else 240
        if active and target in ("hit", "jump", "blocked"):
            p.cx = active[0][0]
        p.cy = 196 if target == "jump" else 264
        segments.append([phase, duration, gate, p.cx, p.cy, clear])
        for frame in range(duration):
            cues.clear()
            bursts.clear()
            hits.clear()
            b.idle_t = 0.
            busy = boss_identity.special_busy(b)
            boss_patterns.tick(sim, 1/60)
            if boss_patterns.suppress(b):
                b.idle_t = max(.18, b.idle_t)
            now = boss_identity.special_busy(b)
            if frame % 30 and frame != duration-1 and busy == now and not (cues or bursts or hits):
                continue
            s = getattr(b, "_special", {})
            events.append([len(segments)-1, frame, now, s.get("cool", 4.5),
                           s.get("warning", 0), s.get("pulse", 0), s.get("rest", 0),
                           s.get("chain", 0), s.get("cycle", 0), b.idle_t,
                           [x for x, y, w in s.get("zones", [])],
                           cues.copy(), bursts.copy(), hits.copy()])
    return dict(fracture=fracture, segments=segments, events=events)


def export_special(g, audit_dir):
    previous = random.getstate()
    try:
        random.seed(g.seed)
        cases = {}
        for kind in sorted(approved_enemy_roster.BOSSES - {"CapitaBoss"}):
            label, shape, tell, width = boss_identity.PROFILES[kind]
            color = int.from_bytes(bytes(boss_identity.IDENTITY[kind][2]), "big")
            cases[kind] = dict(profile=[label, shape, tell, width, color],
                               runs=[sample(kind, rank) for rank in (0, 5)])
        (audit_dir / "special-traces.json").write_text(json.dumps(cases, separators=(",", ":")))
        print("Native guardian pulse samples:", sum(len(r["events"]) for c in cases.values() for r in c["runs"]))
    finally:
        random.setstate(previous)
