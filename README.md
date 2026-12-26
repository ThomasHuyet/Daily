# Picore

Nouveau nom de Daily, choisi par Thomas le 2026-12-26. Le repo, la base locale (`daily`), le format des sauvegardes et l’adresse Vercel gardent l’ancien nom.

La routine quotidienne d'environ 30 minutes, au même endroit : les petits jeux du jour (dans l'esprit de Wordle, Perceptle ou DailyGeo) et des news personnalisées sur les sujets choisis par l'utilisateur.

D'abord pour Thomas, puis ses amis, puis le public si c'est validé. Gratuit et local au départ, backend dès qu'une version est validée. Cible : PC Windows et Android.

## État

Spec V3 validée le 2026-12-26 (style « paquet de cartes »), livrée en cinq PR ; déjà faits : le style, le menu à quatre pages, la page Moi, le paquet du jour, les sujets, la page News et les jeux maison. Pages Jeux (nos deux jeux du jour, « Remets dans l'ordre » et « Que s'est-il passé ? », par niveaux ; cartes-liens vers les jeux officiels, résultat collé facultatif ; onglets « À volonté » et « À plusieurs » pour les jeux non quotidiens), Aujourd'hui (le paquet du jour : cinq news, « Ce jour-là », citation, geste utile), Moi (calendrier, favoris, statistiques par jeu, accès aux réglages) et News (sujets de la semaine et du mois, fiche d'un sujet, une rangée de cartes par thème, le projet GitHub de la semaine dans Tech, choix des sources). Réglages (liste des jeux, sujets suivis et mots-clés, export et import).

Fiche, décisions et idées du projet : vault [`ThomasHuyet/One-Piece`](https://github.com/ThomasHuyet/One-Piece), dossier `Agents/Ultron/Projets/Daily/`.

## Stack

Base reprise d'[Optimizer](https://github.com/ThomasHuyet/Optimizer). Les news passent par une fonction serveur Vercel (`api/news.ts`), qui ne lit que les flux listés dans `src/news/sources.ts`. `api/repere.ts` et `api/ephemeride.ts` lisent Wikipédia en français. `api/projet.ts` lit la recherche officielle de GitHub (projet de la semaine).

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

## Commandes

```bash
npm install        # installer les dépendances (une fois)
npm run dev        # lancer l'app en local (http://localhost:5173), sans la fonction serveur des news
npx vercel dev     # lancer l'app avec la fonction serveur des news
npm run typecheck  # vérifier les types
npm run lint       # vérifier le style du code
npm test           # tests
npm run build      # compiler dans dist/
npm run icons      # régénérer les icônes depuis public/favicon.svg
```

## Organisation

```
src/App.tsx      navigation et liste des pages
src/pages/       écrans : Aujourd'hui, News, Jeux, Moi, Réglages
src/games/       jeux : liste par défaut, jeux non quotidiens (extras.ts, sans effet sur la journée), base locale (Dexie), jeux joués, liste de jeux de chaque jour, résultats collés, statistiques
src/news/        news : thèmes, médias et flux autorisés, lecture RSS/Atom, stockage, regroupement par sujet
src/subjects/    cartes et fiche d'un sujet
                 profils de l'accueil : src/news/profiles.ts (thèmes et médias), src/packet/select.ts (choix des cinq cartes)
                 « Ça ne me plaît pas » : src/news/dismissed.ts (règles et bilan), src/packet/dismiss.ts (écarter, annuler)
api/news.ts      fonction serveur : lit les flux d'un sujet et renvoie les titres
api/ephemeride.ts fonction serveur : événements d'un jour de l'année, lus sur Wikipédia (cache d'un jour)
src/packet/      paquet du jour : choix des cartes, pile à glisser, « Tout voir », partage
src/events/      « Ce jour-là » : lecture et choix des événements
src/guess/       jeu maison « Que s'est-il passé ? » : question du jour, niveaux, réponse
src/order/       jeu maison « Remets dans l'ordre » : niveaux, partie du jour, règles, lignes à glisser
src/home/        bloc « Tes jeux du jour » de la page Jeux : jeux restants, ouverture de tous les jeux d'un coup
src/today/       cartes du jour : citations et gestes utiles sourcés, choix selon la date
src/settings/    réglages (jeux, sujets, mots-clés) et sauvegarde JSON
src/ui/          composants communs
src/lib/useToday.ts  jour courant, mis à jour à minuit
src/lib/days.ts  calculs de jours (format AAAA-MM-JJ)
tests/           tests Vitest
```

## Règles

- Jeux : pas de copie d'un jeu existant (nom, grille, couleurs, contenus). Liens vers les jeux officiels, ou jeux originaux.
- News : uniquement des API ou flux officiels (RSS des médias, API publiques), dans le respect de leurs conditions d'utilisation. Pas de scraping.
- Aucune clé d'API dans le code de l'app ni dans le repo.
