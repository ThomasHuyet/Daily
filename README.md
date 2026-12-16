# Daily

La routine quotidienne d'environ 30 minutes, au même endroit : les petits jeux du jour (dans l'esprit de Wordle, Perceptle ou DailyGeo) et des news personnalisées sur les sujets choisis par l'utilisateur.

D'abord pour Thomas, puis ses amis, puis le public si c'est validé. Gratuit et local au départ, backend dès qu'une version est validée. Cible : PC Windows et Android.

## État

Cadrage de la V1 en cours. Pas encore de code : la spec doit d'abord être validée.

Fiche, décisions et idées du projet : vault [`ThomasHuyet/One-Piece`](https://github.com/ThomasHuyet/One-Piece), dossier `Agents/Jarvis/Projets/Daily/`.

## Stack envisagée

Base reprise d'[Optimizer](https://github.com/ThomasHuyet/Optimizer), à confirmer avec la spec :

| Brique | Choix envisagé | Rôle |
| --- | --- | --- |
| Interface | React + TypeScript | Écrans de l'app |
| Build et PWA | Vite + vite-plugin-pwa | App installable sur PC et Android, utilisable hors ligne |
| Style | Tailwind CSS | Mise en forme |
| Schémas | Zod | Validation des données (sujets suivis, flux de news) |
| Base locale | Dexie (IndexedDB) | Historique et réglages stockés sur l'appareil |
| Tests | Vitest | Tests automatiques |
| Serveur léger | Fonction serverless (Vercel) | Lire les flux de news que le navigateur ne peut pas charger directement |
| CI | GitHub Actions | Vérifications à chaque PR |

## Règles

- Jeux : pas de copie d'un jeu existant (nom, grille, couleurs, contenus). Liens vers les jeux officiels, ou jeux originaux.
- News : uniquement des API ou flux officiels (RSS des médias, API publiques), dans le respect de leurs conditions d'utilisation. Pas de scraping.
- Aucune clé d'API dans le code de l'app ni dans le repo.
