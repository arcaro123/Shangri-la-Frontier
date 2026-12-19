"""Verify the unmuted production preview in an independent browser session."""
import argparse
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Observe original Web Audio calls without changing Phaser's audio graph.
# A tap on the master node measures actual PCM, before the hardware device.
PROBE = """
const audio = window.audioProbe = { decoded: {}, starts: [], outputPeak: 0 };
const files = new WeakMap(), clips = new WeakMap();
const response = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'response');
Object.defineProperty(XMLHttpRequest.prototype, 'response', {
  ...response, get() {
    const data = response.get.call(this);
    if (data instanceof ArrayBuffer && this.responseURL.endsWith('.ogg'))
      files.set(data, this.responseURL.split('/fixture/').pop());
    return data;
  }
});
const decode = BaseAudioContext.prototype.decodeAudioData;
BaseAudioContext.prototype.decodeAudioData = function(data, success, failure) {
  const path = files.get(data);
  if (!path) return decode.call(this, data, success, failure);
  return decode.call(this, data, buffer => {
    clips.set(buffer, path);
    const samples = buffer.getChannelData(0);
    let peak = 0;
    for (let i=0; i<samples.length; i+=32) peak = Math.max(peak, Math.abs(samples[i]));
    audio.decoded[path] = {duration:buffer.duration, peak};
    success(buffer);
  }, failure);
};
const start = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start = function(...args) {
  const result = start.apply(this, args);
  const path = clips.get(this.buffer);
  if (path) audio.starts.push({path, state:this.context.state, at:args[0]});
  return result;
};
const connect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function(target, ...args) {
  const result = connect.call(this, target, ...args);
  if (target instanceof AudioDestinationNode) {
    const tap = this.context.createAnalyser();
    connect.call(this, tap);
    const samples = new Float32Array(tap.fftSize);
    setInterval(() => {
      tap.getFloatTimeDomainData(samples);
      for (const x of samples) audio.outputPeak = Math.max(audio.outputPeak, Math.abs(x));
    }, 25);
  }
  return result;
};
"""


def check(url, executable_path, spec):
    paths = list(spec["music"].values())
    for cue in spec["events"].values():
        paths.extend(cue["clips"])
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=executable_path,
                                     args=["--use-gl=angle", "--use-angle=swiftshader",
                                           "--enable-unsafe-swiftshader",
                                           "--autoplay-policy=user-gesture-required"])
        page = browser.new_page(viewport={"width": 960, "height": 540})
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.add_init_script(PROBE)
        page.goto(url + "?sala=1")
        page.wait_for_function("window.vortexPreview?.ready", timeout=60000)
        before = page.evaluate("window.audioProbe")
        assert not before["starts"], before["starts"]
        assert set(before["decoded"]) == set(paths), set(paths) - set(before["decoded"])
        for path, stats in before["decoded"].items():
            assert stats["duration"] > 0 and stats["peak"] > .0001, (path, stats)
        # A click in the arena is now an attack, which can suppress the roll
        # through the native one-channel priority gate. Unlock via the menu.
        page.mouse.click(898, 25)
        menu = page.locator("dialog.vx-loadout")
        menu.wait_for(timeout=5000)
        page.keyboard.press("Escape")
        menu.wait_for(state="detached", timeout=5000)
        page.wait_for_function("path=>audioProbe.starts.some(s=>s.path===path)",
                               arg=spec["music"]["combat"])
        page.keyboard.press("c")
        page.wait_for_function("path=>audioProbe.starts.some(s=>s.path===path)",
                               arg=spec["events"]["roll"]["clips"][0])
        page.wait_for_function("audioProbe.outputPeak > .0001")
        result = page.evaluate("window.audioProbe")
        browser.close()
    assert not errors, errors
    assert all(s["state"] == "running" for s in result["starts"]), result["starts"]
    result["startsBeforeGesture"] = len(before["starts"])
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path("phaser/dist"))
    parser.add_argument("--executable-path")
    args = parser.parse_args()
    fixture = json.loads((args.root / "fixture/fixture.json").read_text())
    spec = fixture["audio"]
    sources = {path: "music/" + key + ".ogg" for key, path in spec["music"].items()}
    for cue in spec["events"].values():
        for path in cue["clips"]:
            sources[path] = "audio/" + Path(path).name
    for path, source in sources.items():
        assert (args.root / "fixture" / path).read_bytes() == (Path("game/assets") / source).read_bytes(), path
    handler = functools.partial(Handler, directory=str(args.root.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            result = check(f"http://127.0.0.1:{server.server_port}/", args.executable_path, spec)
        finally:
            server.shutdown()
    out = Path("phaser-results")
    out.mkdir(exist_ok=True)
    (out / "audio.json").write_text(json.dumps(result, indent=2))
    print("Audio:", len(sources), "original OGG files decoded. Combat music and roll played.",
          "Master peak", round(result["outputPeak"], 5))


if __name__ == "__main__":
    main()
