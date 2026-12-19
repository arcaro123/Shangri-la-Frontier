"""Campaign rules shared by contextual encounters and intermediate refuges."""
from types import SimpleNamespace

from deepcells import encounter_context as context, expedition_features as events
from deepcells import vortex_attunements as altars, vortex_encounters as special
from deepcells import vortex_gear as gear, vortex_refuge as refuge, vortex_routes as routes
from deepcells.weapons import WEAPONS
from deepcells import relics


def rules():
    scenes = {}
    for kind, title, description, a, b, prop, *_ in events.EVENTS:
        choices = [dict(label=label, detail=detail) for label, detail in zip((a, b), context.DETAILS[kind])]
        scenes[kind] = dict(title=title, description=description, choices=choices, scene=kind, prop=prop)
    for kind, (title, scene, npc, _, desc, options) in special.SPECS.items():
        choices = [dict(label=label, detail=special.describe(effect, amount), cost=cost,
                        effect=effect, amount=amount) for label, cost, effect, amount in options]
        scenes[special.PREFIX + kind] = dict(title=title, description=desc, scene=scene, npc=npc, choices=choices)
    return dict(scenes=scenes, ordinary=[e[0] for e in events.EVENTS],
                special=list(special.SPECS), preferred=context.PREF, regions=special.REGIONS,
                bonuses=[routes.BONUSES.get(i, ("cells", 0)) for i in range(8)],
                disciplines=[dict(id=k, name=altars.NAMES[k], text=altars.DETAILS[k], threshold=n)
                             for k, n in altars.UNLOCKS.items()],
                qualities=gear.NAMES, relics=relics.DATA, combos=[(sorted(keys), title) for keys, title in relics.COMBOS],
                compatible={w: [k for k in gear.AFFIXES if gear.compatible(w, k)] for w in WEAPONS},
                mutations=refuge.MUTATIONS)


def stock_samples():
    samples = []
    for seed in (0, 42, 31749, 4294967295):
        for level in range(8):
            g = SimpleNamespace(seed=seed, level_no=level, is_unlocked=lambda _: True)
            for cycle in (0, 1):
                offers = refuge.make_stock(g, cycle)
                for offer in offers:
                    offer["item"].pop("legend", None)
                samples.append(dict(seed=seed, level=level, cycle=cycle, offers=offers))
    return samples


def encounter_samples():
    """Run both options with fresh actors, testing a full and an empty purse."""
    from deepcells import vortex_routes
    samples = []
    for kind in rules()["scenes"]:
        for i in (0, 1):
            for rich in (False, True):
                prop = dict(key=kind + ":0", kind=kind, x=320, y=256, effect="event")
                player = SimpleNamespace(cx=320, cy=232, dead=False, hp=50 if rich else 100,
                                         max_hp=100, cells=120 if rich else 0, flasks=0 if rich else 2, max_flasks=2)
                g = SimpleNamespace(player=player, seed=42, level_no=0, in_hub=False, in_sanct=False,
                                    room=SimpleNamespace(line_clear=lambda *_: True, active_doors=[]),
                                    enemies=[], expedition_objects=[prop], amb_active=None, meta={"fragments": 0},
                                    expedition_state={vortex_routes.LAYOUT_KEY: True}, event_selected=prop,
                                    mode="expedition_event", save_meta=lambda: None, save=lambda: None)
                radii = []
                original = events.reveal
                try:
                    events.reveal = lambda game, x, y, radius=18: radii.append(radius)
                    events.event_resolve(g, i)
                finally:
                    events.reveal = original
                benefits = dict(special.run(g)["benefits"])
                for key in ("traveler", "missing"):
                    if g.expedition_state.get("pending_" + key):
                        benefits[key] = 25
                samples.append(dict(kind=kind, index=i, rich=rich, expected=dict(
                    done=bool(events.status(g, prop).get("done")), cells=player.cells, hp=player.hp,
                    flasks=player.flasks, fragments=g.meta["fragments"], radii=radii, benefits=benefits,
                    companion=bool(events.record(g).get("companion")), owned=relics.state(g.meta)["owned"],
                    spring=bool(context.memory(g.meta).get("spring_restored")), memorials=context.memory(g.meta)["memorials"],
                    trust={name: row["trust"] for name, row in g.meta.get("npc_memory", {}).items()})))
    return samples
