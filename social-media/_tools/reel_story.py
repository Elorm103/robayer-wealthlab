"""Illustrated "story" Reels: kinetic word-by-word text + animated SVG scene, voiced in the approved cloned voice.
Run with /opt/vclone/bin/python (HF_HUB_DISABLE_XET=1):  reel_story.py <spec.json> <out.mp4>
spec: {"scene": "<svg inner markup>", "css": "...", "beats": [{"say": "...", "text": "markup", "js": "actions using t,d"}], "handle": "@x"}
Text markup: *italic serif*, !RED HEAVY!, ^gold^, / = line break."""
import json, os, re, sys, subprocess, tempfile, html as H
HERE = os.path.dirname(os.path.abspath(__file__)); SM = os.path.dirname(HERE)
spec = json.load(open(sys.argv[1])); out = sys.argv[2]
FAKE = os.environ.get('FAKE')
if not FAKE:
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu"); REF = os.path.join(HERE, 'voice-ref/robayer-voice.wav')
dur = lambda f: float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
tmp = tempfile.mkdtemp()
CACHE = os.path.join(HERE, 'voice-cache'); os.makedirs(CACHE, exist_ok=True)
def say(text, path):
    import hashlib, shutil
    if FAKE: return 0.36*len(text.split()) + 0.5
    c = os.path.join(CACHE, hashlib.sha1(text.encode()).hexdigest()[:16] + '.wav')
    if os.path.exists(c): shutil.copy(c, path); return dur(path)
    d = _say(text, path); shutil.copy(path, c); return d
def _say(text, path):
    limit = 0.75*len(text.split()) + 2.5
    for _ in range(3):
        import torchaudio as ta; w = m.generate(text, audio_prompt_path=REF, exaggeration=0.55, cfg_weight=0.5); ta.save(path+'.raw.wav', w, m.sr)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',path+'.raw.wav','-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-2','-ar','24000',path],check=True)
        d = dur(path)
        if d <= limit: return d
        print('  retry', text[:40], flush=True)
    return d
def words(markup):
    toks = []
    for line_i, line in enumerate(markup.split('/')):
        if line_i: toks.append(('br', ''))
        for w in line.split():
            cls = 'w'
            if w[0] in '*~^' and w.count(w[0]) >= 2:
                cls += ' ' + {'*': 'it', '~': 'red', '^': 'gold'}[w[0]]; w = w.replace(w[0], '')
            toks.append((cls, w))
    return toks
t = 0.5; GAP = 0.3; clips = []; blocks = []; js = []
beats = spec['beats']
for bi, b in enumerate(beats):
    f = f'{tmp}/b{bi}.wav'; d = say(b['say'], f); clips.append((f, t))
    toks = words(b['text']); n = sum(len(w)+1 for c, w in toks if c != 'br') or 1; acc = 0; spans = []
    for c, w in toks:
        if c == 'br': spans.append('<br>'); continue
        wt = -1.0 if bi == 0 else t + 0.92*d*acc/n; acc += len(w)+1  # hook: all words on screen from frame 1
        spans.append(f'<span class="{c}" data-t="{wt:.2f}">{H.escape(w)}</span> ')
    b['_t'] = t; b['_d'] = d
    blocks.append((-1.0 if bi == 0 else t, ''.join(spans)))
    if b.get('js'): js.append(f'(function(t,d){{{b["js"]}}})({t:.2f},{d:.2f});')
    t += d + GAP + b.get('pause', 0)
T = round(t + 1.5, 2)
tb = []
for i, (st, inner) in enumerate(blocks):
    end = blocks[i+1][0] - 0.15 if i+1 < len(blocks) else T + 5
    tb.append(f'<div class="tb" data-s="{st:.2f}" data-e="{end:.2f}">{inner}</div>')
css = open(os.path.join(HERE, 'story_style.css')).read() + spec.get('css', '')
page = f'''<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body>
<img class="logo" src="LOGO"><svg class="scene" viewBox="{spec.get('viewbox','0 0 1080 1920')}" preserveAspectRatio="xMidYMid slice">{spec["scene"]}</svg>
{''.join(tb)}<div class="handle">{spec.get("handle","@robayerwealthlab")}</div>
<script>
function A(sel,kf,t,dur,first,ease){{document.querySelectorAll(sel).forEach(e=>e.animate(kf,{{delay:t*1000,duration:dur*1000,fill:first?'both':'forwards',easing:ease||'ease-out'}}));}}
document.querySelectorAll('.tb').forEach(b=>{{const s=+b.dataset.s,e=+b.dataset.e;
 b.animate([{{opacity:0}},{{opacity:1}}],{{delay:s*1000,duration:150,fill:'both'}});
 b.animate([{{opacity:1,filter:'blur(0)'}},{{opacity:0,filter:'blur(6px)'}}],{{delay:e*1000,duration:250,fill:'forwards'}});
 b.querySelectorAll('span').forEach(w=>w.animate([{{opacity:0,transform:'translateY(24px)'}},{{opacity:1,transform:'none'}}],{{delay:(+w.dataset.t)*1000,duration:260,fill:'both',easing:'ease-out'}}));}});
{''.join(js)}
</script></body></html>'''
hp = f'{tmp}/story.html'; open(hp, 'w').write(page); open(out[:-4] + '.html', 'w').write(page)
if FAKE: print('HTML', out[:-4]+'.html', T); sys.exit()
silent = f'{tmp}/silent.mp4'
subprocess.run(['node', os.path.join(HERE, 'reel_render.js'), hp, silent, str(T)], check=True, stdout=subprocess.DEVNULL)
ins = []; flt = []
for i, (f, st) in enumerate(clips):
    ins += ['-i', f]; ms = int(st*1000); flt.append(f'[{i+1}:a]adelay={ms}|{ms},aformat=channel_layouts=stereo[v{i}]')
flt.append(''.join(f'[v{i}]' for i in range(len(clips))) + f'amix=inputs={len(clips)}:normalize=0[vo]')
flt.append('[0:a]volume=0.4[pad]'); flt.append('[pad][vo]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[a]')
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',silent]+ins+['-filter_complex',';'.join(flt),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',out], check=True)
print('DONE', out, T)
