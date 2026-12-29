# ZeroTadpole – Adaptive World (première étape)

## Démarrage et performance

- Le code existant est conservé. Les scripts essentiels sont téléchargés en parallèle et exécutés dans l'ordre, sans police externe. Le compteur suit les chargements réels. L'écran disparaît après l'initialisation et la première boucle, sans délai artificiel.
- Les systèmes avancés existants restent essentiels. La seconde interface GameUI, redondante, est conservée dans les sources mais n’est plus chargée par défaut, afin d’éviter des menus superposés. Le rendu Three.js optionnel démarre après l’affichage initial. Voir GLOBAL-CLIENT.md.
- Le client garde la simulation historique à 30 Hz. Trois budgets visuels, 35/85/150 particules, ajustent affichage et fréquence des actualisations UI selon appareil et coût mesuré. La qualité remonte lentement pour éviter l'oscillation.
- Les indications réseau disponibles dans le navigateur ajustent uniquement les messages de mouvement; une file WebSocket saturée n'accumule pas de nouvelles positions. Les commandes de jeu ne sont pas filtrées. Timeout et reconnexion existante.
- Le serveur HTTP propose gzip si accepté, ETags et cache de courte durée pour les ressources. Aucun CDN ou service payant obligatoire.
- Une connexion est toujours nécessaire pour participer à un monde en ligne. Pas de promesse de temps de chargement universel.

## Monde vivant : v1

Le directeur serveur produit une phase ambiante partagée toutes les 15 minutes, déterministe à partir de l'heure UTC. Le niveau d'activité décrit la population par tranche (sans identifier les joueurs). Le client reçoit le même état à l'entrée et lors des changements, adapte progressivement les couleurs et affiche la phase. Les événements existants ne sont plus lancés dans un monde vide. Aucune difficulté, économie, monnaie ou récompense ne change avec ce premier directeur.

## Vision à développer après validation

1. Persistance et identité stable : comptes, transactions, sauvegardes, inventaire et progression serveur, restauration, limites anti-triche. Vérifier licences du code et des ressources.
2. Directeur écologique : espèces migrantes, ressources régénératives, zones évolutives, météo et courants, événements coopératifs accessibles. Règles bornées, simulation déterministe rejouable, contrôle admin et journal.
3. Difficulté adaptative sans avantage payant : états de monde communs, défis choisis, aide transparente pour débutants; jamais de changement caché des chances ou des prix en fonction des dépenses.
4. Contenu saisonnier à coût fixe : générateur procédural, banque de quêtes validées, événements asynchrones. Les contenus IA éventuels sont préparés hors du serveur temps réel, modérés et publiés uniquement après validation.
5. Exploitation : Docker, TLS/WSS, supervision, retour arrière, sauvegardes hors hôte, alertes et procédure de secours. Paiements sur un prestataire autorisé, validation serveur avec idempotence, cosmétiques facultatifs (pas de pay-to-win, loot boxes ni pression artificielle).
6. Mesurer avant de commercialiser : taux de première session réussie, temps jusqu'à la première image, temps jusqu'au welcome, p50/p95, débit, CPU, rétention volontaire. Pas de collecte de données personnelles superflues.

## Vérification

```sh
node --test tests/adaptive-runtime.test.cjs
php tests/world-director.php
php -l start_web.php
php -l Server/EventSystem.php
php -l Server/WorldDirector.php
composer install
php start.php start
```

Sur PC et mobile, tester démarrage à froid et à chaud, réseau lent simulé (3G, déconnexion, serveur indisponible), faibles performances CPU, retour de veille, réception des événements/états, inventaire, chat, échange, reconnexion. Tester le cache et les réponses gzip (`curl -I`, `curl --compressed`). Mesurer les performances avant fusion. Les tests Node ne remplacent pas l'intégration PHP/Workerman ni un vrai test navigateur.
