# Writes <post>.ig.txt next to each <post>.txt: Instagram-style caption (links -> "Link in bio").
# Usage: python3 make_ig_captions.py <date-folder> [...]
import re, sys, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for day in sys.argv[1:]:
    for f in sorted(os.listdir(os.path.join(root, day))):
        if f.endswith('.txt') and not f.endswith('.ig.txt'):
            t = open(os.path.join(root, day, f)).read()
            t = re.sub(r'https?://(robayerwealthlab\.com[^\s]*?)/?(\s)', r'\1 (🔗 link in bio)\2', t)
            open(os.path.join(root, day, f[:-4] + '.ig.txt'), 'w').write(t)
            print(day, f[:-4])
