#!/usr/bin/env bash
# Post the Watch and Pray story image for a date and slot (am|pm) as a Page story.
# Usage: post_story.sh [YYYY-MM-DD] [am|pm]   (defaults: today UTC, am before 12:00 UTC else pm)
# Auth: the environment's proxy injects the user token for graph.facebook.com; the page token is fetched at run time.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PAGE=493146757216211
DATE="${1:-$(date -u +%F)}"
SLOT="${2:-$( [ "$(date -u +%H)" -lt 12 ] && echo am || echo pm )}"
F="$DIR/story_${DATE}_${SLOT}.jpg"
[ -f "$F" ] || { echo "no story for $DATE $SLOT"; exit 0; }
G=https://graph.facebook.com/v21.0
TOK=$(curl -s "$G/$PAGE?fields=access_token" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
# Fallback: the page token saved in this session's scratchpad (never printed)
[ -n "$TOK" ] || { K=/tmp/claude-0/s/652789878293/scratchpad/wp_tok; [ -f "$K" ] && TOK=$(cat "$K"); }
[ -n "$TOK" ] || { echo "no page token available"; exit 1; }
PID=$(curl -s -X POST "$G/$PAGE/photos" -F "source=@$F" --form-string "published=false" --form-string "access_token=$TOK" \
      | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
curl -s -X POST "$G/$PAGE/photo_stories" --form-string "photo_id=$PID" --form-string "access_token=$TOK"; echo
