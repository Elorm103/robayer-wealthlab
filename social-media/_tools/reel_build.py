#!/usr/bin/env python3
"""Usage: reel_build.py <template.html> <script.json> <out.mp4> [voice]
script.json: {"scenes":[{"text":"...","marks":[fractions where items pop]}...]}
Synthesizes each scene with Piper, times the template to the voice, renders, mixes voice over a soft pad."""
import json,subprocess,sys,os,tempfile
tpl,spec,out=sys.argv[1:4]; voice=sys.argv[4] if len(sys.argv)>4 else 'robayer'
here=os.path.dirname(os.path.abspath(__file__)); vdir=os.path.join(here,'voices')
sc=json.load(open(spec))['scenes']; tmp=tempfile.mkdtemp(); GAP=0.5; LEAD=0.4
t=LEAD; starts=[]; durs=[]; wavs=[]
if voice=='robayer':  # cloned brand voice (approved by the user on 2026-12-08)
    json.dump([s['text'] for s in sc],open(f'{tmp}/texts.json','w'))
    subprocess.run(['/opt/vclone/bin/python',os.path.join(here,'clone_tts.py'),os.path.join(here,'voice-ref/robayer-voice.wav'),tmp,f'{tmp}/texts.json'],check=True,env={**os.environ,'HF_HUB_DISABLE_XET':'1'},stderr=subprocess.DEVNULL)
    for i in range(len(sc)):
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{tmp}/s{i}.wav','-af','loudnorm=I=-16:TP=-2','-ar','24000',f'{tmp}/n{i}.wav'],check=True)
for i,s in enumerate(sc):
    w=f'{tmp}/n{i}.wav' if voice=='robayer' else f'{tmp}/s{i}.wav'
    if voice!='robayer':
        subprocess.run([sys.executable,'-m','piper','-m',f'{vdir}/{voice}.onnx','-f',w],input=s['text'].encode(),check=True,capture_output=True)
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',w]))
    starts.append(t); durs.append(d); wavs.append(w); t+=d+GAP
T=round(t+1.5,2)
# scene windows: visual scene k runs from its voice start (first at 0) to the next scene's start
vs=[0]+[s-0.2 for s in starts[1:]]; ve=vs[1:]+[T]
v={'T':T}
for k in range(4): v[f's{k+1}']=round(vs[k],2); v[f'd{k+1}']=round(ve[k]-vs[k],2)
for j,f in enumerate(sc[1]['marks']): v[f'r{j+1}']=round(starts[1]+f*durs[1],2)
for j,f in enumerate(sc[2]['marks']): v[f'l{j+1}']=round(starts[2]+f*durs[2],2)
html=open(tpl).read()
for k,x in v.items(): html=html.replace('{'+k+'}',str(x))
hp=f'{tmp}/reel.html'; open(hp,'w').write(html)
silent=f'{tmp}/silent.mp4'
subprocess.run(['node',os.path.join(here,'reel_render.js'),hp,silent,str(T)],check=True)
# voice track: each scene delayed to its start; pad quieter under voice
ins=[]; flt=[]
for i,w in enumerate(wavs):
    ins+=['-i',w]; ms=int(starts[i]*1000); flt.append(f'[{i+1}:a]adelay={ms}|{ms},aformat=channel_layouts=stereo[v{i}]')
n=len(wavs)
flt.append(''.join(f'[v{i}]' for i in range(n))+f'amix=inputs={n}:normalize=0,volume=1.25[vo]')
flt.append('[0:a]volume=0.45[pad]'); flt.append('[pad][vo]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[a]')
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',silent]+ins+['-filter_complex',';'.join(flt),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',out],check=True)
print('wrote',out,'duration',T,'voice',voice)
