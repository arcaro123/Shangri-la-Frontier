"""Generate disposable migration samples with the actual Pygame serializer."""
import json
import random
from unittest.mock import patch
from deepcells.game import Game
from deepcells import persistence, vortex_routes, vortex_attunements
from deepcells.classes import CLASS_BY_ID


def samples(folder):
    old = random.getstate()
    captures = []

    def store(_path, data):
        if 'weapons' in data:
            captures.append(json.loads(json.dumps(data)))

    try:
        # Never open META_FILE or SAVE_FILE in this migration test.
        with patch.object(persistence, 'read_json', side_effect=FileNotFoundError), \
                patch.object(persistence, 'write_json', side_effect=store):
            g = Game()
            g.save = lambda *a, **k: None
            g.save_meta = lambda *a, **k: None
            records = []
            for n in range(8):
                seed = 31749 + n
                g.reset_progress(seed)
                g.expedition_state[vortex_routes.LAYOUT_KEY] = True
                g.class_id = 'tanc'
                g.player.apply_class(CLASS_BY_ID['tanc'])
                g.load_level(n)
                g.mode = 'play'
                g.player.cells = 80 + n
                g.meta.update(fragments=19, restoration=2)
                g.meta['mastery']['maca'] = 7
                g.meta['npc_memory']['iora'] = dict(trust=4, story_stage=2)
                g.expedition_state[vortex_attunements.KEY] = {f'{seed}:{n}': 'ritme'}
                g.bench = (n, *g.benches[-1])
                g.player.hp = 91
                captures.clear()
                Game.save(g)
                assert len(captures) == 1
                records.append(dict(profile=json.loads(json.dumps(g.meta)), run=captures[0]))
            (folder/'save-samples.json').write_text(json.dumps(records, ensure_ascii=False), encoding='utf-8')
            print('Pygame save migration samples:', len(records))
    finally:
        random.setstate(old)
