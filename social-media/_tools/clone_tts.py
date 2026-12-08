"""Run with /opt/vclone/bin/python: clone_tts.py <ref.wav> <outdir> <texts.json>  -> outdir/s0.wav, s1.wav ...
Chatterbox (MIT) voice cloning from the approved Robayer voice sample. Set HF_HUB_DISABLE_XET=1 for downloads."""
import json, sys, os, torchaudio as ta
from chatterbox.tts import ChatterboxTTS
ref, out, texts = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
m = ChatterboxTTS.from_pretrained(device="cpu")
for i, t in enumerate(texts):
    w = m.generate(t, audio_prompt_path=ref, exaggeration=0.5, cfg_weight=0.5)
    ta.save(os.path.join(out, f"s{i}.wav"), w, m.sr); print("voiced", i, flush=True)
