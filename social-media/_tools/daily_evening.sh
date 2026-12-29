#!/usr/bin/env bash
# Usage: daily_evening.sh [YYYY-MM-DD]   the 19:30 Ghana time run, safe to repeat:
# 1 Instagram post (Reel or carousel)  2 Stories on Facebook + Instagram  3 schedule on Facebook anything now inside its ~28-day window  4 check Facebook's post went live
cd "$(dirname "$0")/.."; G=https://graph.facebook.com/v27.0; D=${1:-$(TZ=Africa/Accra date +%F)}
c=$(ls -d carousels/"$D"-5-* 2>/dev/null | head -1); r=$(ls reels/"$D"-5-*.mp4 2>/dev/null | head -1)
[ -z "$c$r" ] && echo "!! NOTHING PREPARED FOR $D"
if [ -n "$c" ]; then (_tools/carousel_ig.sh "$c") & [ -f "$c/story.mp4" ] && (_tools/story_video.sh "$c/story.mp4") & fi
if [ -n "$r" ]; then (_tools/reel_ig_slot.sh "$D" 5-evening) & (_tools/story_video.sh "$r") & fi
wait
lim=$(date -d "$D +28 days" +%F)
for f in reels/20*-5-evening-*.mp4; do d=$(basename "$f" | cut -c1-10); [[ "$d" > "$D" && ! "$d" > "$lim" ]] && [ ! -f "${f%.mp4}.fbid" ] && [ ! -f "${f%.mp4}.igonly" ] && _tools/reel_put.sh "$d" 5 19:30; done
for k in carousels/20*; do d=$(basename "$k" | cut -c1-10); [[ "$d" > "$D" && ! "$d" > "$lim" ]] && [ ! -f "$k/fbid" ] && _tools/carousel_fb.sh "$k" 19:30; done
id=$(cat "${r%.mp4}.fbid" "$c/fbid" 2>/dev/null | head -1)
[ -n "$id" ] && echo "FACEBOOK today: $(curl -s "$G/$id?fields=$([ -n "$r" ] && echo published || echo is_published),permalink_url")"
n=$(date -d "$D +1 day" +%F); ls reels/"$n"-5-*.fbid carousels/"$n"-5-*/fbid 2>/dev/null | grep -q . && echo "TOMORROW $n: ready" || echo "!! TOMORROW $n: NOTHING SCHEDULED"
