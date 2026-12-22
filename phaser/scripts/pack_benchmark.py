"""Pack the same Vite entry and original textures for a local, offline GPU run."""
import base64
import json
import re
import subprocess
from pathlib import Path


def data_url(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def pack(dist, output):
    html = (dist / "index.html").read_text()
    entry, = re.findall(r'<script type="module" crossorigin src="([^"]+)"></script>', html)
    assets = dist / "fixture"
    bundle = {
        "revision": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
        "fixture": json.loads((assets / "fixture.json").read_text()),
        "images": {p.name: data_url(p, "image/png") for p in sorted(assets.glob("*.png"))},
    }
    encoded = json.dumps(bundle, separators=(",", ":")).replace("<", r"\u003c")
    html = html.replace('src="' + entry + '"', 'src="' + data_url(dist / entry, "text/javascript") + '"')
    html = html.replace("</body>", '<script type="application/json" id="vortex-benchmark">' + encoded + '</script></body>')
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_text(html)


if __name__ == "__main__":
    pack(Path("phaser/dist"), Path("phaser-results/VORTEX-F2.html"))
