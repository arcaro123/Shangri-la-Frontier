"""Original short acoustic signatures. Existing music and two-slot mixer remain unchanged."""
from pathlib import Path
import math,random,struct,subprocess,sys,wave
root=Path(sys.argv[1])/"assets/audio"
# theme, base resonances, duration, noise level, envelope character
specs=(
 ("coves",(137,205,344),.75,.22,"drip"),
 ("mines",(163,421,667),.66,.35,"metal"),
 ("panta",(110,178,256),.92,.48,"water"),
 ("gel",(293,440,587),.82,.12,"ice"),
 ("cristall",(392,588,784),.92,.06,"glass"),
 ("tron",(98,147,196),1.0,.13,"hall"),
 ("fortalesa",(128,192,320),.78,.22,"stone"),
 ("cripta",(155,233,349),.96,.28,"water"),
)
rate=22050
for j,(theme,frequencies,duration,noise,character) in enumerate(specs):
    rng=random.Random(4927+j);low=0.;n=round(rate*duration);samples=[]
    for i in range(n):
        t=i/rate;u=i/n
        low+=.055*(rng.uniform(-1,1)-low)
        sig=0.
        for k,f in enumerate(frequencies):
            onset=(k*.065 if character in ("drip","glass","ice") else k*.019)
            q=max(0.,t-onset)
            if t<onset:continue
            env=min(1.,q/.035)*math.exp(-q*(4.4+k*.7))
            glide=1.+(.016*math.sin(2*math.pi*1.6*t) if character in ("water","ice") else 0.)
            sig+=math.sin(2*math.pi*f*q*glide)*env/(k+1)
        env=math.sin(math.pi*u)**1.5
        samples.append((sig*.58+noise*low*env)*min(1.,u/.045,(1-u)/.15))
    peak=max(abs(v) for v in samples)
    temp=root/("biome_"+theme+".wav");out=temp.with_suffix(".ogg")
    with wave.open(str(temp),"wb") as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate)
        w.writeframes(b"".join(struct.pack("<h",round(v/max(.001,peak)*.22*32767)) for v in samples))
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(temp),"-c:a","libvorbis","-q:a","4",str(out)],check=True)
    temp.unlink()
print("Eight original biome sound signatures baked; existing music unchanged.")
