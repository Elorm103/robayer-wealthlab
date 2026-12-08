#!/usr/bin/env bash
# Usage: reel_publish.sh <reels/NAME (no ext)> fb "<YYYY-MM-DD HH:MM Ghana>"   -> schedules the video on the Facebook Page
#        reel_publish.sh <reels/NAME (no ext)> ig                              -> publishes now as an Instagram Reel
# Needs NAME.mp4 and NAME.txt (caption). Uses a temporary unpublished FB video as the public URL for Instagram.
set -euo pipefail
G=https://graph.facebook.com/v27.0; P=1174058309131272; IG=17841480143993615
base=$1; mode=$2; cap=$(cat "$base.txt")
jid() { python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("id") or d.get("error",{}).get("message","ERR"))'; }
if [ "$mode" = fb ]; then
  ts=$(TZ=Africa/Accra date -d "$3" +%s)
  curl -s -F "source=@$base.mp4" -F published=false -F "scheduled_publish_time=$ts" --form-string "description=$cap" "$G/$P/videos" | jid
  exit
fi
vid=$(curl -s -F "source=@$base.mp4" -F published=false "$G/$P/videos" | jid)
for i in $(seq 1 30); do sleep 10; st=$(curl -s "$G/$vid?fields=status" | python3 -c 'import json,sys;print(json.load(sys.stdin)["status"]["video_status"])'); [ "$st" = ready ] && break; done
src=$(curl -s "$G/$vid?fields=source" | python3 -c 'import json,sys;print(json.load(sys.stdin)["source"])')
c=$(curl -s --form-string media_type=REELS --form-string "video_url=$src" --form-string "caption=$cap" --form-string share_to_feed=true "$G/$IG/media" | jid)
for i in $(seq 1 40); do sleep 10; s=$(curl -s "$G/$c?fields=status_code" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("status_code"))'); [ "$s" = FINISHED ] && break; [ "$s" = ERROR ] && { echo "IG processing error"; exit 1; }; done
m=$(curl -s -F "creation_id=$c" "$G/$IG/media_publish" | jid)
curl -s -X DELETE "$G/$vid" >/dev/null
echo "PUBLISHED reel $base -> $(curl -s "$G/$m?fields=permalink" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("permalink"))')"
