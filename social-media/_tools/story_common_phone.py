from story_lib import *
def phone(id, header, lines, col=NV, big=None, vis=False):
    """Phone on the right (x 560-980, y 860-1480). lines: text rows in a white bubble; big: large number line."""
    ts = ''.join(f'<text x="600" y="{1075+i*58}" font-family="Oswald" font-size="44" fill="{NV}">{l}</text>' for i, l in enumerate(lines))
    bg = (f'<text x="770" y="1250" text-anchor="middle" font-family="Archivo Black" font-size="76" fill="{col}">{big}</text>' if big else '')
    hb = f'<rect x="590" y="1015" width="360" height="{len(lines)*58+36}" rx="22" fill="#fff"/>' if lines else ''
    return (f'<g id="{id}" class="fb" style="opacity:{1 if vis else 0}"><rect x="560" y="860" width="420" height="620" rx="46" fill="{NV}"/>'
            f'<rect x="582" y="900" width="376" height="540" rx="24" fill="#EFEAE0"/>'
            f'<rect x="582" y="900" width="376" height="80" rx="24" fill="{col}"/>'
            f'<text x="770" y="953" text-anchor="middle" font-family="Archivo Black" font-size="32" fill="#fff">{header}</text>{hb}{ts}{bg}</g>')
def c(id, x, y, label, col, w=440, fill='#fff', tc=None, fs=42): return chip(id, x-w//2, y, w, label, col, fill=fill, tc=tc, fs=fs, h=76)
CSS = ".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"
