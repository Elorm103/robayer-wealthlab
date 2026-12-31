#!/usr/bin/env bash
# Usage: reel_ig_publish.sh <fb_video_id> <caption.txt> [file.mp4]  (with file.mp4: direct upload via rupload)  publishes a Page video's file to Instagram as a Reel.
set -euo pipefail
G=https://graph.facebook.com/v27.0; IG=17841480143993615
cap=$(sed -E 's#https?://(robayerwealthlab\.com[^ ]*)#\1 (🔗 link in bio)#' "$2")
# custom cover: the Page video's preferred thumbnail (set by cover_render.py upload) as a public URL
cov=""; [ -n "$1" ] && cov=$(curl -sfg "$G/$1/thumbnails?fields=is_preferred,uri" | python3 -c 'import json,sys;print(next((x["uri"] for x in json.load(sys.stdin)["data"] if x["is_preferred"]),""))' || true)
CV=(); [ -n "$cov" ] && CV=(--form-string "cover_url=$cov")
[ -z "$cov" ] && [ -n "${THUMB_OFFSET:-}" ] && CV=(-F "thumb_offset=$THUMB_OFFSET")
if [ -n "${3:-}" ]; then
  # Instagram's upload host fails at random (seen 29 Dec 2026, about half the tries): new container per try, up to 10
  ok=""
  for try in $(seq 10); do
    c=$(curl -s -m 40 -X POST "$G/$IG/media" -F media_type=REELS -F upload_type=resumable --form-string "caption=$cap" -F share_to_feed=true "${CV[@]}" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("id",""))' || true)
    [ -z "$c" ] && { sleep 5; continue; }
    up=$(curl -s -m 120 -X POST "https://rupload.facebook.com/ig-api-upload/v27.0/$c" -H "offset: 0" -H "file_size: $(stat -Lc%s "$3")" --data-binary @"$3" || true)
    echo "$up" | grep -q '"success":true' && { ok=1; break; }
    sleep 4
  done
  [ -n "$ok" ] || { echo "IG UPLOAD ERROR after 10 tries: $up"; exit 1; }
else
  url=$(curl -sf "$G/$1?fields=source" | python3 -c 'import json,sys;print(json.load(sys.stdin)["source"])')
  c=$(curl -sf -X POST "$G/$IG/media" -F media_type=REELS --form-string "video_url=$url" --form-string "caption=$cap" -F share_to_feed=true "${CV[@]}" | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')
fi
s=""; for i in $(seq 60); do s=$(curl -s "$G/$c?fields=status_code" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("status_code"))' || true); [ "$s" = FINISHED ] && break; [ "$s" = ERROR ] && { echo "IG ERROR: $(curl -s "$G/$c?fields=status")"; exit 1; }; sleep 10; done
[ "$s" = FINISHED ] || { echo "IG NOT READY after 10 min: container $c status $s"; exit 1; }
r=$(curl -s -X POST "$G/$IG/media_publish" -F "creation_id=$c" || true); m=$(echo "$r" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("id",""))' || true)
[ -n "$m" ] || { echo "IG PUBLISH ERROR (check the profile before retrying): $r"; exit 1; }
echo "REEL PUBLISHED $(curl -s "$G/$m?fields=permalink" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("permalink"))' || true)"
