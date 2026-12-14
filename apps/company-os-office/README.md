# Bureau des agents

Extension native du Twenty Railway déployé depuis la branche `deploy/serverless-web` du fork. La page affiche les agents et leurs tâches à partir du dépôt privé Company OS, avec l’heure du commit qui alimente la vue. Un claim en cours indique un état déclaré.

Twenty fournit le titre et la navigation de la page. La barre du bureau regroupe le filtre de statut et la fraîcheur des données. Cliquer sur un agent dans le plan ou le choisir dans la fiche ouvre son activité. Le compteur de messages recense les fichiers encore présents dans les boîtes du bus.

Chaque fiche propose **Ouvrir un 1:1** et **Envoyer un message**. Le lanceur macOS ouvre `cos chat` ou `cos add` dans une fenêtre Ghostty à un seul panneau, avec Terminal comme repli. La session utilise le CLI installé sur le Mac. Les demandes asynchrones restent dans Twenty jusqu’à leur dépôt confirmé dans le bus GitHub par la routine `office-messages` du Company OS.

Installer le lanceur sur un Mac disposant du CLI Company OS et de Codex.

```sh
bash macos/install.sh
```

Le workflow **Bureau Twenty** du Company OS envoie chaque synthèse avec `OFFICE_SYNC_SECRET`. La clé est stockée dans les secrets GitHub du dépôt privé et dans les variables secrètes de l’application Twenty. La route de lecture demande une session Twenty. L’application utilise un seul enregistrement pour le dernier état publié.

Vérification depuis ce dossier.

```sh
YARN_IGNORE_PATH=1 corepack yarn install --immutable
YARN_IGNORE_PATH=1 corepack yarn typecheck
```

Appliquer depuis le dossier Company OS avec le lanceur Twenty et le chemin de cette extension. Utiliser `--create` à la première installation.

```sh
YARN_IGNORE_PATH=1 bash scripts/twenty.sh app apply --path /chemin/vers/twenty/apps/company-os-office --no-prune
```

Plan et sprites composés avec le [Pixel Office Asset Pack de 2dPig](https://2dpig.itch.io/pixel-office), distribué sous [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Le plan du bureau est original.

## Drive de l’agence

L’onglet natif **Drive** ouvre **Tous les fichiers** dans Twenty. **Accueil** dans la barre latérale ramène au CRM. Les raccourcis **Tous les fichiers** et **Corbeille** utilisent les pages et les icônes de la navigation Twenty. Les favoris et les dossiers sont aussi accessibles depuis **Emplacements**. Le workspace doit activer `IS_CUSTOMIZABLE_SIDEBAR_ENABLED` pour utiliser les onglets natifs. Le Drive intègre [Chonky2](https://github.com/owlpro/chonky2) (MIT) dans un cadre isolé. Le moteur gère notamment les vues liste et grille, la sélection multiple, le menu contextuel et le glisser-déposer. Les actions de stockage passent par le Worker de ce dépôt et le bucket R2 privé `company-os-files`. Les fichiers et le catalogue ne sont pas publiés sur GitHub.

La logique Twenty vérifie la session du workspace et obtient du Worker une session temporaire pour le navigateur. Les transferts utilisent des liens signés de courte durée. Les changements de dossier, le renommage, la copie et la corbeille modifient le catalogue. Le contenu d’un fichier reste identifié par une clé stable.

Construire et déployer le navigateur et son Worker depuis le même commit que l’extension Twenty.

```sh
cd apps/company-os-office/r2-worker/browser
npm ci
npm run build
cd ..
npx wrangler deploy
```

Le Worker attend les secrets `DRIVE_SECRET` et `DRIVE_LINK_SECRET` dans Cloudflare. Dans Twenty, `DRIVE_STORAGE_URL` indique l’origine du Worker et `DRIVE_STORAGE_SECRET` contient la même valeur que `DRIVE_SECRET`.

Au-delà de 90 Mio, le navigateur et la commande `drive put` envoient le fichier à R2 par morceaux de 32 Mio, jusqu’à 312,5 Gio par fichier. Le Drive affiche la progression de l’import et délègue le téléchargement au navigateur. Les demandes par plage d’octets permettent au navigateur de reprendre un téléchargement tant que son lien signé est valide. Pour les gros fichiers, ce lien est valable 24 heures.
