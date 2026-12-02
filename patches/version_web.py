"""Publish each verified build at a unique URL to avoid stale browser APK caches."""
from pathlib import Path
import os,sys,shutil,re
root=Path(sys.argv[1])
revision=os.environ["GITHUB_SHA"][:12]
assert re.fullmatch(r"[a-f0-9]{12}",revision)
assert (root/"index.html").is_file()
entries=list(root.iterdir())
destination=root/"versions"/revision
destination.mkdir(parents=True,exist_ok=False)
for path in entries:
    if path.name==".nojekyll":continue
    shutil.move(str(path),str(destination/path.name))
target="versions/"+revision+"/"
(root/"index.html").write_text(
    '<!doctype html><html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url='+target+'"><title>Shangri-La Frontier</title><style>body{background:#000;color:white;font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}a{color:inherit}</style></head><body><a href="'+target+'">Shangri-La Frontier</a><script>location.replace("'+target+'"+location.search+location.hash)</script></body></html>',encoding="utf-8")
(root/"version.txt").write_text(revision+"\n",encoding="utf-8")
print("Versioned game:",target)
