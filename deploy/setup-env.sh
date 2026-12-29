#!/bin/sh
# Kreye deploy/.env ak kle o aza (yon sèl fwa). Pa janm mete .env sou GitHub.
set -e
cd "$(dirname "$0")"
if [ -f .env ]; then echo ".env egziste deja, m pa chanje l."; exit 0; fi
umask 077
cat > .env <<EOT
DB_PASSWORD=$(openssl rand -hex 24)
DB_ROOT_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 48)
SMS_PROVIDER=dev
DEMO_PAYMENTS=1
EOT
echo ".env kreye."
