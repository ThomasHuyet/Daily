# Sécurité

## Signaler une faille

Merci de ne pas ouvrir d'issue publique. Utilise le bouton **Report a vulnerability** de l'onglet [Security](https://github.com/ThomasHuyet/Daily/security) : le signalement reste privé.

## Ce que fait l'app

Daily est une PWA sans compte : l'historique des jeux et les réglages resteront dans le navigateur (IndexedDB) de l'appareil. Une petite fonction serveur lira les flux RSS d'une liste fixée dans le code ; elle ne reçoit aucune donnée personnelle.

## Contrôles automatiques

- À chaque PR et chaque lundi : recherche de secrets dans tout l'historique (gitleaks), audit des dépendances npm et de leurs signatures, analyse du code (CodeQL), revue des dépendances ajoutées.
- Dependabot : PR de mise à jour hebdomadaires et PR de sécurité dès qu'une faille est publiée.
