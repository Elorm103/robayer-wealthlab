import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Phone on the right, Kofi on the left. Apps fill the phone, then make way for the three ebooks, then the bundle.
PX, PY, PW, PH = 470, 700, 470, 800
phone = (f'<g id="phone" class="fb" style="opacity:0"><rect x="{PX+12}" y="{PY+14}" width="{PW}" height="{PH}" rx="56" fill="rgba(0,0,0,.2)"/>'
         f'<rect x="{PX}" y="{PY}" width="{PW}" height="{PH}" rx="56" fill="#161412"/>'
         f'<rect x="{PX+22}" y="{PY+60}" width="{PW-44}" height="{PH-110}" rx="20" fill="#F4F1EA"/>'
         f'<rect x="{PX+PW/2-50}" y="{PY+24}" width="100" height="14" rx="7" fill="#333"/></g>')
APPS = [('TikTok', '🎵', '#111'), ('WhatsApp', '💬', '#25A244'), ('Music', '🎧', '#E0457B'),
        ('Netflix', '🎬', '#C0262D'), ('Photos', '📷', '#F2A73B'), ('Games', '🎮', '#5B5FD6')]
apps = ''
for i, (name, emo, col) in enumerate(APPS):
    x = PX + 50 + (i % 2) * 200; y = PY + 110 + (i // 2) * 210
    apps += (f'<g id="a{i}" class="fb" style="opacity:0"><rect x="{x}" y="{y}" width="170" height="150" rx="34" fill="{col}"/>'
             f'<text x="{x+85}" y="{y+98}" text-anchor="middle" font-size="68">{emo}</text>'
             f'<text x="{x+85}" y="{y+188}" text-anchor="middle" font-family="Oswald" font-size="30" fill="#1E2A3F">{name}</text></g>')
IMG = ['small-cedis-big-wealth', 'treasury-bills-made-simple', GSEIMG]
shelf = f'<g id="lib" class="fb" style="opacity:0"><text x="{PX+PW/2}" y="{PY+140}" text-anchor="middle" font-family="Archivo Black" font-size="30" fill="#206F34">MY MONEY LIBRARY 📚</text></g>'
covers = ''.join(book(f'b{i+1}', PX + 40 + (i % 2) * 200, PY + 180 + (i // 2) * 280, ['B'], NV, w=180, h=240, img=IMG[i]) for i in range(2))
covers += book('b3', PX + PW/2 - 90, PY + 460, ['B'], NV, w=180, h=240, img=IMG[2])
bundle = (book('bun', PX + 35, PY + 120, ['B'], NV, w=400, h=600, img='financial-literacy-bundle') +
          f'<g id="price" class="fb" style="opacity:0"><g transform="rotate(-8 900 1420)"><circle cx="900" cy="1420" r="125" fill="{RD}"/>'
          f'<text x="900" y="1390" text-anchor="middle" font-family="Oswald" font-size="34" fill="#fff" text-decoration="line-through">GH₵139.97</text>'
          f'<text x="900" y="1452" text-anchor="middle" font-family="Archivo Black" font-size="40" fill="#fff">GH₵99.99</text></g></g>')
scene = FLOOR + phone + apps + shelf + covers + bundle + person('kofi', 230, 1560)
app_in = ''.join(show(f'a{i}', 0.15 + i * 0.32, 0.35, True, 'scale(.5)') for i in range(6))
app_dim = ''.join(f"A('#a{i}',[{{opacity:1}},{{opacity:0.25}}],t+0.2,0.4,false);" for i in range(6))
app_out = ''.join(hide(f'a{i}') for i in range(6))
beats = [
 dict(say="Young Ghanaian, what is actually inside your phone?", text="What's *inside* / your ^phone?^", js="A('#kofi',[{transform:'" + T(230, 1560, 1) + "'},{transform:'" + T(230, 1560, 1) + "'}],t-0.6,0.01,true);" + show('phone', -0.6, 0.01, True, 'none') + arm('kofi', 'R', 68, -20, True)),  # whole scene on screen from frame 1
 dict(say="TikTok. WhatsApp. Music. Netflix. Photos. Games.", text="TikTok. WhatsApp. / Music. Netflix…", js=app_in),
 dict(say="But where is your financial knowledge?", text="But where is your / ~financial~ ~knowledge?~", js=app_dim + face('kofi', 'wow', 'happy', True) + arm('kofi', 'R', -20, 10)),
 dict(say="Your phone can do more than entertain you. It can be your personal money library.", text="Make your phone / your *money* ^library^ 📚", js=app_out + show('lib', 0.3) + ''.join(show(f'b{i+1}', 0.7 + i * 0.4, 0.4, True, 'translateY(60px)') for i in range(3)) + face('kofi', 'happy', 'wow')),
 dict(say="Start with small cedis. Understand treasury bills. And learn how to buy shares on the Ghana Stock Exchange.", text="Small cedis. T-bills. / ^Shares^ on the *GSE.*", js=arm('kofi', 'R', 10, -40)),
 dict(say="Get all three ebooks in the Financial Literacy Bundle. Not one hundred and thirty nine cedis, but ninety nine cedis, ninety nine.", text="All *three* in the / ^bundle^", js=hide('lib') + ''.join(hide(f'b{j+1}') for j in range(3)) + show('bun', 0.4, 0.5, True, 'translateY(60px) scale(.9)') + show('price', 2.2, 0.35, True, 'scale(2)') + face('kofi', 'wow', 'happy')),
 dict(say="Delivered instantly to your phone. Start your library today, with the link in our bio.", text="Start your / *library* ^today^ 👇", js=face('kofi', 'happy', 'wow') + arm('kofi', 'L', 112, 200, True)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_digital_library.json'), 'w'), ensure_ascii=False); print('ok')
