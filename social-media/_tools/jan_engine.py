"""January 2027 Reel engine: 13 visual themes, HTML scenes with timed elements, word-synced captions, logo, sfx + music.
Usage: python jan_engine.py <id> [fake]  -> ROBAYER_JANUARY_2027/REELS/RENDERED/<CID>.{html,mp4}  + .srt"""
import sys, os, re, json, hashlib, subprocess, html as H, base64
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.join(os.path.dirname(HERE), 'ROBAYER_JANUARY_2027')
from jan_scripts import S, spoken, shown
from story_lib import person
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
LOGO = 'data:image/png;base64,' + b64(os.path.join(HERE, '../../assets/branding/logo/logo.png'))
GR, GD, NV, RD, CR = '#206F34', '#E6AF19', '#14203A', '#B5332E', '#FAF6EF'
_n = [0]
def el(x, y, w, h, inner='', a='pop', d=0, b=0, out=None, mv=(), style='', rot=0, len=.45, cls=''):
    """timed box. a=entrance, (b,d)=beat offset inside the scene + fraction of that beat; out=(b,d); mv=[(b,d,dx,dy,secs)]"""
    o = f' data-o="{out[0]}:{out[1]}"' if out else ''
    m = ' data-m="' + ';'.join(':'.join(map(str, q)) for q in mv) + '"' if mv else ''
    return (f'<div class="bx" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{f"transform:rotate({rot}deg);" if rot else ""}"><div class="mv"{m}>'
            f'<div class="e {cls}" data-a="{a}" data-t="{b}:{d}" data-l="{len}"{o} style="{style}">{inner}</div></div></div>')
def tx(x, y, w, text, size=60, col='#fff', font='Archivo Black', al='center', a='pop', lh=1.12, extra='', h=0, **k):
    return el(x, y, w, h or int(size*1.25*(text.count('<br>')+1)), text, a=a, style=f"font:400 {size}px/{lh} '{font}',{'Space Grotesk' if font=='Patrick Hand' else 'Oswald'};color:{col};text-align:{al};{extra}", **k)
def pill(x, y, w, text, bg=GD, col=NV, size=44, h=84, border='', **k):
    return el(x, y, w, h, text, style=f"background:{bg};color:{col};border-radius:20px;font:600 {size}px/{h}px 'Oswald';text-align:center;white-space:nowrap;{'border:5px solid '+border+';line-height:'+str(h-10)+'px;' if border else ''}box-shadow:0 8px 20px rgba(0,0,0,.18)", **k)
def svg(x, y, w, h, inner, vb=None, **k):
    return el(x, y, w, h, f'<svg width="{w}" height="{h}" viewBox="{vb or f"0 0 {w} {h}"}" style="overflow:visible">{inner}</svg>', **k)
def emo(x, y, s, e, **k): return el(x, y, int(s*1.3), int(s*1.3), e, style=f'font-size:{s}px;line-height:1.3;text-align:center', **k)
def who(x, y, h, shirt=GR, girl=False, mood='happy', skin='#7B4A2C', wave=False, old=False, **k):
    _n[0] += 1; i = f'p{_n[0]}'; p = person(i, 0, 0, shirt=shirt, sleeve=shirt, girl=girl, skin=skin, hidden=False)
    if mood != 'happy':
        p = p.replace(f'id="{i}-happy"', f'id="{i}-happy" style="opacity:0"').replace(f'id="{i}-{mood}" style="opacity:0"', f'id="{i}-{mood}"')
    if wave: p = p.replace('rotate(68deg)', 'rotate(-50deg)', 1)
    if old: p = re.sub(r'(<path d="M-5[26],-[0-9]+ q[^>]*fill=)"#161412"', r'\1"#e9e9ec"', p); p = p.replace(f'<g id="{i}-happy"', f'<g fill="none" stroke="#333" stroke-width="4"><circle cx="-18" cy="-292" r="15"/><circle cx="18" cy="-292" r="15"/><path d="M-3,-292 h6"/></g><g id="{i}-happy"',1)
    w = int(h*0.72); return svg(x, y, w, h, p, vb='-150 -400 300 415', **k)
def coin(x, y, s, label='₵', **k): return svg(x, y, s, s, f'<circle cx="50" cy="50" r="47" fill="{GD}"/><circle cx="50" cy="50" r="37" fill="#F6CE57"/><text x="50" y="68" text-anchor="middle" font-family="Archivo Black,Oswald" font-size="50" fill="#8a6400">{label}</text>', vb='0 0 100 100', **k)
def note(x, y, w, label='GH₵', col='#2F8F6E', **k): return svg(x, y, w, w//2, f'<rect width="200" height="100" rx="10" fill="{col}"/><rect x="8" y="8" width="184" height="84" rx="6" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="100" cy="50" r="30" fill="#fff" opacity=".25"/><text x="100" y="62" text-anchor="middle" font-family="Archivo Black,Oswald" font-size="34" fill="#fff">{label}</text>', vb='0 0 200 100', **k)
def shop(x, y, w, name, awn=RD, wall='#F2D9A8', goods='', fs=54, **k):
    st = ''.join(f'<path d="M{i*50},90 h50 v50 a25,25 0 0 1 -50,0z" fill="{awn if i%2==0 else "#fff"}"/>' for i in range(12))
    return svg(x, y, w, int(w*.72), f'<rect x="20" y="100" width="560" height="330" fill="{wall}"/><rect x="0" y="10" width="600" height="86" rx="12" fill="{NV}"/><text x="300" y="{72}" text-anchor="middle" font-family="Archivo Black,Oswald" font-size="{fs}" fill="#fff">{name}</text>{st}'
        f'<rect x="60" y="200" width="300" height="150" rx="8" fill="#5b3b1e"/><rect x="72" y="212" width="276" height="126" fill="#ffe9b8"/><text x="210" y="300" text-anchor="middle" font-size="76">{goods}</text><rect x="410" y="200" width="120" height="230" rx="6" fill="#7a4a22"/><circle cx="512" cy="320" r="8" fill="{GD}"/><rect x="0" y="425" width="600" height="14" fill="#8d7a5a"/>', vb='0 0 600 440', **k)
def grid(x, y, w, n=10, m=10, own=0, col=GD, off='rgba(255,255,255,.22)', **k):
    c = 100/n; r = ''.join(f'<rect x="{(i%n)*c+.6}" y="{(i//n)*c+.6}" width="{c-1.2}" height="{c-1.2}" rx="1.2" fill="{col if i<own else off}"/>' for i in range(n*m)); return svg(x, y, w, w*m//n, r, vb=f'0 0 100 {100*m/n}', **k)
def line(x, y, w, h, pts, col=GR, sw=9, b=0, d=0, len=1.4, fill=None, **k):
    P = ' '.join(f'{"M" if i==0 else "L"}{p[0]*w:.0f},{h-p[1]*h:.0f}' for i, p in enumerate(pts))
    return el(x, y, w, h, f'<svg width="{w}" height="{h}" style="overflow:visible"><path class="draw" d="{P}" pathLength="1" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" data-t="{b}:{d}" data-l="{len}"/></svg>', a='fade', b=b, d=d, len=.1, **k)
def bar(x, base, w, h, col, label='', lc='#fff', fs=40, **k):
    return el(x, base-h, w, h, '', a='grow', style=f'background:{col};border-radius:12px 12px 0 0', **k) + (tx(x-60, base-h-fs*1.5, w+120, label, fs, lc, a='fade', **{q: v for q, v in k.items() if q in 'bd' or q == 'out'}) if label else '')
THEME = {
 'city': dict(font="'Oswald'", cap='top:300px', cs="font:600 66px/1.2 'Oswald';color:#fff", hi=f'background:{GD};color:{NV}', foot='#cfd6ea', music=(0, 104)),
 'note': dict(cap='top:1370px', cs=f"font:600 56px/1.25 'Oswald';color:#fff", hi=f'background:{RD};color:#fff', foot='#f4e8d6', music=(5, 88)),
 'panel': dict(cap='top:1345px', cs="font:600 60px/1.25 'Oswald';color:#fff", hi=f'color:{GD}', foot='#aeb8d0', music=(2, 96)),
 'talk': dict(cap='top:1420px', cs="font:600 60px/1.2 'Oswald';color:#fff;text-shadow:0 3px 10px rgba(0,0,0,.6)", hi=f'background:{GR};color:#fff', foot='#d9e6db', music=(7, 92)),
 'story': dict(cap='top:1385px', cs=f"font:600 60px/1.22 'Oswald';color:{NV}", hi=f'background:{NV};color:#fff', foot='#5b5140', music=(4, 100)),
 'myth': dict(cap='top:1360px', cs="font:600 60px/1.22 'Oswald';color:#fff", hi=f'background:#fff;color:{NV}', foot='#fff', music=(9, 116)),
 'sim': dict(cap='top:1385px', cs=f"font:600 58px/1.22 'Oswald';color:{NV}", hi=f'background:{GD};color:{NV}', foot='#56607a', music=(2, 108)),
 'firm': dict(cap='top:1365px', cs="font:600 60px/1.22 'Oswald';color:#fff", hi=f'background:{GD};color:{NV}', foot='#cfe3d3', music=(0, 90)),
 'quick': dict(cap='top:1390px', cs="font:600 56px/1.22 'Oswald';color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.5)", hi='background:rgba(0,0,0,.28);color:#fff', foot='#fff', music=(7, 120)),
 'mind': dict(cap='top:1400px', cs="font:600 60px/1.22 'Oswald';color:#fff", hi=f'background:{GD};color:{NV}', foot='#cfc8ea', music=(5, 100)),
 'sketch': dict(cap='top:1385px', cs="font:400 68px/1.15 'Patrick Hand','Space Grotesk';color:#26221d", hi='background:#ffe27a;color:#26221d', foot='#6b6355', music=(7, 88)),
 'chalk': dict(cap='top:1400px', cs="font:400 66px/1.15 'Patrick Hand','Space Grotesk';color:#fff", hi='background:#ffe27a;color:#22332b', foot='#c5d6cc', music=(2, 92)),
 'chat': dict(cap='top:1420px', cs=f"font:600 58px/1.22 'Oswald';color:{NV}", hi=f'background:{GR};color:#fff', foot='#5b6470', music=(4, 96)),
}
import random
def bg(theme, title):
    R = random.Random(4)
    if theme == 'city':
        st = ''.join(f'<circle class="tw" cx="{R.randint(0,1080)}" cy="{R.randint(0,900)}" r="{R.choice([2,3,4])}" fill="#fff"/>' for _ in range(46))
        bd = ''
        for x, w, h in [(0,150,520),(140,120,680),(250,170,460),(410,130,760),(530,160,560),(680,130,700),(800,150,480),(940,150,640)]:
            bd += f'<rect x="{x}" y="{1240-h}" width="{w}" height="{h}" fill="#1b2a5a"/>' + ''.join(f'<rect class="{"tw" if R.random()<.3 else ""}" x="{x+18+c*36}" y="{1262-h+r*58}" width="20" height="28" fill="{GD if R.random()<.45 else "#2b3d78"}"/>' for c in range((w-20)//36) for r in range((h-60)//58))
        return f'<svg class="bg" viewBox="0 0 1080 1920"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d2b"/><stop offset=".65" stop-color="#1f2f74"/><stop offset="1" stop-color="#4a3a7c"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#sk)"/>{st}<circle cx="900" cy="560" r="64" fill="#ffe7a8"/><g class="far" opacity=".42">{bd}</g><rect y="1240" width="1080" height="680" fill="#232a3f"/><rect y="1240" width="1080" height="70" fill="#3b4460"/>' + ''.join(f'<rect x="{i*200+40}" y="1430" width="110" height="12" rx="6" fill="{GD}"/>' for i in range(6)) + '</svg>'
    if theme == 'note':
        ln = ''.join(f'<line x1="0" x2="960" y1="{i*92+230}" y2="{i*92+230}" stroke="#b9cfe6" stroke-width="3"/>' for i in range(10))
        rg = ''.join(f'<circle cx="{i*74+40}" cy="34" r="13" fill="#3d2a1b"/><path d="M{i*74+40},34 v-52" stroke="#c9ccd2" stroke-width="10" stroke-linecap="round"/>' for i in range(13))
        return f'<svg class="bg" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#5a3a22"/>' + ''.join(f'<rect y="{i*160}" width="1080" height="154" fill="{["#6a4529","#623f25","#70492c"][i%3]}"/>' for i in range(12)) + f'<g transform="translate(60,300)"><rect x="14" y="18" width="960" height="1030" rx="14" fill="rgba(0,0,0,.35)"/><rect width="960" height="1030" rx="14" fill="#fffdf3"/>{ln}<line x1="104" x2="104" y1="70" y2="1030" stroke="#e59a9a" stroke-width="4"/>{rg}</g></svg><div class="nt">{title}</div>'
    if theme == 'panel':
        return f'<div class="bg" style="background:{NV}"></div><div class="pt">{title}</div><div class="wb"></div>'
    if theme == 'talk':
        return f'''<svg class="bg" viewBox="0 0 1080 1920"><defs><radialGradient id="tk" cx=".5" cy=".45"><stop offset="0" stop-color="#2d5a43"/><stop offset="1" stop-color="#0e2219"/></radialGradient></defs><rect width="1080" height="1920" fill="url(#tk)"/>
<rect x="40" y="960" width="230" height="16" fill="#7a4a22"/>{''.join(f'<rect x="{60+i*34}" y="{960-c}" width="28" height="{c}" fill="{k}"/>' for i,(c,k) in enumerate([(120,RD),(140,GD),(110,"#3b6fb5"),(132,CR),(118,GR)]))}<rect x="820" y="960" width="220" height="16" fill="#7a4a22"/><path d="M930,960 q-60,-120 -20,-150 q20,60 20,150 q0,-110 60,-140 q10,90 -60,140" fill="#3f9a5a"/><rect x="895" y="925" width="70" height="38" fill="{RD}"/></svg>'''
    if theme == 'story':
        return '<svg class="bg" viewBox="0 0 1080 1920"><defs><linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset="1" stop-color="#fff3d6"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#sd)"/><circle cx="880" cy="430" r="110" fill="#fff1b8"/><g class="far"><path d="M0,1000 q260,-190 540,-50 t560,-40 v400 h-1100z" fill="#e8bd6f" opacity=".6"/><path d="M90,1290 v-330 q-110,30 -130,110 q50,-60 130,-80 q-60,-90 -10,-150 q10,80 30,130 q60,-90 140,-70 q-90,20 -120,80 q90,0 120,70 q-60,-50 -130,-40 v280z" fill="#6f8f4a"/></g><rect y="1270" width="1080" height="650" fill="#e2a866"/><rect y="1270" width="1080" height="14" fill="#c98e4d"/></svg>'
    if theme == 'myth': return f'<div class="bg" style="background:repeating-linear-gradient(115deg,#1d3a6e 0 90px,#214079 90px 180px)"></div>'
    if theme == 'sim': return '<div class="bg" style="background:#eaf1f7"></div><div class="bg gridp"></div>'
    if theme == 'firm': return f'<div class="bg" style="background:linear-gradient(#0f3d20,#1b5b30 60%,#0c2d18)"></div><div class="bg" style="background:radial-gradient(circle at 80% 20%,rgba(230,175,25,.25),transparent 45%)"></div>'
    if theme == 'mind': return '<div class="bg" style="background:radial-gradient(circle at 50% 40%,#4a2f8f,#1c1140 75%)"></div><div class="bg" style="background-image:radial-gradient(rgba(255,255,255,.10) 3px,transparent 4px);background-size:54px 54px"></div>'
    wob = ''.join(f'<filter id="w{i}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="{i*7+3}" result="n"/>%s</filter>' for i in range(3))
    if theme == 'sketch':
        f = '<feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="d"/><feFlood flood-color="#26221d"/><feComposite in2="d" operator="in" result="ink"/><feMerge result="m"><feMergeNode in="ink"/><feMergeNode in="SourceGraphic"/></feMerge><feDisplacementMap in="m" in2="n" scale="9"/>'
        return '<div class="bg" style="background:#e3edf4"></div><div class="bg" style="background:repeating-linear-gradient(52deg,transparent 0 13px,rgba(40,60,85,.06) 13px 15px)"></div><svg width="0" height="0" style="position:absolute">'+wob.replace('%s', f)+'</svg><svg class="bg" viewBox="0 0 1080 1920"><path d="M30,1300 q270,-14 520,2 t500,-4" stroke="#26221d" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M34,1312 q300,-8 540,2 t470,-2" stroke="#26221d" stroke-width="3" fill="none" opacity=".5"/></svg>'
    if theme == 'chalk':
        return '<div class="bg" style="background:#7a4f2b"></div><div class="bg" style="inset:40px;width:1000px;height:1840px;background:radial-gradient(circle at 40% 30%,#35584a,#22402f);border-radius:14px;box-shadow:inset 0 0 90px rgba(0,0,0,.55)"></div><div class="bg" style="inset:40px;width:1000px;height:1840px;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.05) 34%,transparent 46%,rgba(255,255,255,.04) 60%,transparent 70%)"></div><svg width="0" height="0" style="position:absolute">'+wob.replace('%s','<feDisplacementMap in="SourceGraphic" in2="n" scale="7"/>')+'</svg>'
    if theme == 'chat': return '<div class="bg" style="background:#dfe9dd"></div><div class="bg dots"></div>'
    return f'<div class="bg" style="background:{NV}"></div>'
CSS = '''@import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=Oswald:wght@500;600;700&family=Patrick+Hand&family=Space+Grotesk:wght@500;700&display=block');
*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1920px;overflow:hidden;position:relative;font-family:'Oswald'}
.bg{position:absolute;inset:0;width:1080px;height:1920px}.scn{position:absolute;inset:0;opacity:0}.zoom{position:absolute;inset:0;transform-origin:50% 42%}
.bx{position:absolute}.mv{width:100%;height:100%}.e{width:100%;height:100%;opacity:0}.e.write,.e.wt{white-space:nowrap}
.lg{position:absolute;left:60px;top:120px;background:#fff;border-radius:18px;padding:14px 20px;box-shadow:0 6px 18px rgba(0,0,0,.25);z-index:9}.lg img{height:92px;display:block}
.cap{position:absolute;left:80px;right:120px;text-align:center;z-index:8}.cg{position:absolute;left:0;right:0;opacity:0}.cg span{padding:0 10px;margin:0 -4px;border-radius:12px;position:relative;display:inline-block}.cg i{position:absolute;inset:0;border-radius:12px;opacity:0;font-style:normal;padding:0 10px}
.ft{position:absolute;left:80px;right:120px;top:1590px;text-align:center;font:500 30px 'Space Grotesk';z-index:8}
.nt{position:absolute;left:180px;top:372px;width:820px;font:400 64px/1.1 'Patrick Hand';color:#B5332E}
.pt{position:absolute;left:60px;right:60px;top:300px;text-align:center;font:400 72px/1.12 'Archivo Black','Oswald';color:#fff}.wb{position:absolute;left:0;right:0;top:500px;height:810px;background:#fff}
.gridp{background-image:linear-gradient(#d3dfea 2px,transparent 2px),linear-gradient(90deg,#d3dfea 2px,transparent 2px);background-size:72px 72px}
.dots{background-image:radial-gradient(#c3d5c0 6px,transparent 7px);background-size:90px 90px}
.pen{position:absolute;left:0;top:0;width:60px;height:420px;z-index:7;opacity:0}.pg{position:absolute;left:0;bottom:0;height:10px;width:1080px;background:#E6AF19;transform-origin:0 0;z-index:9}'''
JS = r'''const B=window.BT,T=window.TT;const at=(s,i)=>{const[b,d]=i.split(':').map(Number);const k=Math.min(s+b,B.length-1);return(B[k][0]+d*B[k][1])*1000};
const K={pop:[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1.08)',offset:.7},{opacity:1,transform:'none'}],fade:[{opacity:0},{opacity:1}],up:[{opacity:0,transform:'translateY(120px)'},{opacity:1,transform:'none'}],down:[{opacity:0,transform:'translateY(-220px)'},{opacity:1,transform:'translateY(14px)',offset:.75},{opacity:1,transform:'none'}],
left:[{opacity:0,transform:'translateX(-500px)'},{opacity:1,transform:'none'}],right:[{opacity:0,transform:'translateX(500px)'},{opacity:1,transform:'none'}],grow:[{opacity:1,transform:'scaleY(0)'},{opacity:1,transform:'none'}],wide:[{opacity:1,transform:'scaleX(0)'},{opacity:1,transform:'none'}],
write:[{opacity:1,clipPath:'inset(-20% 100% -20% 0)'},{opacity:1,clipPath:'inset(-20% -5% -20% 0)'}],stamp:[{opacity:0,transform:'scale(3) rotate(-14deg)'},{opacity:1,transform:'scale(1) rotate(-8deg)'}],spin:[{opacity:0,transform:'scale(0) rotate(-260deg)'},{opacity:1,transform:'none'}],
shake:[{opacity:1,transform:'none'},{opacity:1,transform:'translateX(-16px)'},{opacity:1,transform:'translateX(16px)'},{opacity:1,transform:'translateX(-12px)'},{opacity:1,transform:'none'}]};
const sfx=[];document.querySelectorAll('.scn').forEach(s=>{const i=+s.dataset.i,n=+s.dataset.n;const a=i?B[i][0]*1000-120:-999,z=n<B.length?B[n][0]*1000-120:1e7;
s.animate([{opacity:0},{opacity:1}],{delay:a,duration:i?180:1,fill:'both'});if(n<B.length)s.animate([{opacity:1},{opacity:0}],{delay:z,duration:180,fill:'forwards'});
const zz=s.querySelector('.zoom'),e=n<B.length?z:T*1000;zz.animate([{transform:'scale(1)'},{transform:'scale(1.035)'}],{delay:Math.max(a,0),duration:e-Math.max(a,0),fill:'both'});
s.querySelectorAll('.e').forEach(q=>{let t=at(i,q.dataset.t);const hook=i==0&&q.dataset.t.startsWith('0:0')&&+q.dataset.t.split(':')[1]==0;if(hook)t=-2000;const A=q.dataset.a;if(A=='grow')q.style.transformOrigin='50% 100%';if(A=='wide')q.style.transformOrigin='0 50%';
q.animate(K[A],{delay:t,duration:+q.dataset.l*1000,fill:'both',easing:A=='write'?'linear':'cubic-bezier(.25,.9,.4,1)'});if(!hook&&A!='fade')sfx.push([t/1000,A]);
if(q.dataset.o)q.animate([{opacity:1},{opacity:0}],{delay:at(i,q.dataset.o),duration:220,fill:'forwards'})});
s.querySelectorAll('.draw').forEach(q=>{q.style.strokeDasharray='1 1';q.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{delay:at(i,q.dataset.t),duration:+q.dataset.l*1000,fill:'both',easing:'ease-in-out'})});
s.querySelectorAll('.mv[data-m]').forEach(q=>{let x=0,y=0;q.dataset.m.split(';').forEach(m=>{const[b,d,dx,dy,l]=m.split(':');const nx=x+ +dx,ny=y+ +dy;q.animate([{transform:`translate(${x}px,${y}px)`},{transform:`translate(${nx}px,${ny}px)`}],{delay:at(i,b+':'+d),duration:l*1000,fill:'forwards',easing:'ease-in-out'});x=nx;y=ny})})});
document.querySelectorAll('.cg').forEach(g=>{const a=+g.dataset.s*1000,z=+g.dataset.e*1000;g.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{delay:a,duration:a<0?1:110,fill:'both'});g.animate([{opacity:1},{opacity:0}],{delay:z,duration:60,fill:'forwards'});
g.querySelectorAll('i').forEach(w=>{w.animate([{opacity:0},{opacity:1}],{delay:w.dataset.s*1000,duration:60,fill:'both'});w.animate([{opacity:1},{opacity:0}],{delay:w.dataset.e*1000,duration:60,fill:'forwards'})})});
document.querySelectorAll('.tw').forEach((q,i)=>q.animate([{opacity:1},{opacity:.25},{opacity:1}],{delay:i*170%2600,duration:2600,iterations:Math.ceil(T/2.6)+1}));
document.querySelectorAll('.far').forEach(q=>q.animate([{transform:'translateX(0)'},{transform:'translateX(-26px)'}],{duration:T*1000,fill:'both'}));
document.querySelector('.pg').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:T*1000,fill:'both'});
const pen=document.querySelector('.pen');if(pen){const ks=[];document.querySelectorAll('.scn').forEach(s=>s.querySelectorAll('.e[data-a=write]').forEach(q=>{const t=Math.max(0,at(+s.dataset.i,q.dataset.t)),r=q.parentNode.parentNode,x=r.offsetLeft,y=r.offsetTop+r.offsetHeight*.7,R=document.createRange();R.selectNodeContents(q);const w=Math.min(q.scrollWidth,R.getBoundingClientRect().width||r.offsetWidth);ks.push([t,x,y,+q.dataset.l*1000,w])}));ks.sort((a,b)=>a[0]-b[0]);let px=850,py=1050;const D=T*1000,f=[{offset:0,opacity:1,transform:`translate(${px}px,${py}px) rotate(-28deg)`}];ks.forEach(([t,x,y,l,w])=>{const o=v=>Math.min(1,Math.max(0,v/D));if(t>300)f.push({offset:o(t-280),opacity:1,transform:f[f.length-1].transform});f.push({offset:o(t),opacity:1,transform:`translate(${x}px,${y}px) rotate(-28deg)`},{offset:o(t+l),opacity:1,transform:`translate(${x+w}px,${y}px) rotate(-28deg)`})});f.push({offset:1,opacity:1,transform:f[f.length-1].transform});let last=0;f.forEach(k=>{k.offset=Math.max(last,k.offset);last=k.offset});pen.style.transformOrigin='0 0';pen.animate(f,{duration:D,fill:'both'})}
if(document.getElementById('w0'))document.querySelectorAll('.scn').forEach(s=>s.querySelector('.zoom').animate([{filter:'url(#w0)',offset:0,easing:'steps(1,end)'},{filter:'url(#w1)',offset:.33,easing:'steps(1,end)'},{filter:'url(#w2)',offset:.66,easing:'steps(1,end)'},{filter:'url(#w2)',offset:1}],{duration:660,iterations:Math.ceil(T/.66)+1}));
window.SFX=sfx;'''
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
def build(k, theme, title, scenes, fake=False):
    """scenes: list of (first_beat, html)."""
    name, beats = S[k]; cid = f'JAN27-{k}-{name}'; t = .35; BT = []; clips = []; cg = ''; srt = []
    for bi, raw in enumerate(beats):
        sp = spoken(raw); c = os.path.join(HERE, 'voice-cache', hashlib.sha1(sp.encode()).hexdigest()[:16] + '.wav')
        d = dur(c) if os.path.exists(c) else .36*len(sp.split())+.4
        assert fake or os.path.exists(c), ('missing voice', sp)
        clips.append((c, t)); BT.append((round(t, 3), round(d, 3)))
        toks = [];
        for part in re.split(r'(\{[^}]*\})', raw):
            m = re.match(r'\{([^|]*)\|([^}]*)\}([.,?!]*)', part)
            if m: toks.append([m[1], len(m[2])+1])
            else:
                for w in part.split(' '):
                    if not w: continue
                    if toks and re.fullmatch(r'[.,?!:]+', w): toks[-1][0] += w; toks[-1][1] += 4
                    else: toks.append([w, len(w)+1+(5 if w[-1] in '.?!' else 3 if w[-1] == ',' else 0)])
        tot = sum(q[1] for q in toks); acc = 0; grp = []; groups = []
        for w, n in toks:
            grp.append((w, t+d*acc/tot, t+d*(acc+n)/tot)); acc += n
            L = sum(len(g[0])+1 for g in grp)
            if w[-1] in '.?!' or len(grp) >= 5 or L > 24 or (w[-1] == ',' and L > 12): groups.append(grp); grp = []
        if grp: groups.append(grp)
        for gi, g in enumerate(groups):
            s = -1 if bi == 0 and gi == 0 else g[0][1]; e = groups[gi+1][0][1] if gi+1 < len(groups) else t+d+.22
            cg += f'<div class="cg" data-s="{s:.2f}" data-e="{e:.2f}">' + ' '.join(f'<span>{H.escape(w)}<i data-s="{a:.2f}" data-e="{z:.2f}" style="{THEME[theme]["hi"]}">{H.escape(w)}</i></span>' for w, a, z in g) + '</div>'
            srt.append((max(0, s), e, ' '.join(w for w, *_ in g)))
        t += d + .28
    T = round(t + 1.0, 2); th = THEME[theme]; sc = ''
    for i, (fb, h) in enumerate(scenes):
        if theme in ('sketch', 'chalk'): h = h.replace("'Archivo Black'", "'Patrick Hand'").replace("'Oswald'", "'Patrick Hand','Space Grotesk'")
        n = scenes[i+1][0] if i+1 < len(scenes) else len(beats)
        sc += f'<div class="scn" data-i="{fb}" data-n="{n}"><div class="zoom">{h}</div></div>'
    pen = '<svg class="pen" viewBox="0 0 60 420"><path d="M30,0 L44,44 V400 q-14,16 -28,0 V44z" fill="#1e2a3f"/><path d="M30,0 L38,26 H22z" fill="#c9a227"/><rect x="16" y="300" width="28" height="12" fill="#E6AF19"/></svg>' if theme == 'note' else ''
    page = (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}.cap{{{th["cap"]};{th["cs"]}}}.ft{{color:{th["foot"]}}}</style></head><body>{bg(theme, title)}{sc}{pen}'
            f'<div class="lg"><img src="{LOGO}"></div><div class="cap">{cg}</div><div class="ft">Education only. Not investment advice.</div><div class="pg"></div><script>window.BT={json.dumps(BT)};window.TT={T};{JS}</script></body></html>')
    out = f'{ROOT}/REELS/RENDERED/{cid}'; open(out + '.html', 'w').write(page)
    ts = lambda s: f'{int(s//3600):02}:{int(s%3600//60):02}:{int(s%60):02},{int(s%1*1000):03}'
    open(f'{ROOT}/REELS/SUBTITLES/{cid}.srt', 'w').write('\n'.join(f'{i+1}\n{ts(a)} --> {ts(b)}\n{x}\n' for i, (a, b, x) in enumerate(srt)))
    return cid, out, T, clips, BT, th['music']
def audio(clips, T, music, sfx, path):
    """voice + soft pluck loop + light entrance ticks, mixed with numpy at 44.1k"""
    import numpy as np, wave
    sr = 44100; n = int(T*sr); mix = np.zeros(n); root, bpm = music; st = 60/bpm/2; chords = [[0,4,7,12],[5,9,12,16],[7,11,14,17],[0,4,7,12]]
    env = lambda L, k: np.exp(-np.arange(L)/sr*k)
    i = 0; pat = [0,2,1,3,2,1,3,2]
    while i*st < T:
        c = chords[(i//8) % 4]; f = 220*2**((root+c[pat[i%8]])/12); L = int(.7*sr); a = int(i*st*sr); x = np.arange(L)/sr
        w = (np.sin(2*np.pi*f*x)+.35*np.sin(4*np.pi*f*x))*env(L, 7)*.028; 
        if i % 8 == 0: w += np.sin(2*np.pi*f/4*x)*env(L, 4)*.05
        m = min(L, n-a); mix[a:a+m] += w[:m]; i += 1
    fade = np.ones(n); fade[-sr:] = np.linspace(1, 0, sr); mix *= fade; lastt = -1
    for s, A in sorted(sfx):
        if s < 0 or s > T-.3 or s-lastt < .12: continue
        lastt = s; L = int(.09*sr); x = np.arange(L)/sr; a = int(s*sr)
        w = (np.random.randn(L)*env(L, 45)*.035 if A in ('left','right','write') else np.sin(2*np.pi*(120 if A == 'stamp' else 660)*x*(1+x*3))*env(L, 45)*(.3 if A == 'stamp' else .06)); m = min(L, n-a); mix[a:a+m] += w[:m]
    for f, s in clips:
        raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-']); v = np.frombuffer(raw, 'f4'); a = int(s*sr); m = min(len(v), n-a); mix[a:a+m] += v[:m]
    pk = np.abs(mix).max(); mix = mix*min(1, .95/pk) if pk else mix
    w = wave.open(path, 'wb'); w.setparams((1, 2, sr, n, 'NONE', '')); w.writeframes((mix*32767).astype('<i2').tobytes()); w.close()
def render(cid, out, T, clips, BT, music):
    r = subprocess.run(['node', os.path.join(HERE, 'jan_render.js'), out+'.html', out+'.sil.mp4', str(T)], check=True, capture_output=True, text=True)
    sfx = json.loads(r.stdout.strip().splitlines()[-1]); audio(clips, T, music, sfx, out+'.wav')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',out+'.sil.mp4','-i',out+'.wav','-c:v','copy','-af','loudnorm=I=-15:TP=-1.5','-ar','44100','-ac','2','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out+'.mp4'], check=True)
    os.remove(out+'.sil.mp4'); os.remove(out+'.wav'); print('DONE', cid, T, flush=True)
if __name__ == '__main__':
    from jan_scenes import R
    k = sys.argv[1]; fake = 'fake' in sys.argv; b = build(k, *R[k], fake=fake)
    print(b[0], b[2], json.dumps(b[4])) if fake else render(*b)
