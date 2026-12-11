"""Run with /opt/vclone/bin/python (HF_HUB_DISABLE_XET=1):
reel_batch.py <specs.json> [key ...]   e.g. 2026-12-10/1
Builds voiced 1080x1920 Reels into reels/<date>-<slot>-<name>.mp4 with the approved cloned voice,
copies the post caption to the matching .txt. Skips reels already built."""
import json, os, sys, glob, subprocess, tempfile, re, torchaudio as ta
HERE = os.path.dirname(os.path.abspath(__file__)); SM = os.path.dirname(HERE)
specs = json.load(open(sys.argv[1])); keys = sys.argv[2:] or list(specs)
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu"); REF = os.path.join(HERE, 'voice-ref/robayer-voice.wav')
logo = 'data:image/png;base64,' + __import__('base64').b64encode(open(os.path.join(SM, '..', 'assets/branding/logo/logo-mark-dark.png'), 'rb').read()).decode()
dur = lambda f: float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
CACHE = os.path.join(HERE, 'voice-cache'); os.makedirs(CACHE, exist_ok=True)
def say(text, path):
    import hashlib, shutil
    c = os.path.join(CACHE, 'b' + hashlib.sha1(text.encode()).hexdigest()[:16] + '.wav')
    if os.path.exists(c): shutil.copy(c, path); return dur(path)
    d = _say(text, path); shutil.copy(path, c); return d
def _say(text, path):
    words = len(text.split()); limit = 0.75*words + 2.5
    for attempt in range(3):
        w = m.generate(text, audio_prompt_path=REF, exaggeration=0.5, cfg_weight=0.5)
        ta.save(path + '.raw.wav', w, m.sr)
        # trim leading/trailing silence, normalise loudness
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',path+'.raw.wav','-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-2','-ar','24000',path],check=True)
        d = dur(path)
        if d <= limit: return d
        print(f'  retry (too long {d:.1f}s > {limit:.1f}s): {text[:40]}', flush=True)
    return d
CSS = open(os.path.join(HERE, 'reel_style.css')).read()
for key in keys:
    date, slot = key.split('/'); post = [p for p in glob.glob(f'{SM}/{date}/{slot}-*.jpg')][0]
    name = os.path.basename(post)[:-4]; out = f'{SM}/reels/{date}-{name}.mp4'
    if os.path.exists(out): print('exists', out); continue
    print('BUILD', key, name, flush=True); tmp = tempfile.mkdtemp()
    # utterance timeline
    t = 0.4; GAP = 0.35; clips = []; html = []
    slides = specs[key]
    starts = []
    for si, s in enumerate(slides):
        seq = ([s['say']] if s.get('say') else []) + [it['say'] for it in s.get('items', [])]
        times = []
        for u in seq:
            f = f'{tmp}/u{len(clips)}.wav'; d = say(u, f); clips.append((f, t)); times.append(t); t += d + GAP
        if not seq: times = [t]; t += 2.5
        starts.append(times)
        s['_times'] = times
    T = round(t + 1.8, 2)
    for si, s in enumerate(slides):
        a = 0 if si == 0 else max(0, s['_times'][0] - 0.25); b = (slides[si+1]['_times'][0] - 0.25) if si + 1 < len(slides) else T
        # Hook: fully on screen from the very first frame (no fade-in), with a slow push-in, so scrollers see the point at once.
        anim = f"animation:{'stay' if si == len(slides)-1 else ('first' if si == 0 else 'show')} {b-a:.2f}s {a:.2f}s both"
        if s['type'] == 'hook': inner = f'<div class="tag">{s["tag"]}</div><h1>{s["h"]}</h1>'
        elif s['type'] == 'big': inner = f'<h1 class="b">{s["h"]}</h1><div class="p">{s["p"]}</div>'
        elif s['type'] == 'cta': inner = f'<h1 class="b">{s["h"]}</h1><div class="cta">{s["btn"]}' + (f'<small>{s["small"]}</small>' if s['small'] else '') + '</div>'
        else:
            off = 1 if s.get('say') else 0
            items = ''.join(f'<div class="li" style="animation:pop .45s {s["_times"][i+off]:.2f}s both"><span class="n">{i+1}</span><span>{it["t"]}</span></div>' for i, it in enumerate(s['items']))
            inner = f'<h2>{s["h"]}</h2>{items}'
        html.append(f'<div class="sc{" hk" if si == 0 and s["type"] == "hook" else ""}" style="{anim}">{inner}</div>')
    kente = '<svg viewBox="0 0 360 360" width="100%" height="100%" fill="none" stroke-linecap="round"><path d="M40 -10 C 120 120, 240 180, 380 190" stroke="#206F34" stroke-width="22"/><path d="M90 -10 C 160 90, 260 130, 380 135" stroke="#E6AF19" stroke-width="14"/><path d="M140 -10 C 200 60, 280 85, 380 85" stroke="#B5332E" stroke-width="8"/></svg>'
    page = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="bar" style="animation:grow {T}s linear forwards"></div><div class="kente">{kente}</div><div class="top"><img src="LOGO"><div class="brand">ROBAYER<span>WEALTHLAB</span></div></div>{"".join(html)}<div class="foot">WHERE SMALL MONEY BUILDS BIG FUTURES</div></body></html>'
    hp = f'{tmp}/reel.html'; open(hp, 'w').write(page); silent = f'{tmp}/silent.mp4'
    subprocess.run(['node', os.path.join(HERE, 'reel_render.js'), hp, silent, str(T)], check=True, stdout=subprocess.DEVNULL)
    ins = []; flt = []
    for i, (f, st) in enumerate(clips):
        ins += ['-i', f]; ms = int(st*1000); flt.append(f'[{i+1}:a]adelay={ms}|{ms},aformat=channel_layouts=stereo[v{i}]')
    flt.append(''.join(f'[v{i}]' for i in range(len(clips))) + f'amix=inputs={len(clips)}:normalize=0,volume=1.0[vo]')
    flt.append('[0:a]volume=0.45[pad]'); flt.append('[pad][vo]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[a]')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',silent]+ins+['-filter_complex',';'.join(flt),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',out], check=True)
    subprocess.run(['cp', post[:-4] + '.txt', out[:-4] + '.txt'])
    print('DONE', out, T, 's', flush=True)
