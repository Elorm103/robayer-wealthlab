"""Shared pieces for illustrated story Reels: characters (feet at origin, faces #<id>-happy / -sad,
arms #<id>-armL / -armR rotate at shoulders), chips, and animation snippet helpers."""
SK='#7B4A2C'; SK2='#5E3620'; GR='#206F34'; NV='#1E2A3F'; RD='#B5332E'; GD='#E6AF19'
def person(id, x, y, shirt=GR, sleeve='#2B8443', skin=SK, girl=False, scale=1, hidden=True):
    hair = ('<path d="M-56,-292 q0,-62 56,-62 q56,0 56,62 q-8,-30 -56,-32 q-48,2 -56,32z" fill="#161412"/>'
            '<circle cx="-50" cy="-330" r="24" fill="#161412"/><circle cx="50" cy="-330" r="24" fill="#161412"/>'
            '<circle cx="-50" cy="-330" r="9" fill="#E6AF19"/><circle cx="50" cy="-330" r="9" fill="#E6AF19"/>') if girl else \
           '<path d="M-52,-300 q4,-48 52,-48 q48,0 52,48 q-10,-22 -52,-24 q-42,2 -52,24z" fill="#161412"/>'
    lower = (f'<path d="M-46,-112 L46,-112 L58,-20 L-58,-20 Z" fill="{NV}"/><rect x="-26" y="-24" width="18" height="22" fill="{skin}"/><rect x="8" y="-24" width="18" height="22" fill="{skin}"/>') if girl else \
            (f'<rect x="-30" y="-112" width="23" height="108" rx="8" fill="{NV}"/><rect x="7" y="-112" width="23" height="108" rx="8" fill="{NV}"/>')
    lashes = '<path d="M-26,-300 l-6,-6 M26,-300 l6,-6" stroke="#161412" stroke-width="3"/>' if girl else ''
    st = f'transform:translate({x}px,{y}px) scale({0 if hidden else scale})'
    return f'''<g id="{id}" style="{st}">{lower}
<ellipse cx="-22" cy="-4" rx="22" ry="10" fill="#fff" stroke="#999" stroke-width="2"/><ellipse cx="22" cy="-4" rx="22" ry="10" fill="#fff" stroke="#999" stroke-width="2"/>
<g id="{id}-armL" style="transform:translate(-36px,-212px) rotate(112deg)"><rect x="0" y="-12" width="96" height="24" rx="12" fill="{shirt}"/><rect x="0" y="-12" width="96" height="10" rx="5" fill="{sleeve}"/><circle cx="106" cy="0" r="14" fill="{skin}"/></g>
<g id="{id}-armR" style="transform:translate(36px,-212px) rotate(68deg)"><rect x="0" y="-12" width="96" height="24" rx="12" fill="{shirt}"/><rect x="0" y="-12" width="96" height="10" rx="5" fill="{sleeve}"/><circle cx="106" cy="0" r="14" fill="{skin}"/></g>
<rect x="-44" y="-232" width="88" height="130" rx="20" fill="{shirt}"/><path d="M-16,-232 q16,18 32,0" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="5"/>
<rect x="-12" y="-248" width="24" height="20" fill="{skin}"/><circle cx="-50" cy="-290" r="10" fill="{skin}"/><circle cx="50" cy="-290" r="10" fill="{skin}"/>
<circle cx="0" cy="-292" r="52" fill="{skin}"/>{hair}
<g id="{id}-happy"><circle cx="-18" cy="-292" r="6.5" fill="#161412"/><circle cx="18" cy="-292" r="6.5" fill="#161412"/>{lashes}<path d="M-20,-266 q20,18 40,0" fill="none" stroke="#161412" stroke-width="5" stroke-linecap="round"/></g>
<g id="{id}-sad" style="opacity:0"><circle cx="-18" cy="-290" r="6.5" fill="#161412"/><circle cx="18" cy="-290" r="6.5" fill="#161412"/><path d="M-30,-310 l20,6 M30,-310 l-20,6" stroke="#161412" stroke-width="4" stroke-linecap="round"/><path d="M-16,-258 q16,-14 32,0" fill="none" stroke="#161412" stroke-width="5" stroke-linecap="round"/></g>
<g id="{id}-wow" style="opacity:0"><circle cx="-18" cy="-294" r="8" fill="#161412"/><circle cx="18" cy="-294" r="8" fill="#161412"/><ellipse cx="0" cy="-262" rx="10" ry="13" fill="#161412"/></g>
</g>'''
def T(x, y, s=1, extra=''): return f"translate({x}px,{y}px) scale({s}){extra}"
def pop(id, x, y, s=1): return f"A('#{id}',[{{transform:'{T(x,y,0)}'}},{{transform:'{T(x,y,s*1.08)}'}},{{transform:'{T(x,y,s)}'}}],t,0.5,true);"
def face(id, to, frm='happy', first=False):
    f = 'true' if first else 'false'
    return f"A('#{id}-{frm}',[{{opacity:1}},{{opacity:0}}],t,0.2,{f});A('#{id}-{to}',[{{opacity:0}},{{opacity:1}}],t,0.2,{f});"
def arm(id, side, a, b, first=False, dt=0):
    sx = -36 if side == 'L' else 36
    return f"A('#{id}-arm{side}',[{{transform:'translate({sx}px,-212px) rotate({a}deg)'}},{{transform:'translate({sx}px,-212px) rotate({b}deg)'}}],t+{dt},0.4,{'true' if first else 'false'});"
def chip(id, x, y, w, label, col, fill='#fff', tc=None, h=70, fs=38):
    return f'<g id="{id}" class="chip fb" style="opacity:0"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{col}" stroke-width="5"/><text x="{x+w/2}" y="{y+h/2+fs*0.36}" text-anchor="middle" font-size="{fs}" fill="{tc or col}">{label}</text></g>'
def show(id, dt=0, dur=0.35, first=True, frm='scale(.6)'):
    return f"A('#{id}',[{{opacity:0,transform:'{frm}'}},{{opacity:1,transform:'none'}}],t+{dt},{dur},{'true' if first else 'false'},'cubic-bezier(.3,1.5,.6,1)');"
def hide(id, dt=0): return f"A('#{id}',[{{opacity:1}},{{opacity:0}}],t+{dt},0.3,false);"
FLOOR = '<rect x="-200" y="1500" width="1480" height="600" fill="#ECE7DC"/><line x1="-200" y1="1500" x2="1280" y2="1500" stroke="#D4CEC0" stroke-width="3"/>'
def cover_uri(name):
    import base64, os
    return 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(__file__), 'covers', name + '.jpg'), 'rb').read()).decode()
def book(id, x, y, lines, col, acc='#E6AF19', w=300, h=420, hidden=True, img=None):
    """Ebook mockup, top-left at (x,y). lines = title lines on the cover; img = covers/<img>.jpg real cover."""
    if img:
        st = ' style="opacity:0"' if hidden else ''
        return (f'<g id="{id}" class="fb"{st}><rect x="{x+10}" y="{y+12}" width="{w}" height="{h}" rx="10" fill="rgba(0,0,0,.2)"/>'
                f'<clipPath id="{id}cp"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10"/></clipPath>'
                f'<image href="{cover_uri(img)}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#{id}cp)"/>'
                f'<rect x="{x}" y="{y}" width="14" height="{h}" fill="rgba(0,0,0,.22)" clip-path="url(#{id}cp)"/></g>')
    fs = min(int(w*0.15), int((w-60)/(0.8*max(len(l) for l in lines))))
    y0 = y + 70 + (h-150-len(lines)*(fs+8))/2 + fs
    ts = ''.join(f'<text x="{x+w/2+8}" y="{y0+i*(fs+8)}" text-anchor="middle" font-family="Archivo Black" font-size="{fs}" fill="#fff">{l}</text>' for i, l in enumerate(lines))
    st = ' style="opacity:0"' if hidden else ''
    return (f'<g id="{id}" class="fb"{st}><rect x="{x+10}" y="{y+12}" width="{w}" height="{h}" rx="10" fill="rgba(0,0,0,.18)"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{col}"/><rect x="{x}" y="{y}" width="22" height="{h}" rx="6" fill="rgba(0,0,0,.25)"/>'
            f'<rect x="{x+40}" y="{y+40}" width="{w-70}" height="10" rx="5" fill="{acc}"/>{ts}'
            f'<rect x="{x+40}" y="{y+h-80}" width="{w-70}" height="4" fill="rgba(255,255,255,.5)"/>'
            f'<text x="{x+w/2+8}" y="{y+h-40}" text-anchor="middle" font-family="Oswald" font-size="{max(16,int(w*0.07))}" letter-spacing="2" fill="{acc}">ROBAYER WEALTHLAB</text></g>')
def move(id, x1, y1, x2, y2, dt=0, dur=1.2, s=1, first=False):
    return f"A('#{id}',[{{transform:'{T(x1,y1,s)}'}},{{transform:'{T(x2,y2,s)}'}}],t+{dt},{dur},{'true' if first else 'false'},'ease-in-out');"
GSEBOOK = ['UNDERSTANDING', 'THE GHANA', 'STOCK', 'EXCHANGE']
GSEIMG = 'understanding-the-ghana-stock-exchange'
