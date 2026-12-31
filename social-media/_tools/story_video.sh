#!/usr/bin/env bash
# Usage: story_video.sh <file.mp4|marker-name> [dry]   posts a vertical video (<=60s) to Facebook and Instagram Stories.
# <file>.storydone prevents double posting. "dry" uploads without publishing (test).
set -uo pipefail
G=https://graph.facebook.com/v27.0; P=1174058309131272; IG=17841480143993615; f="$1"; m="${f%.mp4}.storydone"; sz=$(stat -Lc%s "$f")
j(){ python3 -c "import json,sys
try: print(json.load(sys.stdin).get('$1',''))
except Exception: print('')"; }
[ "${2:-}" != dry ] && touch "$m"
if [ "${2:-}" = dry ] || ! grep -q '^FB ok' "$m"; then
  r=$(curl -s -X POST "$G/$P/video_stories" -F upload_phase=start); v=$(echo "$r" | j video_id); u=$(echo "$r" | j upload_url)
  if [ -z "$v" ]; then echo "FB STORY FAIL start: $r"; else
    up=$(curl -s -X POST "$u" -H "offset: 0" -H "file_size: $sz" --data-binary @"$f"); echo "FB upload: $up" | head -c 300; echo
    if [ "${2:-}" != dry ]; then r=$(curl -s -X POST "$G/$P/video_stories" -F upload_phase=finish -F video_id="$v"); echo "$r" | grep -q '"success": *true' && { echo "FB ok $r" >> "$m"; echo "FB STORY POSTED"; } || echo "FB STORY FAIL finish: $r"; fi; fi; fi
if [ "${2:-}" = dry ] || ! grep -q '^IG ok' "$m"; then
  # Instagram Stories take 60 s at most: longer videos are cut (CUT=<seconds> picks a clean sentence end)
  if [ "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | cut -d. -f1)" -ge 60 ]; then k=${CUT:-58}; t=$(mktemp -d)/story.mp4
    ffmpeg -y -loglevel error -i "$f" -t "$k" -vf "fade=t=out:st=$(python3 -c "print($k-.4)"):d=0.4" -af "afade=t=out:st=$(python3 -c "print($k-.4)"):d=0.4" -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$t" && { f="$t"; sz=$(stat -Lc%s "$f"); }; fi
  c=""; for try in $(seq 10); do   # upload host fails at random: new container per try
    c=$(curl -s -m 40 -X POST "$G/$IG/media" -F media_type=STORIES -F upload_type=resumable | j id); [ -z "$c" ] && { sleep 5; continue; }
    up=$(curl -s -m 120 -X POST "https://rupload.facebook.com/ig-api-upload/v27.0/$c" -H "offset: 0" -H "file_size: $sz" --data-binary @"$f"); echo "$up" | grep -q '"success":true' && break; c=""; sleep 4; done
  if [ -z "$c" ]; then echo "IG STORY FAIL after 10 tries: $up"; else echo "IG upload ok (try $try)"
    for i in $(seq 40); do s=$(curl -s "$G/$c?fields=status_code" | j status_code); [ "$s" = FINISHED ] || [ "$s" = ERROR ] && break; sleep 6; done; echo "IG container: $s"
    if [ "${2:-}" != dry ] && [ "$s" = FINISHED ]; then r=$(curl -s -X POST "$G/$IG/media_publish" -F creation_id="$c"); echo "$r" | grep -q '"id"' && { echo "IG ok $r" >> "$m"; echo "IG STORY POSTED"; } || echo "IG STORY FAIL: $r"; fi; fi; fi
