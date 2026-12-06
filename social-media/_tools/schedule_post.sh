#!/usr/bin/env bash
# Usage: schedule_post.sh <path-without-extension> "<YYYY-MM-DD HH:MM Ghana time>"
# Uploads <path>.jpg as an unpublished photo, then schedules a feed post with <path>.txt as caption,
# so it shows under Meta Business Suite -> Content -> Scheduled. Prints the new post id.
set -euo pipefail
P=1174058309131272; G=https://graph.facebook.com/v27.0
b="$1"; T=$(TZ=Africa/Accra date -d "$2" +%s)
PH=$(curl -s -m 90 -X POST "$G/$P/photos" -F "source=@$b.jpg" -F published=false -F temporary=true | python3 -c "import json,sys;print(json.load(sys.stdin)['id'])")
curl -s -m 60 -X POST "$G/$P/feed" -F "message=<$b.txt" --form-string "attached_media[0]={\"media_fbid\":\"$PH\"}" -F published=false -F scheduled_publish_time=$T | python3 -c "import json,sys;print(json.load(sys.stdin)['id'])"
