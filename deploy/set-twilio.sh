#!/bin/sh
# Mete kle Twilio yo sou sèvè a pou kiosk la voye SMS (fich, manje a pare, lyen MonCash).
# Itilizasyon: cd /opt/deat-kiosk/deploy && sh set-twilio.sh
set -e
cd "$(dirname "$0")"
[ -f .env ] || { echo "Pa gen .env. Lanse ./setup-env.sh anvan."; exit 1; }
printf "Twilio Account SID (AC...): "; read -r TSID
printf "Twilio Auth Token: "; stty -echo 2>/dev/null || true; read -r TTOK; stty echo 2>/dev/null || true; echo
printf "Nimewo Twilio k ap voye SMS yo (egz. +15551234567): "; read -r TFROM
[ -n "$TSID" ] && [ -n "$TTOK" ] && [ -n "$TFROM" ] || { echo "Youn nan yo vid. Anyen pa chanje."; exit 1; }
tmp=$(mktemp)
grep -v -E '^(SMS_PROVIDER|TWILIO_SID|TWILIO_TOKEN|TWILIO_FROM)=' .env > "$tmp" || true
{ cat "$tmp"; echo "SMS_PROVIDER=twilio"; echo "TWILIO_SID=$TSID"; echo "TWILIO_TOKEN=$TTOK"; echo "TWILIO_FROM=$TFROM"; } > .env
rm -f "$tmp"; chmod 600 .env; unset TTOK
history -c 2>/dev/null || true
docker compose up -d --force-recreate app >/dev/null 2>&1
sleep 6
if docker exec deat-kiosk node -e "process.exit(process.env.SMS_PROVIDER==='twilio'?0:1)"; then echo "✓ SMS Twilio aktive sou kiosk la."; else echo "× Kiosk la pa jwenn kle yo. Gade: docker logs deat-kiosk"; fi
