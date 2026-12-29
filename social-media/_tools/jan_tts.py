"""Voice all January beats with the approved cloned voice into voice-cache (same cache keys as reel_story.py). arg: i n = shard"""
import sys, os, hashlib, subprocess, torch
torch.set_num_threads(2)
from jan_scripts import S, spoken
from chatterbox.tts import ChatterboxTTS
import torchaudio as ta
i0, n = int(sys.argv[1]), int(sys.argv[2]); m = ChatterboxTTS.from_pretrained(device='cpu')
dur = lambda f: float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
for k, (nm, beats) in list(S.items())[i0::n]:
    for b in beats:
        t = spoken(b); c = f"voice-cache/{hashlib.sha1(t.encode()).hexdigest()[:16]}.wav"
        if os.path.exists(c): continue
        best = None; W = len(t.split())
        for _ in range(3):
            raw = f'/tmp/raw{i0}.wav'; tmp = f'/tmp/cl{i0}.wav'
            ta.save(raw, m.generate(t, audio_prompt_path='voice-ref/robayer-voice.wav', exaggeration=0.55, cfg_weight=0.5), m.sr)
            subprocess.run(['ffmpeg','-y','-loglevel','error','-i',raw,'-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-2','-ar','24000',tmp],check=True)
            d = dur(tmp); off = abs(d - 0.37*W)
            if best is None or off < best[0]: best = (off, open(tmp,'rb').read(), d)
            if 0.22*W + 0.2 <= d <= 0.6*W + 1.5: break
        open(c,'wb').write(best[1]); print(k, round(best[2],1), W, t[:50], flush=True)
print('SHARD DONE', i0)
