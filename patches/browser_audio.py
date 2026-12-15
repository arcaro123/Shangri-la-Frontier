"""Native web audio bridge; the two exclusive slots are owned by JavaScript."""
import json
import time
from pathlib import Path
import platform

ROOT=Path(__file__).resolve().parent.parent/"assets"
DURATIONS=json.loads((ROOT/"native_audio_lengths.json").read_text(encoding="utf-8"))

def available():
    try:return bool(platform.window.shangriAudio.available())
    except Exception:return False

class BrowserSound:
    def __init__(self,path):
        self.path=Path(path).relative_to(ROOT).as_posix()
        if self.path not in DURATIONS:raise OSError(path)
        self.volume=1.
    def set_volume(self,v):self.volume=max(0.,min(1.,v))
    def get_length(self):return DURATIONS[self.path]

class BrowserChannel:
    def __init__(self,slot):
        self.slot=slot;self.volume=1.;self.sound=None;self.until=0.
    def play(self,sound,loops=0,fade_ms=0):
        self.stop()
        self.sound=sound
        self.until=float("inf") if loops==-1 else time.monotonic()+sound.get_length()
        platform.window.shangriAudio.play(self.slot,sound.path,loops==-1,self.volume*sound.volume)
    def stop(self):
        platform.window.shangriAudio.stop(self.slot)
        self.sound=None;self.until=0.
    def set_volume(self,v):
        value=max(0.,min(1.,v))
        if abs(value-self.volume)<.001:return
        self.volume=value
        if self.sound is not None:
            platform.window.shangriAudio.gain(self.slot,self.volume*self.sound.volume)
    def get_busy(self):return self.sound is not None and time.monotonic()<self.until
