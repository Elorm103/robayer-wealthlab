"""Render a hook cover (1080x1920 JPG) for every Reel in cover_hooks.H into reels/<name>.cover.jpg.
Themes and layouts rotate so neighbouring covers in the grid look different.
Usage: python3 cover_render.py [name ...]"""
import os, sys, json, base64, subprocess, tempfile, html, re
HERE = os.path.dirname(os.path.abspath(__file__)); SM = os.path.dirname(HERE)
sys.path.insert(0, HERE); from cover_hooks import H
names = sys.argv[1:] or list(H)
b64 = lambda p, t: f'data:{t};base64,' + base64.b64encode(open(p, 'rb').read()).decode()
LOGO_D = b64(os.path.join(SM, '..', 'assets/branding/logo/logo-mark-dark.png'), 'image/png')
cov = lambda n: b64(os.path.join(HERE, 'covers', n + '.jpg'), 'image/jpeg')
# Reels that feature a book: show the real cover.
BOOK = {'shares-101': 'understanding-the-ghana-stock-exchange', 'shares-steps': 'understanding-the-ghana-stock-exchange',
        'shares-quiz': 'understanding-the-ghana-stock-exchange', 'choosing-broker': 'understanding-the-ghana-stock-exchange',
        'gift-a-book': 'understanding-the-ghana-stock-exchange', 'which-book': 'financial-literacy-bundle',
        'digital-library': 'financial-literacy-bundle', 'start-small': 'small-cedis-big-wealth',
        'invest-2027': 'small-cedis-big-wealth', 'government-bonds': 'treasury-bills-made-simple'}
WARN = ('scam', 'borrow', 'gambling', 'inflation', 'real-estate', 'diversification', 'payday', 'shop-with-a-list', 'myth', 'emergency', 'protect-january', 'school-fees', 'business-vs')
XMAS = ('christmas', 'merry', 'boxing', 'gift-for', 'gift-ideas', 'best-gift', 'travelling-home', 'save-your-bonus', 'dont-spend-january', 'best-gifts')
TALK = ('parents-money', 'this-or-that', 'rate-', 'best-money-decision', 'shopping-list', 'weekend-spending', 'next-week', 'sunday-reset', 'workshop-2027')
# theme: (background, small-text colour, big-text colour, pill bg, pill text, tape)
T = {
 'navy':  ('radial-gradient(circle at 50% 40%,#22365C 0,#16233D 65%,#0F1A2E 100%)', '#F4F1EA', '#E6AF19', '#206F34', '#fff', False),
 'gold':  ('linear-gradient(160deg,#F5C431 0,#E6AF19 55%,#D49A0B 100%)', '#16233D', '#16233D', '#16233D', '#F5C431', False),
 'cream': ('radial-gradient(circle at 50% 40%,#FFFDF7 0,#F4F1EA 60%,#E6E0D2 100%)', '#16233D', '#B5332E', '#206F34', '#fff', False),
 'green': ('linear-gradient(165deg,#2A8A45 0,#206F34 55%,#164F25 100%)', '#F4F1EA', '#F5C431', '#F5C431', '#16233D', False),
 'warn':  ('linear-gradient(165deg,#C8392F 0,#B5332E 55%,#8E2620 100%)', '#FFFFFF', '#FFE27A', '#16233D', '#fff', True),
 'xmas':  ('linear-gradient(160deg,#B5332E 0,#B5332E 50%,#206F34 50%,#206F34 100%)', '#FFFFFF', '#F5C431', '#F5C431', '#16233D', False),
}
EMO = re.compile(r'\s*([\U0001F000-\U0001FAFF☀-➿⭐⏰-⏿][️‍\U0001F3FB-\U0001F3FF\U0001F000-\U0001FAFF]*)\s*$')
CSS = open(os.path.join(HERE, 'reel_style.css')).read().split('\n')[0] + '''
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;font-family:'Work Sans';position:relative;overflow:hidden}
.top{position:absolute;top:140px;left:80px;display:flex;align-items:center;gap:16px;padding:14px 24px;border-radius:20px;background:rgba(22,35,61,.92)}
.top img{height:64px}.brand{font-family:'Inter';font-weight:800;letter-spacing:3px;font-size:24px;line-height:1.1;color:#F4F1EA}.brand span{display:block;color:#E6AF19;font-weight:500;font-size:17px;letter-spacing:5px}
.box{position:absolute;left:70px;right:60px;display:flex;flex-direction:column}
.s{font-family:'Inter';font-weight:800;font-size:84px;line-height:1.06;margin-bottom:24px;letter-spacing:-2px}
.b{font-family:'Inter';font-weight:900;line-height:.94;letter-spacing:-5px;-webkit-text-stroke:2px currentColor;text-shadow:0 8px 0 rgba(0,0,0,.25);text-transform:uppercase}
.emo{font-size:330px;line-height:1;position:absolute}
.book{position:absolute;width:420px;border-radius:14px;box-shadow:0 30px 60px rgba(0,0,0,.45)}
.pill{margin-top:56px;font-size:52px!important;display:inline-flex;align-items:center;gap:14px;font-family:'Inter';font-weight:900;font-size:46px;padding:20px 36px;border-radius:60px;align-self:flex-start}
.tape{position:absolute;left:-60px;right:-60px;top:330px;height:90px;transform:rotate(-4deg);background:repeating-linear-gradient(45deg,#16233D 0 50px,#F5C431 50px 100px)}
.note{position:absolute;bottom:400px;left:80px;right:80px;font-size:30px}
.foot{position:absolute;bottom:330px;left:0;right:0;text-align:center;font-family:'Inter';font-weight:700;font-size:26px;letter-spacing:5px}'''
CYCLE = ['navy', 'gold', 'green', 'cream']
tmp = tempfile.mkdtemp(); jobs = []
for i, n in enumerate(names):
    s, b, c = H[n]
    book = next((v for k, v in BOOK.items() if n.endswith(k)), None)
    if book: th = 'green' if i % 2 else 'navy'
    elif any(k in n for k in WARN): th = 'warn'
    elif any(k in n for k in XMAS): th = 'xmas'
    elif any(k in n for k in TALK): th = 'cream'
    else: th = CYCLE[i % 4]
    bg, sc, bc, pb, pt, tape = T[th]
    m = EMO.search(b); emo = m.group(1) if m else None; bt = EMO.sub('', b) if m else b
    m2 = EMO.search(s); st = EMO.sub('', s) if m2 else s; emo = emo or (m2.group(1) if m2 else None)
    L = len(bt); fs = 200 if L <= 10 else 172 if L <= 14 else 150 if L <= 18 else 130 if L <= 24 else 114
    layout = i % 3
    if book:  # real book cover, text below
        art = f'<img class="book" src="{cov(book)}" style="right:80px;top:300px;transform:rotate(5deg)">'; top = 940
    elif emo and layout == 0: art = f'<div class="emo" style="right:70px;top:330px">{emo}</div>'; top = 760
    elif emo and layout == 1: art = f'<div class="emo" style="left:70px;top:1150px;font-size:270px">{emo}</div>'; top = 470
    elif emo: art = f'<div class="emo" style="right:60px;top:1160px;font-size:290px;transform:rotate(-8deg)">{emo}</div>'; top = 520
    else: art = ''; top = 620
    note = f'<div class="note" style="color:{sc};opacity:.85">*Illustration only. Returns are not guaranteed.</div>' if '*' in s + b else ''
    page = (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body style="background:{bg}">{"<div class=tape></div>" if tape else ""}'
            f'<div class="top"><img src="{LOGO_D}"><div class="brand">ROBAYER<span>WEALTHLAB</span></div></div>{art}'
            f'<div class="box" style="top:{top}px"><div class="s" style="color:{sc}">{html.escape(st)}</div>'
            f'<div class="b" style="color:{bc};font-size:{fs}px">{html.escape(bt)}</div>'
            f'<div class="pill" style="background:{pb};color:{pt}">▶ Watch</div></div>{note}'
            f'<div class="foot" style="color:{sc};opacity:.85">WHERE SMALL MONEY BUILDS BIG FUTURES</div></body></html>')
    hp = f'{tmp}/{n}.html'; open(hp, 'w').write(page); jobs.append((hp, os.path.join(SM, 'reels', n + '.cover.jpg')))
json.dump(jobs, open(f'{tmp}/jobs.json', 'w'))
js = f'''const {{chromium}}=require('playwright');const fs=require('fs');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1080,height:1920}}}});
for(const [h,o] of require('{tmp}/jobs.json')){{await p.setContent(fs.readFileSync(h,'utf8'),{{waitUntil:'networkidle'}});await p.evaluate(()=>document.fonts.ready);await p.evaluate(()=>{{const b=document.querySelector('.b'),bx=document.querySelector('.box'),ft=document.querySelector('.foot').getBoundingClientRect().top-30;let f=parseFloat(b.style.fontSize);const over=()=>b.scrollWidth>b.clientWidth+1||[...b.querySelectorAll('w')].some(w=>w.getBoundingClientRect().right>1040)||bx.getBoundingClientRect().bottom>ft;b.innerHTML=b.textContent.split(' ').map(w=>'<w style="display:inline-block">'+w+'</w>').join(' ');while(over()&&f>70){{f-=4;b.style.fontSize=f+'px';}}}});await p.waitForTimeout(200);await p.screenshot({{path:o,type:'jpeg',quality:90}});}}await b.close();}})();'''
open(f'{tmp}/r.js', 'w').write(js); subprocess.run(['node', f'{tmp}/r.js'], check=True); print(len(jobs), 'covers')
