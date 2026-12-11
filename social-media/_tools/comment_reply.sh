#!/usr/bin/env bash
# Usage: comment_reply.sh fb|ig <comment_id> "<reply text>"
set -euo pipefail
G=https://graph.facebook.com/v27.0
case $1 in
  fb) curl -s -X POST "$G/$2/comments" --data-urlencode "message=$3" ;;
  ig) curl -s -X POST "$G/$2/replies"  --data-urlencode "message=$3" ;;
  *) echo "platform must be fb or ig" >&2; exit 1 ;;
esac
echo
