#!/usr/bin/env bash
# Usage: reel_ig_publish.sh <fb_video_id> <caption.txt>  publishes a Page video's file to Instagram as a Reel.
set -euo pipefail
G=https://graph.facebook.com/v27.0; IG=17841480143993615
url=$(curl -sf "$G/$1?fields=source" | python3 -c 'import json,sys;print(json.load(sys.stdin)["source"])')
c=$(curl -sf -X POST "$G/$IG/media" -F media_type=REELS --form-string "video_url=$url" --form-string "caption=$(sed -E 's#https?://(robayerwealthlab\.com[^ ]*)#\1 (🔗 link in bio)#' "$2")" -F share_to_feed=true | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')
for i in $(seq 60); do s=$(curl -s "$G/$c?fields=status_code" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("status_code"))'); [ "$s" = FINISHED ] && break; [ "$s" = ERROR ] && { echo "IG ERROR: $(curl -s "$G/$c?fields=status")"; exit 1; }; sleep 10; done
m=$(curl -sf -X POST "$G/$IG/media_publish" -F "creation_id=$c" | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')
echo "REEL PUBLISHED $(curl -s "$G/$m?fields=permalink" | python3 -c 'import json,sys;print(json.load(sys.stdin)["permalink"])')"
