#!/usr/bin/env bash
# Publish one approved post to Instagram @robayerwealthlab.
# Usage: ig_publish.sh <YYYY-MM-DD> <1|2|3>     (1 = morning, 2 = afternoon, 3 = evening)
# Needs <date>/<slot>-*.jpg and <date>/<slot>-*.ig.txt. A post without an .ig.txt is NOT approved and is skipped.
# Safe to re-run: skips if a post with the same first caption line is already on Instagram.
set -euo pipefail
cd "$(dirname "$0")/.."
G=https://graph.facebook.com/v27.0; PAGE=1174058309131272; IG=17841480143993615
d="$1"; s="$2"
# Option 1 (approved 2026-12-08): if this slot has an approved, scheduled Reel, post the Reel instead of the image.
if ls reels/"$d"-"$s"-*.fbid >/dev/null 2>&1; then exec _tools/reel_ig_slot.sh "$d" "$s"; fi
# Instagram-only approved Reel (no Facebook copy yet): marker <reel>.igonly
if ls reels/"$d"-"$s"-*.igonly >/dev/null 2>&1; then exec _tools/reel_ig_slot.sh "$d" "$s"; fi
img=$(ls "$d"/"$s"-*.jpg 2>/dev/null | head -1 || true)
cap="${img%.jpg}.ig.txt"
[ -n "$img" ] && [ -f "$cap" ] || { echo "SKIP $d slot $s: no approved Instagram post"; exit 0; }
first=$(head -1 "$cap")
if curl -s -m 60 "$G/$IG/media?fields=caption&limit=25" | FIRST="$first" python3 -c "
import json,os,sys; f=os.environ['FIRST']
sys.exit(0 if any((m.get('caption') or '').split('\n')[0]==f for m in json.load(sys.stdin).get('data',[])) else 1)"; then
  echo "SKIP $d slot $s: already on Instagram"; exit 0; fi
# Host the image: upload to Facebook as an unpublished temporary photo and use its CDN URL.
ph=$(curl -s -m 90 -X POST "$G/$PAGE/photos" -F "source=@$img" -F published=false -F temporary=true | python3 -c "import json,sys;print(json.load(sys.stdin)['id'])")
url=$(curl -sg -m 60 "$G/$ph?fields=images" | python3 -c "import json,sys;print(max(json.load(sys.stdin)['images'],key=lambda i:i['width'])['source'])")
cid=$(curl -s -m 90 -X POST "$G/$IG/media" --form-string "image_url=$url" -F "caption=<$cap" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['id']) if 'id' in d else sys.exit(str(d))")
for i in $(seq 1 30); do
  st=$(curl -s -m 30 "$G/$cid?fields=status_code" | python3 -c "import json,sys;print(json.load(sys.stdin).get('status_code'))")
  [ "$st" = FINISHED ] && break; [ "$st" = ERROR ] && { echo "FAIL $d slot $s: container error"; exit 1; }; sleep 5; done
mid=$(curl -s -m 90 -X POST "$G/$IG/media_publish" -F creation_id=$cid | python3 -c "import json,sys;d=json.load(sys.stdin);print(d['id']) if 'id' in d else sys.exit(str(d))")
link=$(curl -s -m 30 "$G/$mid?fields=permalink" | python3 -c "import json,sys;print(json.load(sys.stdin).get('permalink',''))")
echo "PUBLISHED $d slot $s: $(basename "$img") -> $link"
