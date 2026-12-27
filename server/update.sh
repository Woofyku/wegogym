#!/bin/sh
# Met l'appli et le serveur à jour si le dépôt a changé ; sinon ne fait rien. À lancer par cron.
# Une construction ratée laisse l'ancienne version en place, et sera retentée au passage suivant.
set -eu
cd "$(dirname "$0")"
# le dossier peut appartenir à un autre utilisateur que celui de cron
repo() { git -c safe.directory="$(dirname "$PWD")" "$@"; }
repo pull -q --ff-only
NEW=$(repo rev-parse HEAD)
[ "$NEW" != "$(cat .deployed 2>/dev/null || true)" ] || exit 0
docker compose up -d --build --wait friends
echo "$NEW" > .deployed
docker image prune -f --filter label=com.docker.compose.project=wegogym >/dev/null
echo "WE GO GYM : version $(repo rev-parse --short HEAD) en ligne"
