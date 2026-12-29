#!/usr/bin/env bash
# Usage: carousel_ig.sh <carousels/dir> [dry]   publishes the slides as an Instagram carousel (once). dry = build containers, don't publish.
set -uo pipefail; cd "$(dirname "$0")/.."; G=https://graph.facebook.com/v27.0; P=1174058309131272; IG=17841480143993615; d="${1%/}"
j(){ python3 -c "import json,sys
try: print(json.load(sys.stdin).get('$1',''))
except Exception: print('')"; }
[ -f "$d/igdone" ] && { echo "CAROUSEL ALREADY ON IG $d"; exit 0; }
K=""; for s in $(ls "$d"/slide-*.jpg | sort -V); do c=""
  for t in 1 2 3 4; do
    ph=$(curl -s -m 60 -X POST "$G/$P/photos" -F "source=@$s" -F published=false -F temporary=true | j id)
    u=$(curl -sg -m 30 "$G/$ph?fields=images" | python3 -c "import json,sys;print(max(json.load(sys.stdin)['images'],key=lambda i:i['width'])['source'])" 2>/dev/null)
    [ -n "$u" ] && c=$(curl -s -m 60 -X POST "$G/$IG/media" --form-string "image_url=$u" -F is_carousel_item=true | j id); [ -n "$c" ] && break; sleep 4; done
  [ -n "$c" ] || { echo "IG CAROUSEL FAIL $s"; exit 1; }; K="$K${K:+,}$c"; done
cap=$(sed -E 's#https?://(robayerwealthlab\.com[^ ]*)#\1 (🔗 link in bio)#' "$d/caption.txt")
c=$(curl -s -m 60 -X POST "$G/$IG/media" -F media_type=CAROUSEL -F "children=$K" --form-string "caption=$cap" | j id); [ -n "$c" ] || { echo "IG CAROUSEL FAIL parent"; exit 1; }
for i in $(seq 20); do s=$(curl -s "$G/$c?fields=status_code" | j status_code); [ "$s" = FINISHED ] || [ "$s" = ERROR ] && break; sleep 3; done; echo "container $s"
[ "$s" = FINISHED ] || exit 1; [ "${2:-}" = dry ] && exit 0
m=$(curl -s -m 60 -X POST "$G/$IG/media_publish" -F "creation_id=$c" | j id); [ -n "$m" ] || { echo "IG CAROUSEL FAIL publish"; exit 1; }
echo "CAROUSEL PUBLISHED $(curl -s "$G/$m?fields=permalink" | j permalink)" | tee "$d/igdone"
