#!/usr/bin/env bash
# Usage: story_publish.sh <YYYY-MM-DD> <1|2>  -> posts stories/<date>/<n>-*.jpg as a Facebook Page story and an Instagram story.
# Approval gate: needs stories/<date>/APPROVED (created only after the user approves that day's stories).
set -uo pipefail
G=https://graph.facebook.com/v27.0; P=1174058309131272; IG=17841480143993615
cd "$(dirname "$0")/.."
[ -f stories/$1/APPROVED ] || { echo "stories for $1 not approved"; exit 0; }
f=$(ls stories/$1/$2-*.jpg 2>/dev/null | head -1); [ -z "$f" ] && { echo "no story for $1 slot $2"; exit 0; }
jid() { python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("id") or d.get("post_id") or d.get("error",{}).get("message","ERR"))'; }
ph=$(curl -s -F "source=@$f" -F published=false "$G/$P/photos" | jid)
fb=$(curl -s -F "photo_id=$ph" "$G/$P/photo_stories" | jid)
tmp=$(curl -s -F "source=@$f" -F published=false -F temporary=true "$G/$P/photos" | jid)
url=$(curl -s "$G/$tmp?fields=images" | python3 -c 'import json,sys;print(max(json.load(sys.stdin)["images"],key=lambda i:i["width"])["source"])')
c=$(curl -s --form-string media_type=STORIES --form-string "image_url=$url" "$G/$IG/media" | jid)
for i in $(seq 1 20); do sleep 5; s=$(curl -s "$G/$c?fields=status_code" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("status_code"))'); [ "$s" = FINISHED ] && break; done
ig=$(curl -s -F "creation_id=$c" "$G/$IG/media_publish" | jid)
echo "STORY $f -> facebook:$fb instagram:$ig"
