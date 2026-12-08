#!/usr/bin/env bash
# Usage: story_publish.sh <YYYY-MM-DD> <1|2>   publishes <date>/story-<n>-*.jpg to Facebook and Instagram Stories.
# Approval gate: the jpg only exists once approved. A .done marker prevents double posting.
set -euo pipefail
cd "$(dirname "$0")/.."
G=https://graph.facebook.com/v27.0; P=1174058309131272; IG=17841480143993615
f=$(ls "$1"/story-"$2"-*.jpg 2>/dev/null | head -1) || true
[ -z "$f" ] && { echo "NO STORY $1 #$2"; exit 0; }
[ -f "$f.done" ] && { echo "ALREADY POSTED $f"; exit 0; }
pid=$(curl -sf -X POST "$G/$P/photos" -F published=false -F temporary=true -F "source=@$f" | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')
fb=$(curl -s -X POST "$G/$P/photo_stories" -F "photo_id=$pid")
echo "FB: $fb"
url=$(curl -sf "$G/$pid?fields=images" | python3 -c 'import json,sys;print(max(json.load(sys.stdin)["images"],key=lambda i:i["width"])["source"])')
c=$(curl -sf -X POST "$G/$IG/media" --form-string "image_url=$url" -F media_type=STORIES | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')
for i in $(seq 30); do s=$(curl -s "$G/$c?fields=status_code" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("status_code"))'); [ "$s" = FINISHED ] && break; sleep 5; done
ig=$(curl -s -X POST "$G/$IG/media_publish" -F "creation_id=$c"); echo "IG: $ig"
echo "$fb $ig" > "$f.done"; echo "STORY POSTED $f"
