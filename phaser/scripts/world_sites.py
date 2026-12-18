"""Use the installed generator and biome rules without a player or save."""
from types import SimpleNamespace

from deepcells import biome_dynamic, vortex_fractures


def sites(room, n, seed, objects):
    # The first two sites and their delays are shared across ranks. Export
    # their superset, so one layout also serves the longer fracture cycles.
    g = SimpleNamespace(
        room=room, seed=seed, level_no=n, expedition_state={vortex_fractures.KEY: 4},
        level_traps=[SimpleNamespace(x=o["x"], y=o["y"]) for o in objects if o["kind"] == "trap"],
        benches=[(o["x"], o["y"]) for o in objects if o["kind"] == "bench"],
        enemies=[SimpleNamespace(boss=True, arena=(o["left"], o["right"]), floor_px=o["y"])
                 for o in objects if o["kind"] == "boss"])
    assert vortex_fractures.rank(g) == 4
    result = []
    for o in biome_dynamic.generate(g):
        name, warn, active, opened, color, slow, reward = biome_dynamic.RULES[o["theme"]]
        result.append(dict(key=o["key"], theme=o["theme"], x=o["x"], y=o["y"], delay=o["delay"],
                           name=name, warning=warn, active=active, open=opened,
                           color=color, slow=slow, reward=reward))
    return result
