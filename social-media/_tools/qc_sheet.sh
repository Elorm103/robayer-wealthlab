#!/usr/bin/env bash
# qc_sheet.sh <out.jpg> <DD...>   one row of frames per January Reel
cd "$(dirname "$0")/.."; o=$1; shift; t=$(mktemp -d); I=()
for k in "$@"; do n=$(python3 -c "import sys;sys.path.insert(0,'_tools');from jan_calendar import C;print(C[int('$k')][1])"); ffmpeg -y -loglevel error -i reels/2027-01-$k-5-evening-$n.mp4 -vf "fps=1/5.3,scale=180:-1,tile=10x1" -frames:v 1 $t/$k.png & I+=($t/$k.png); done; wait
python3 - "$o" "${I[@]}" <<'P'
import sys
from PIL import Image
w=Image.new('RGB',(1800,322*(len(sys.argv)-2)))
for i,f in enumerate(sys.argv[2:]): w.paste(Image.open(f).convert('RGB'),(0,i*322))
w.save(sys.argv[1],quality=85)
P
