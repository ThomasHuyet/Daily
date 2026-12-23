# Consignes pour Claude

Projet Daily de Thomas, suivi par l'agent Ultron. Méthode, rôles et règles de merge : vault `ThomasHuyet/One-Piece`, notes `Agents/Methode_commune.md` et `Agents/Ultron/Ultron.md`. Fiche, décisions et idées du projet : `Agents/Ultron/Projets/Daily/`.

- Thomas est product owner et ne code pas : PR expliquées pour un non-développeur, section « Ce qui change pour toi » en tête.
- Pas de code sans spec validée ; une PR par fonctionnalité ; écarts à la spec listés dans la PR.
- Français partout (docs, commits, UI, commentaires) ; identifiants de code en anglais.
- Après un merge, mettre à jour la fiche du projet dans le vault (PR sur One-Piece).
- Jeux : ne jamais reproduire un jeu existant (nom, grille, couleurs, mots ou images du jour). Lien vers le jeu officiel, ou jeu original.
- News : API ou flux officiels uniquement, pas de scraping ; vérifier les conditions d'utilisation d'une source avant de l'intégrer. Aucune clé d'API dans le code de l'app ni dans le repo.
- Repo public : pas de donnée personnelle réelle dans le repo, les tests, les captures ou les issues.
- Avant une PR : `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Commandes et organisation du code : `README.md`.
