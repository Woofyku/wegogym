#!/bin/sh
# Installe ou met à jour WE GO GYM (l'appli et les amis) : sh install.sh gym.mondomaine.fr
# Sans domaine : une adresse gratuite tirée de l'IP du VPS (<ip>.sslip.io).
set -eu
cd "$(dirname "$0")"
stop() { echo "$1" >&2; exit 1; }

command -v docker >/dev/null || stop "Docker manque sur ce VPS. Installation : https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || stop "Il manque « docker compose » (paquet docker-compose-plugin)."
docker info >/dev/null 2>&1 || stop "Docker ne répond pas : relance avec sudo, ou démarre Docker."

saved() { [ -f .env ] && sed -n "s/^$1=//p" .env || true; }
DOMAIN=${1:-$(saved DOMAIN)}
PORT=${PORT:-$(saved PORT)}
export PORT="${PORT:-8787}"
if [ -z "$DOMAIN" ]; then
  IP=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
  case "$IP" in
    '' | 10.* | 192.168.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].* | 100.6[4-9].* | 127.*) stop "Je ne trouve pas l'IP publique : donne un domaine, sh install.sh amis.mondomaine.fr" ;;
  esac
  DOMAIN="$(echo "$IP" | tr . -).sslip.io"
fi
echo "$DOMAIN" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z0-9-]+$' || stop "Domaine incorrect : $DOMAIN"

start() {
  printf 'DOMAIN=%s\nORIGIN=https://%s\nCOMPOSE_PROFILES=%s\nPORT=%s\n' "$DOMAIN" "$DOMAIN" "$1" "${PORT:-8787}" > .env
  docker compose up -d --build --wait 2>&1 | tee .install.log
  ! grep -Eq 'address already in use|port is already allocated' .install.log
}
# un autre site occupe déjà les ports du web : on ne lance pas Caddy, c'est lui qui relaiera
PROFILE=https
if ! start https; then
  PROFILE=
  docker compose --profile https rm -sf https >/dev/null 2>&1 || true
  start '' || stop "Le port 8787 est déjà pris : relance avec PORT=8790 sh install.sh $DOMAIN"
fi
rm -f .install.log
curl -fsS -m 5 "http://127.0.0.1:$PORT/health" >/dev/null || stop "Le serveur n'a pas démarré : docker compose logs friends"

if [ -z "$PROFILE" ]; then
  cat <<TXT

Le serveur tourne sur 127.0.0.1:$PORT, mais les ports 80 et 443 sont déjà pris par un autre site.
Ajoute-lui $DOMAIN :
  Caddy : $DOMAIN { reverse_proxy 127.0.0.1:$PORT }
  nginx : dans un « server » en HTTPS pour $DOMAIN,
          location / { proxy_pass http://127.0.0.1:$PORT; proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for; }
Puis vérifie : https://$DOMAIN/health
TXT
  exit 0
fi
echo "Certificat HTTPS en cours…"
for _ in $(seq 1 30); do
  if curl -fsS -m 5 "https://$DOMAIN/health" >/dev/null 2>&1; then echo "C'est prêt : https://$DOMAIN"; exit 0; fi
  sleep 3
done
stop "https://$DOMAIN/health ne répond pas encore. Vérifie que le domaine pointe vers ce VPS et que les ports 80 et 443 sont ouverts, puis : docker compose logs https"
