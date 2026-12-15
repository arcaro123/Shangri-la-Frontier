"""Generate a restrained cloth/air roll, and package native browser sound files."""
from pathlib import Path
import sys, wave, struct, random, math, json, shutil, subprocess
root=Path(sys.argv[2])
def roll():
    p=root/"assets/audio/roll.wav"
    rate=44100;n=int(rate*.29);rng=random.Random(8491);low=0.;slow=0.
    values=[]
    for i in range(n):
        t=i/n
        # A single soft swell with a quick release; no repeating hits or buzzy tone.
        low+=.11*(rng.uniform(-1,1)-low)
        slow+=.025*(low-slow)
        envelope=math.sin(math.pi*t)**1.7*(1-.38*t)
        values.append((low-.65*slow)*envelope)
    peak=max(abs(v) for v in values)
    data=b"".join(struct.pack("<h",round(v/peak*.27*32767)) for v in values)
    with wave.open(str(p),"wb") as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(data)
    ogg=p.with_suffix(".ogg")
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(p),"-c:a","libvorbis","-q:a","5",str(ogg)],check=True)
    p.unlink()
    # This one action had been sharing the enemies' dash effect.
    path=root/"deepcells/entities.py"
    source=path.read_text(encoding="utf-8")
    old='g.sfx.play("dash")\n            self.stats["rolls"] += 1'
    new='g.sfx.play("roll")\n            self.stats["rolls"] += 1'
    assert source.count(old)==1,"Roll sound call changed"
    path.write_text(source.replace(old,new),encoding="utf-8")
    # Original short melodic cues: six distinct timbres and rhythms,
    # normalized to a restrained peak. The existing two-channel mixer
    # still prevents overlapping effects and retains its priority rules.
    cues={
        "mutation":((294,392,494),.33,.045,2.0),
        "forge":((196,392,579),.37,.028,2.7),
        "trade":((392,523,659),.29,.040,1.3),
        "route":((147,220,330),.46,.065,1.5),
        "project":((262,330,392,523),.54,.065,1.1),
        "mastery":((330,440,554,660),.62,.078,1.4),
    }
    for key,(notes,dur,spacing,harmonic) in cues.items():
        rate=22050;n=round(rate*dur);samples=[]
        for i in range(n):
            t=i/rate;v=0.
            for j,f in enumerate(notes):
                u=t-j*spacing
                if u<0:continue
                env=min(1.,u/.014)*math.exp(-u*(8+j*.8))
                v+=env*(math.sin(2*math.pi*f*u)+.18*math.sin(2*math.pi*f*harmonic*u))/(1+j*.35)
            samples.append(v*min(1.,max(0.,(dur-t)/.055)))
        peak=max(.001,max(map(abs,samples)))
        tmp=root/"assets/audio"/("vortex_"+key+".wav")
        with wave.open(str(tmp),"wb") as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate)
            w.writeframes(b"".join(struct.pack("<h",round(v/peak*.25*32767)) for v in samples))
        subprocess.run(["ffmpeg","-v","error","-y","-i",str(tmp),"-c:a","libvorbis","-q:a","4",str(tmp.with_suffix(".ogg"))],check=True)
        tmp.unlink()
    def duration(p):
        if p.suffix==".wav":
            with wave.open(str(p),"rb") as w:return w.getnframes()/w.getframerate()
        b=p.read_bytes()
        start=b.index(b"\x01vorbis")
        rate=int.from_bytes(b[start+12:start+16],"little")
        assert 8000<=rate<=192000,(p,rate)
        pos=0;last=0
        while pos+27<=len(b):
            assert b[pos:pos+4]==b"OggS",(p,pos)
            granule=int.from_bytes(b[pos+6:pos+14],"little")
            if granule!=2**64-1:last=max(last,granule)
            count=b[pos+26];pos+=27+count+sum(b[pos+27:pos+27+count])
        assert last>0 and pos==len(b),(p,last,pos)
        return last/rate
    lengths={}
    for folder in ("audio","music"):
        for p in (root/"assets"/folder).iterdir():
            if p.suffix in (".ogg",".wav"):lengths[folder+"/"+p.name]=duration(p)
    (root/"assets/native_audio_lengths.json").write_text(json.dumps(lengths),encoding="utf-8")
    assert .28<=lengths["audio/roll.ogg"]<=.30
    print("New roll cue and",len(lengths),"native audio durations verified.")
def publish():
    assets=root/"assets";web=root/"build/web"
    files=json.loads((assets/"native_audio_lengths.json").read_text())
    for name in files:
        dest=web/"native-audio"/name;dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(assets/name,dest)
    shutil.copyfile(Path(__file__).with_name("native_audio.js"),web/"native_audio.js")
    html=web/"index.html";s=html.read_text(encoding="utf-8")
    assert "</head>" in s
    html.write_text(s.replace("</head>",'<script src="native_audio.js"></script>\n</head>',1),encoding="utf-8")
if sys.argv[1]=="prepare":roll()
elif sys.argv[1]=="publish":publish()
else:raise ValueError(sys.argv[1])
