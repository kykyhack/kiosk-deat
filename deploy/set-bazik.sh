#!/bin/sh
# Mete kle Bazik (MonCash) yo sou sèvè a, san yo pa parèt sou ekran an ni nan istorik la.
# Itilizasyon: cd /opt/deat-kiosk/deploy && sh set-bazik.sh
set -e
cd "$(dirname "$0")"
[ -f .env ] || { echo "Pa gen .env. Lanse ./setup-env.sh anvan."; exit 1; }
printf "Bazik User ID (bzk_...): "; read -r BID
printf "Bazik Secret Key (sk_..., li pap parèt): "; stty -echo; read -r BSK; stty echo; echo
[ -n "$BID" ] && [ -n "$BSK" ] || { echo "Kle yo vid. Anyen pa chanje."; exit 1; }
tmp=$(mktemp)
grep -v -E '^(BAZIK_USER_ID|BAZIK_SECRET_KEY|PUBLIC_URL)=' .env > "$tmp" || true
{ cat "$tmp"; echo "BAZIK_USER_ID=$BID"; echo "BAZIK_SECRET_KEY=$BSK"; echo "PUBLIC_URL=https://kiosk.deatsfood.com"; } > .env
rm -f "$tmp"; chmod 600 .env
unset BSK
docker compose up -d --force-recreate app >/dev/null 2>&1
sleep 6
if docker logs deat-kiosk 2>&1 | tail -20 | grep -q 'Bazik aktive'; then echo "✓ MonCash (Bazik) aktive sou kiosk la."; else echo "× Kiosk la pa jwenn kle yo. Gade: docker logs deat-kiosk"; fi
