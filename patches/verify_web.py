"""Verify the generated Pygbag archive contains the actual patched game."""
from pathlib import Path
import zipfile
import sys
game=Path(sys.argv[1])
web=game/"build/web"
apks=list(web.rglob("*.apk"))
assert apks,"No game archive"
targets=["deepcells/enemy_motion.py","deepcells/pixel_enemies.py","deepcells/game.py","deepcells/browser_pointer.py","main.py","deepcells/browser_audio.py","deepcells/entities.py","assets/audio/roll.ogg","assets/native_audio_lengths.json","deepcells/map_art.py","deepcells/sound.py","deepcells/sprites.py",
         "assets/props.png","assets/sanctuary/chronicle.png","assets/sanctuary/settings.png","assets/sanctuary/altar.png"]
targets += ["deepcells/ascension.py","deepcells/progression.py","deepcells/tree_ui.py","deepcells/exploration.py","deepcells/encounter_context.py","deepcells/narrative.py","deepcells/boss_identity.py","deepcells/biome_identity.py","deepcells/recovery.py"]
targets += ["assets/audio/biome_"+theme+".ogg" for theme in ("coves","mines","panta","gel","cristall","tron","fortalesa","cripta")]
targets += ["deepcells/enemy_animation_upgrade.py","deepcells/archer_pose_timing.py","deepcells/pixel_enemies.py"]
targets += ["deepcells/combat_flow.py"]
targets += ["deepcells/weapon_mastery.py"]
targets += ["deepcells/sanctuary_life_upgrade.py"]
targets += ["deepcells/rare_landmarks.py"]
targets += ["assets/art_revision/hub_archive_3_share.png","assets/art_revision/site_routes_0.png","assets/art_revision/site_tides_1.png"]
targets += ["deepcells/field_bestiary.py"]
targets += ["deepcells/environment_finish.py"]
targets += ["assets/environment_style/"+theme+"_"+str(v)+".png" for theme in ("coves","mines","panta","gel","cristall","tron","fortalesa","cripta") for v in range(3)]
targets += ["deepcells/exceptional_enemies.py","assets/exceptional/archer_attack.png","assets/exceptional/knight_attack.png","assets/exceptional/mage_special.png"]
targets += ["deepcells/guardian_challenges.py"]
targets += ["deepcells/cinematic_transitions.py"]
targets += ["deepcells/interface_theme.py"]
targets += ["deepcells/environment_lighting.py"]
targets += ["deepcells/full_enemy_animation.py"]
targets += ["deepcells/approved_enemy_roster.py","deepcells/vortex_motion.py","deepcells/vortex_animation.py"]
assert (web/"loading-menu.png").is_file() and "dc-loading-bridge" in (web/"index.html").read_text(encoding="utf-8")
targets += [str(p.relative_to(game)) for p in (game/"assets/pixel/ascension").glob("*.png")]
targets += [str(p.relative_to(game)) for p in (game/"assets").glob("door_*.png")]
targets += [str(p.relative_to(game)) for p in (game/"assets").glob("chest_*.png")]
for apk in apks:
    with zipfile.ZipFile(apk) as z:
        names=z.namelist()
        forbidden={"meta.json","settings.json","savegame_arquitectura.json"}
        assert not any(Path(n).name.removesuffix(".previous") in forbidden for n in names),"Test/user saves in web archive"
        if not any(n.endswith("deepcells/map_art.py") for n in names):continue
        for target in targets:
            matches=[n for n in names if n==target or n.endswith("/"+target)]
            assert matches,(apk,target,"missing from archive")
            assert any(z.read(n)==(game/target).read_bytes() for n in matches),(apk,target,"different from patched source")
        print("Verified",len(targets),"patched sources and sprites inside",apk)
        break
else:raise AssertionError("Game archive did not contain map module")
