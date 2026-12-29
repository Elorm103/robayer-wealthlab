#!/usr/bin/env bash
# Usage: carousel_fb.sh <carousels/dir> "<HH:MM>"   schedules a multi-photo Page post from slide-*.jpg + caption.txt; writes fbid
set -uo pipefail; cd "$(dirname "$0")/.."; G=https://graph.facebook.com/v27.0; P=1174058309131272; d="${1%/}"
[ -f "$d/fbid" ] && { echo "ALREADY SCHEDULED $d $(cat $d/fbid)"; exit 0; }
T=$(TZ=Africa/Accra date -d "$(basename "$d" | cut -c1-10) $2" +%s); A=(); i=0
for s in $(ls "$d"/slide-*.jpg | sort -V); do
  id=""; for t in 1 2 3; do id=$(curl -s -m 60 -X POST "$G/$P/photos" -F "source=@$s" -F published=false -F temporary=true | python3 -c 'import json,sys;print(json.load(sys.stdin).get("id",""))'); [ -n "$id" ] && break; sleep 3; done
  [ -n "$id" ] || { echo "FAIL photo $s"; exit 1; }; A+=(--form-string "attached_media[$i]={\"media_fbid\":\"$id\"}"); i=$((i+1)); done
r=$(curl -s -m 60 -X POST "$G/$P/feed" -F published=false -F unpublished_content_type=SCHEDULED -F "scheduled_publish_time=$T" --form-string "message=$(cat "$d/caption.txt")" "${A[@]}")
id=$(echo "$r" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("id",""))'); [ -n "$id" ] || { echo "FAIL $d $r"; exit 1; }
echo "$id" > "$d/fbid"; echo "SCHEDULED $d ($i slides) -> $id"
