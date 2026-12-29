import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Scam or legit? quiz: 3 messages on a phone, viewer guesses, then a stamp reveals the answer. Education only.
GY = 1500
def msg(id, sender, lines, col=NV, vis=False):
    ts = ''.join(f'<text x="600" y="{1075+i*58}" font-family="Oswald" font-size="44" fill="{NV}">{l}</text>' for i, l in enumerate(lines))
    return (f'<g id="{id}" class="fb" style="opacity:{1 if vis else 0}"><rect x="560" y="860" width="420" height="620" rx="46" fill="{NV}"/>'
            f'<rect x="582" y="900" width="376" height="540" rx="24" fill="#EFEAE0"/>'
            f'<rect x="582" y="900" width="376" height="80" rx="24" fill="{col}"/>'
            f'<text x="770" y="953" text-anchor="middle" font-family="Archivo Black" font-size="32" fill="#fff">{sender}</text>'
            f'<rect x="590" y="1015" width="360" height="{len(lines)*58+36}" rx="22" fill="#fff"/>{ts}</g>')
def stamp(id, label, col, fill):
    return (f'<g id="{id}" class="fb" style="opacity:0;transform-box:fill-box;transform-origin:50% 50%">'
            f'<rect x="600" y="1315" width="340" height="100" rx="18" fill="{fill}" stroke="{col}" stroke-width="8" transform="rotate(-6 770 1365)"/>'
            f'<text x="770" y="1388" text-anchor="middle" font-family="Archivo Black" font-size="46" fill="{col}" transform="rotate(-6 770 1365)">{label}</text></g>')
scene = (FLOOR +
  msg('m1', 'Job offer 💼', ['GH₵3,000 a month!', 'Just pay GH₵150', 'registration fee', 'to start ✅'], vis=True) + stamp('s1', 'SCAM ❌', RD, '#FDECEA') +
  msg('m2', '“MoMo Support”', ['Your account will', 'be BLOCKED.', 'Send your PIN', 'to verify ⚠️']) + stamp('s2', 'SCAM ❌', RD, '#FDECEA') +
  msg('m3', 'New number', ['Hi, it’s your', 'brother 👋 New', 'number. Send', 'GH₵300, urgent!'], col=NV) + stamp('s3', 'RED FLAG 🚩', RD, '#FDECEA') +
  chip('q', 560, 1530, 420, 'SCAM or LEGIT? 🤔', NV, fill=GD, tc=NV, fs=44, h=80) +
  person('kofi', 280, GY, scale=1.3, hidden=False))
Q = "A('#q',[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'none'}],t,0.3,true);"
beats = [
 dict(say="Round two. Three new messages. Scam, or legit?", text="Round ^2.^ / *Scam* or / ^legit?^",
      js="document.querySelector('#q').style.opacity=1;" + face('kofi', 'wow', first=True) + arm('kofi', 'R', 68, -60, True)),
 dict(say="Message one. A job offer. Three thousand cedis a month. Just pay a hundred and fifty cedis registration fee.", text="Message *1:* / a job… / pay a ^fee^ first", pause=0.8),
 dict(say="Scam. Real employers pay you. They don't ask you to pay them, to get the job.", text="^SCAM.^ / Real jobs ~don't~ / ~charge~ *you.*",
      js=hide('q') + show('s1', 0, 0.35, True, 'scale(1.6)') + face('kofi', 'sad', 'wow') + arm('kofi', 'R', -60, 68)),
 dict(say="Message two. MoMo support says your account will be blocked. Send your PIN to verify.", text="Message *2:* / “Send your / ^PIN^ to verify”", pause=0.8,
      js=hide('m1') + hide('s1') + show('m2', 0.2, 0.3, True, 'translateY(60px)') + show('q', 0.4, 0.35, False) + face('kofi', 'wow', 'sad')),
 dict(say="Scam. Nobody needs your PIN. Not your network, not your bank, not anyone. Never share it.", text="^Never^ share / your *PIN.* / Not with ~anyone.~",
      js=hide('q') + show('s2', 0, 0.35, True, 'scale(1.6)') + face('kofi', 'sad', 'wow')),
 dict(say="Message three. Hi, it's your brother. New number. Send three hundred cedis, it's urgent.", text="Message *3:* / “It's your ^brother^ / new number…”", pause=0.8,
      js=hide('m2') + hide('s2') + show('m3', 0.2, 0.3, True, 'translateY(60px)') + show('q', 0.4, 0.35, False) + face('kofi', 'wow', 'sad')),
 dict(say="Red flag. Before you send anything, call your brother on the old number you know.", text="^Red^ ^flag.^ / Call the *old* / number *first.*",
      js=hide('q') + show('s3', 0, 0.35, True, 'scale(1.6)') + face('kofi', 'sad', 'wow')),
 dict(say="How many did you get right? Comment your score, out of three.", text="Your ^score?^ / Comment it, / out of *3* 👇", js=hide('m3') + hide('s3')),
 dict(say="And send this to the friend who forwards every WhatsApp offer.", text="Send to the friend who / ^forwards^ ^every^ / *WhatsApp* *offer* 😅"),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"),
          open(os.path.join(os.path.dirname(__file__), 'story_scam_or_legit_2.json'), 'w'), ensure_ascii=False); print('ok')
