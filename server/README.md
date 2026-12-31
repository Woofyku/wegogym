# Le serveur de WE GO GYM

Un seul conteneur sert l'appli et relie les amis, à la même adresse (`https://gym.woofyku.wf`). Les données de chacun restent sur son téléphone : le serveur garde seulement la carte et les séances récentes de chacun, et ne les donne qu'à ses amis. Une base SQLite, aucun paquet à installer, aucun compte.

Il sert aussi de relais vers Lyfta (`lyfta.ts`) : l'appli lui donne la clé à chaque demande, il lit les séances sur `my.lyfta.app` et les rend. La clé n'est ni gardée ni écrite dans un journal.

## Derrière un tunnel Cloudflare

C'est l'installation en service. Ne pas lancer `install.sh` : le tunnel s'occupe du HTTPS.

```bash
cd wegogym/server && git pull && sudo docker compose up -d --build --wait friends
```

Le conteneur du tunnel doit être sur le même réseau (à refaire s'il est recréé), et son adresse de service est `http://friends:8787` :

```bash
sudo docker network connect wegogym_default <conteneur du tunnel>
```

Mise à jour automatique : `update.sh` ne fait rien tant que le dépôt n'a pas changé. Dans `sudo crontab -e` :

```
*/10 * * * * sh /chemin/wegogym/server/update.sh >> /var/log/wegogym.log 2>&1
```

## Installer sans tunnel

Il faut un VPS avec [Docker](https://docs.docker.com/engine/install/), les ports 80 et 443 ouverts, et un nom de domaine (ou un sous-domaine) qui pointe vers lui.

```bash
git clone --depth 1 https://github.com/Woofyku/wegogym.git
```

```bash
cd wegogym/server && sudo sh install.sh gym.mondomaine.fr
```

Pas de domaine : un sous-domaine gratuit chez [Duck DNS](https://www.duckdns.org) convient. Lancé sans domaine, l'installeur essaie `<ip>.sslip.io`, dont le certificat HTTPS peut être refusé certains jours (limite partagée avec tous ses utilisateurs).

Un site occupe déjà les ports 80 et 443 : l'installeur le voit, ne touche à rien, et donne les lignes à ajouter à Caddy ou nginx.

Pour une autre adresse que `gym.woofyku.wf` : la mettre aussi dans `src/data/friends-url.ts`.

## Entretenir

| Quoi | Commande, dans `wegogym/server` |
|---|---|
| Mettre à jour | `git pull && sudo sh install.sh` |
| Voir ce qui se passe | `sudo docker compose logs -f friends` |
| Copier la base | `sudo docker compose cp friends:/data ./copie` |
| Tout effacer | `sudo docker compose --profile https down -v` |

Une base perdue n'est pas grave pour les stats : chaque téléphone a les siennes et les renvoie. Les liens d'amitié se refont aussi à la première ouverture.

## Ce qu'il sait

- Chaque téléphone tire un secret au hasard. Le serveur n'en garde que l'empreinte, qui sert d'identifiant.
- Cet identifiant voyage dans le lien d'invitation : qui l'ouvre devient ami, dans les deux sens. Retirer un ami le bloque, même s'il garde le lien.
- Reçus : prénom, grades, volume de la semaine, séances datées des 45 derniers jours. Jamais le poids du corps, les repas, les courses ni les notes.
- Limites : 500 personnes (`PEOPLE_MAX`), 200 amis chacune, 128 Ko par envoi, 120 demandes par minute et par adresse. Seul le site `ORIGIN` peut l'appeler depuis un navigateur.
