#!/bin/sh
set -eu

sync_live_data() {
  if node /app/pipeline/fetch_live_events.mjs; then
    mkdir -p /usr/share/nginx/html/data/live
    for f in /app/public/data/live/*; do
      [ -f "$f" ] || continue
      base="$(basename "$f")"
      cp -f "$f" "/usr/share/nginx/html/data/live/.${base}.tmp"
      mv -f "/usr/share/nginx/html/data/live/.${base}.tmp" "/usr/share/nginx/html/data/live/${base}"
    done
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Canli veriler guncellendi."
  else
    echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Canli veri guncelleme basarisiz." >&2
  fi
}

(
  sleep 2
  sync_live_data
  while true; do
    sleep 900
    sync_live_data
  done
) &

exec nginx -g 'daemon off;'
