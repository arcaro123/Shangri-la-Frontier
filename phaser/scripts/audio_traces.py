"""Observe the installed sound.py and browser_audio.py on the arena script."""
import json
from types import SimpleNamespace
from unittest.mock import patch

import pygame
from arena_reference import configure, SCRIPT, tick
from deepcells import browser_audio, sound


def export_audio_traces(out):
    display = pygame.display.set_mode
    with patch.object(pygame.display, "set_mode", lambda size, *args, **kw: display(size, 0)):
        game, _ = configure()

    requests, plays, gains, excluded = [], [], [], []
    # Keep both the real native mixer and its browser channel. Stand in only
    # for the JS output device and the wall clock in this deterministic run.
    def record(slot, path, loop, gain):
        if slot == 1:
            plays.append([i + 1, path, gain])

    bridge = SimpleNamespace(available=lambda: True, play=record,
                             gain=lambda *a: None, stop=lambda *a: None)
    window = SimpleNamespace(shangriAudio=bridge)
    i = 0
    clock = SimpleNamespace(monotonic=lambda: (i + 1) / 60)
    with patch.object(browser_audio, "platform", SimpleNamespace(window=window)), \
         patch.object(sound, "sys", SimpleNamespace(platform="emscripten")), \
         patch.object(sound, "time", clock):
        sfx = sound.Sfx()
        assert sfx.native_web
        sfx.set_volume(game.opts["vol"])
        sfx.set_music_volume(game.opts["music"])
        # Pick the first eligible variant in both test mixers. The actual
        # game randomly chooses from all variants except the previous one.
        sfx.rng = SimpleNamespace(choice=lambda options: options[0])

        def request(name):
            # The prototype has no randomized loot or collection system.
            if name == "coin":
                excluded.append([i + 1, name])
                return
            requests.append([i + 1, name])
            sfx.play(name)

        game.sfx.play = request
        for i in range(len(SCRIPT)):
            tick(game, i)
            sfx.update_music("coves", bool(game.boss), 1 / 60)
            if not gains or sfx.current_gain != gains[-1][1]:
                gains.append([i + 1, sfx.current_gain])

    trace = dict(ticks=len(SCRIPT), requests=requests, plays=plays,
                 gains=gains, excludedLoot=excluded)
    (out / "audio-traces.json").write_text(json.dumps(trace))
    print("Arena audio:", len(requests), "combat cues,", len(plays), "admitted,",
          len(excluded), "loot cues excluded")
