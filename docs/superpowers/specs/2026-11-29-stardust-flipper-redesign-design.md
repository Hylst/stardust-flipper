# Refonte du plateau de Flipper Stardust '87

Date : 2026-11-29
Auteur : Geoffroy Streit (Hylst), avec l'aide d'une IA
Statut : proposition à valider

## 1. Intention

Le jeu actuel frustre plus qu'il ne divertit. La bille se coince dans un creux de 7 px entre le guide droit et la paroi du plongeur. Les flippers tournent autour de leur milieu au lieu de leur axe, ce qui réduit leur portée utile à 50 px. Les slingshots et les guides se superposent, les poteaux sont des cercles isolés, il n'y a ni inlane ni outlane, et le tilt est absent.

La refonte doit donner un plateau lisible, un parcours de bille crédible et des commandes prévisibles, sans changer l'identité visuelle ni le format de publication.

## 2. Objectifs

- Un bas de plateau avec inlanes et outlanes, slingshots alignés, guides continus et aucune poche plus étroite qu'une bille.
- Des flippers de 100 px utiles, avec le pivot à une extrémité, et un rendu identique à la physique.
- Un tilt jouable : secousses, avertissements, tilt franc.
- Une recherche de bille automatique en filet de sécurité.
- Une physique stable à 240 Hz, sans traversée de mur.
- Un test objectif : 200 billes lâchées, aucune ne reste coincée.
- Un build toujours en un seul fichier, sans ressource externe.

## 3. Non-objectifs

- Pas de nouveau moteur physique.
- Pas de refonte des règles de score : bumpers, voies, cibles, orbites, multiboule et multiplicateur restent.
- Pas de compte, pas de serveur, pas de classement en ligne.
- Pas de refonte de la page : mêmes panneaux, mêmes polices, même direction artistique.

## 4. Anti-objectifs

- Un plateau plus joli mais avec des poches.
- Un tilt qui se déclenche au hasard ou qui punit un joueur qui ne secoue pas.
- Un test qui ne vérifie que le lancement.
- Une régression des 78 pages du portail.

## 5. Contraintes

- Source `Hylst/stardust-flipper`, build Vite avec base `/stardust-flipper/`, React 19, Matter.js et Canvas 2D.
- Build en un seul fichier, polices locales, zéro requête externe au runtime.
- Français, pas de tiret cadratin, pas d'emoji décoratif.
- La clé `localStorage` `pin87_hs` est conservée.
- La page reste une des 78 cartes, 77 jeux et 79 URL du sitemap.
- Les garde-fous games restent verts : `check-assets`, `check-counts`, `check-docs`, `check-sources`, `check-a11y`, `check-game-interactions`, `check-smoke-all`, `check-prod`, `check-lighthouse`.

## 6. Approches

Trois approches ont été examinées.

1. Garder Matter.js et réécrire la table. Retenue. Les bugs actuels sont géométriques, pas une limite du moteur. La physique est stabilisée par quatre sous-pas à 240 Hz, des murs plus épais et un test de pluie de 200 billes.
2. Écrire un moteur de flipper maison. Rejetée pour cette passe : meilleur contrôle, mais réécriture des bumpers, slingshots, cibles et orbites, avec un risque de régression trop élevé pour un seul jeu.
3. Passer à planck.js ou rapier2d. Rejetée : nouvelle dépendance, bundle plus lourd et migration complète de la table et du rendu.

## 7. Conception

### 7.1 Repères

Le canvas reste en 460 x 740. La bille garde un rayon de 11,5 px, soit 5 % de la largeur, comme une bille de flipper sur un plateau widebody. Les murs font 8 à 10 px d'épaisseur. L'origine est en haut à gauche, y croît vers le bas.

### 7.2 Géométrie du plateau

Les coordonnées ci-dessous sont un point de départ. Le builder peut les ajuster de plus ou moins 10 px, à condition que le test de pluie reste vert.

| Élément | Géométrie |
|---|---|
| Cadre jouable | x = 30 à 406, y = 52 à 700 |
| Arche haute | 16 segments de (30, 190) à (230, 56) puis à (406, 190) |
| Couloir du plongeur | x = 410 à 452, y = 60 à 700, ressort à y = 698 |
| Sortie du plongeur | (390, 88), vitesse vers la gauche, sans téléportation |
| Voies hautes | capteurs en (150, 158), (230, 158), (310, 158), 38 x 14 |
| Séparateurs de voies | (190, 150) et (270, 150), rayon 5 |
| Bumpers | (230, 255), (170, 345), (290, 345), rayon 24 |
| Cibles tombantes | x = 104, y = 185, 225, 265, 18 x 30, mur arrière x = 94 |
| Rampe sous les cibles | (90, 300) à (130, 320) |
| Orbite gauche | x = 32 à 66, y = 150 à 330, capteur (49, 240), 30 x 20 |
| Orbite droite | x = 368 à 402, y = 150 à 330, capteur (385, 240), 30 x 20 |
| Sortie d'orbite gauche | guide (66, 330) à (100, 380) à (130, 420) |
| Sortie d'orbite droite | guide (368, 330) à (340, 380) à (310, 420) |
| Slingshot gauche | triangle (70, 592), (168, 566), (120, 520) |
| Slingshot droit | triangle (390, 592), (292, 566), (340, 520) |
| Guide d'inlane gauche | (168, 566) à (196, 620) à (205, 620) |
| Guide d'inlane droit | (292, 566) à (264, 620) à (255, 620) |
| Poteaux | (168, 560) et (292, 560), rayon 6 |
| Flipper gauche | pivot (125, 638), longueur 100, hauteur 20, repos +0,52 rad, haut -0,58 rad |
| Flipper droit | pivot (335, 638), longueur 100, hauteur 20, repos -0,52 rad, haut +0,58 rad |
| Drain | capteur x = 32 à 406, y = 748 |
| Murs latéraux | gauche x = 32 de y = 190 à 700, droite x = 402 de y = 190 à 700 |

Le bas du plateau forme deux Y lisibles. La bille qui descend le long d'un mur peut prendre l'outlane, qui draine à l'extérieur du flipper, ou l'inlane, qui la dépose sur le flipper. Le slingshot est le séparateur. Les deux flippers laissent un drain central de 36 px entre leurs pointes au repos, soit une bille et demie.

Le couloir du plongeur se termine par une courbe qui transforme la montée verticale en entrée vers la gauche, au-dessus des voies hautes. Un clapet unidirectionnel, contrôlé par la vitesse de la bille, empêche la bille de retomber dans le couloir.

### 7.3 Physique

- Boucle fixe : quatre sous-pas de 1/240 s par image, avec accumulateur et un maximum de cinq sous-pas pour ne pas spirale après un onglet en arrière-plan.
- `positionIterations = 12`, `velocityIterations = 10`, `constraintIterations = 4`.
- Gravité calibrée pour qu'une bille tombe de 700 px en environ 1,3 s, sensation proche du jeu actuel.
- Vitesse limitée à 19 px par sous-pas, soit 4 560 px/s. Avec des murs de 10 px et une bille de 23 px, la traversée devient impossible aux vitesses de jeu.
- Bille : restitution 0,30, `frictionAir` 0,0012, densité 0,0022.
- Flippers : corps positionné le long de l'angle de repos, contrainte avec `pointA` à la base du flipper et `pointB` au pivot. La rotation se fait autour du pivot, pas du centre. La vitesse angulaire est pilotée vers l'angle cible avec amortissement, puis bornée.
- Les collisions des flippers sont dans un groupe négatif commun pour qu'ils ne se heurtent pas entre eux.
- Le rendu des flippers, des slingshots et des cibles utilise les sommets réels des corps Matter.js. Le rendu des rails utilise la même liste de segments que la physique. Aucun élément visuel ne peut donc diverger de sa collision.

### 7.4 Recherche de bille

Chaque bille suit un temps d'immobilité. Une bille est considérée immobile quand son déplacement reste inférieur à 3 px sur une fenêtre de 2 s, hors couloir du plongeur et hors flipper maintenu. Après 8 s d'immobilité, le jeu applique une impulsion aléatoire douce et affiche « RECHERCHE DE BILLE ». Si la bille est encore immobile après 16 s, elle est retirée et replacée au centre haut du plateau. Le test de pluie vérifie que le filet ne se déclenche pas sur une bille qui circule. Un test dédié force une bille immobile pour vérifier les deux paliers.

### 7.5 Tilt

- Secousse à gauche : X. Secousse à droite : C. Secousse vers le haut : V.
- Sur mobile, deux boutons « SECOUER GAUCHE » et « SECOUER DROITE » dans une seconde ligne de la barre tactile.
- Chaque secousse applique une impulsion à toutes les billes, secoue le cabinet et ajoute 1,0 au compteur de tilt.
- Le compteur redescend de 0,35 par seconde. Une secousse est ignorée pendant 300 ms.
- À 3,0, avertissement sonore et message « ATTENTION TILT ». À 4,0, tilt : les flippers se désactivent, la bille est perdue après 1,2 s, le message « TILT » s'affiche. Le compteur repart à zéro à la bille suivante.
- Le pendule affiche trois crans d'avertissement, puis l'état TILT. Trois secousses rapides donnent le dernier avertissement, la quatrième déclenche le tilt.
- Le tilt ne remet pas le score à zéro. Il coûte la bille en cours.

### 7.6 Règles et score

Les règles existantes sont conservées à l'identique. Un bumper vaut 500 points hors multiboule et 1 850 points pendant le multiboule, puis le facteur 1,85 s'applique. La voie vaut 950, la cible 780, l'orbite 1 280, le slingshot 160, la banque de cibles complète 5 200, les trois voies 7 400, et le multiplicateur monte jusqu'à 6. Vingt-deux coups de bumper déclenchent le multiboule de 22 s à trois billes. Une bille perdue fait descendre le multiplicateur de 1. Le tilt ne change pas ces valeurs et le barème reste celui du record existant `pin87_hs`.

### 7.7 Rendu

- Fond étoilé discret, rails néon continus, labels lisibles : ORBITE, VOIES, CIBLES, TILT.
- Les guides sont dessinés comme une polyligne lumineuse épaisse, sans barre oblique qui traverse un slingshot.
- Les slingshots sont des triangles pleins avec un liseré, pas des trapèzes barrés.
- Les cibles tombantes s'abaissent visuellement quand elles sont touchées, en plus de désactiver leur collision.
- Les flippers sont des capsules effilées, dessinées depuis leurs sommets, avec un cabochon de pivot à la base.
- Le tilt est représenté par un pendule à trois crans dans le panneau de droite, avec un état « PRÊT », « ATTENTION » ou « TILT ».
- Le pied de page affiche « TILT ACTIF » et non plus « TILT DÉSACTIVÉ ».

### 7.8 Commandes et interface

| Action | Clavier | Tactile |
|---|---|---|
| Flipper gauche | Flèche gauche, A, Z, Q | Bouton GAUCHE |
| Flipper droit | Flèche droite, D | Bouton DROITE |
| Plongeur | Espace ou flèche bas | Bouton LANCER |
| Secousse gauche | X | SECOUER GAUCHE |
| Secousse droite | C | SECOUER DROITE |
| Secousse haute | V | non exposée, le tilt mobile se joue à gauche et à droite |
| Nouvelle partie | N | Bouton Rejouer |

Le panneau de gauche conserve le score, le record, les billes, le multiplicateur et le compteur de jackpot. Le panneau de droite conserve l'état des voies et des bumpers, et ajoute le pendule de tilt. Le guide du plateau et les astuces sont mis à jour : le tilt n'est plus décrit comme désactivé, et la ligne « Tilt désactivé » disparaît.

### 7.9 Accessibilité

- Le canvas reçoit un `aria-label` qui décrit le plateau et renvoie aux boutons.
- Le bandeau DMD devient une zone `role="status"` avec `aria-live="polite"` pour annoncer les événements importants : bille perdue, multiboule, tilt, partie terminée.
- Les nouveaux boutons portent un texte explicite, jamais une flèche seule.
- Les commandes gardent un focus visible.
- `check-a11y` inclut Stardust avec l'action de démarrage `COMMENCER`.

### 7.10 API de debug

Une API de test est exposée uniquement avec `?debug=1` :

- `window.__stardust.getState()` : score, billes restantes, billes en jeu, compteur de tilt, tilt actif, positions et vitesses des billes, angles des flippers.
- `spawnBall(x, y)`, `step(ms)`, `setFlipper('left' | 'right', bool)`, `nudge('left' | 'right' | 'up')`, `freezeBall(index, bool)`, `reset()`.
- `freezeBall` sert uniquement au test de recherche de bille : il immobilise une bille sans changer sa position.
- Avec `&manual=1`, la boucle de physique automatique est arrêtée et seul `step(ms)` avance le monde. Le rendu continue de dessiner.

Sans ces paramètres, l'API n'est pas exposée et le jeu se comporte normalement.

## 8. Vérification

### 8.1 Nouveau garde-fou `deploy/check-flipper.mjs`

Dans un vrai Chrome, avec `?debug=1&manual=1` :

1. **Pluie de 200 billes.** 200 lancers depuis des positions aléatoires du haut du plateau, une bille à la fois. Chaque bille dispose d'une fenêtre de 20 s simulées. Le test échoue si une bille reste immobile plus de 2 s, moins de 3 px de déplacement, ou si elle n'a pas drainé au bout de 20 s en étant immobile. Une bille qui circule encore à 20 s est comptée en avertissement, pas en échec : le but est de détecter les poches, pas d'interdire un long rallye. Le rapport donne les positions des échecs et la durée totale.
2. **Recherche de bille.** Une bille est immobilisée avec `freezeBall`, le monde avance de 8 s : une impulsion et le message RECHERCHE DE BILLE apparaissent. La bille est immobilisée de nouveau, le monde avance jusqu'à 16 s : la bille est retirée et replacée au centre haut. Le test vérifie aussi qu'une bille qui circule ne déclenche pas la recherche.
3. **Pivot des flippers.** Le point de pivot reste fixe à 1 px près pendant une rotation complète, et la pointe parcourt au moins 95 px.
4. **Frappe de bille.** Une bille posée sur chaque flipper est propulsée vers le haut et vers le centre avec une vitesse minimale mesurable, sans traverser le flipper.
5. **Lancement.** Un lancement à puissance moyenne atteint les voies hautes, un lancement faible sort du couloir, et aucune bille ne retombe dans le couloir.
6. **Tilt.** Trois secousses donnent un avertissement, la quatrième déclenche le tilt, les flippers se désactivent et la bille est perdue. La bille suivante remet le compteur à zéro.
7. **Mobile.** En 390 x 844, les boutons de flipper, de lancement et de secousse sont visibles et actionnables, sans débordement horizontal.
8. **Erreurs.** Zéro erreur console, zéro exception, zéro réponse 404, zéro requête externe.

### 8.2 Garde-fous existants

- `check-game-interactions` : le bloc Stardust vérifie le lancement, la perte et la relance, et s'appuie sur l'API de debug pour la frappe de flipper et le tilt.
- `check-smoke-all` : la page reste dans les 78 pages, avec le bouton `COMMENCER` détecté.
- `check-a11y` : ajout de Stardust, vérification des noms accessibles.
- `check-lighthouse` : ajout d'une cible `stardust-flipper`, budgets performance 0,90, accessibilité 0,95, bonnes pratiques 0,95, SEO 0,95, CLS 0,05.
- `check-assets`, `check-counts`, `check-docs`, `check-sources` : aucun changement de compte, la fiche et la capture sont mises à jour.
- `check-prod` : les 78 pages restent à 200, sans erreur.

### 8.3 Vérification manuelle

Une partie de trois billes, une prise de bille sur chaque flipper, un passage par l'orbite gauche et droite, une banque de cibles complète, un multiboule, un tilt volontaire et une relance. La partie ne prouve pas l'absence de défaut, elle confirme la sensation.

Cette partie se joue sur la version locale, avant tout déploiement. Le build est servi sur un port local, Geoffroy joue et valide la sensation. Le déploiement en production n'a lieu qu'après cet accord. C'est une recommandation de l'assistant, pas une contrainte du jeu : si Geoffroy préfère jouer directement en ligne, le déploiement peut précéder la partie.

## 9. Déploiement et documentation

- Version 1.1.0 dans `package.json`, entrée dans `changelog.md`.
- Build `npm run build`, copie de `dist/` vers `games.hylst.fr/stardust-flipper/`.
- Nouvelle capture `docs/screenshots/stardust-flipper.png` en 1600 x 1000, vignette `assets/img/thumbs/stardust-flipper.webp` en 800 x 500, image Open Graph `stardust-flipper/og-image.png` en 1200 x 630. Aucun modèle source n'existe dans les dépôts : la carte Open Graph est recomposée avec Pillow, les polices locales et la même identité que la carte actuelle, puis soumise à validation visuelle.
- Fiche `docs/jeux/stardust-flipper.md` mise à jour : tilt actif, nouveaux inlanes et outlanes, recherche de bille.
- Badge `Nouveau` de la carte Stardust daté du 2026-11-29 dans `deploy/check-assets.mjs`.
- `deploy/README.md`, `continue.md` et `changelog.md` du dépôt games mis à jour.
- `docs/sources.md` : commit source de la 1.1.0.
- Push du dépôt games, déploiement par webhook, puis exécution des garde-fous en production.

## 10. Risques et limites

- Le couple contrainte et vitesse angulaire de Matter.js peut vibrer. Si le réglage ne tient pas, le repli est un flipper cinématique : position et angle imposés chaque sous-pas, avec impulsion manuelle sur les billes en contact. Le test de frappe tranche.
- 240 Hz peut coûter cher sur un téléphone ancien. La mesure Lighthouse et le test mobile décident. Le repli est 180 Hz avec la même géométrie.
- Le test de pluie ne prouve pas le plaisir de jeu. Une partie manuelle reste nécessaire.
- Les coordonnées sont un point de départ. Le builder les ajuste avec le test, pas à l'œil.

## 11. Décisions laissées au builder

- Nombre exact de segments de l'arche, style des rails et détails graphiques.
- Réglage fin de la gravité, des vitesses de lancement et des impulsions de tilt.
- Structure interne du fichier `App.tsx`, extraction éventuelle de modules, sans changer le build en un fichier.
- Choix des sons et de leur mixage.
- Ajustements de coordonnées de plus ou moins 10 px, tant que le test de pluie et les tests de flipper restent verts.

## 12. Critères d'acceptation

- 200 billes lâchées, aucune ne reste coincée au sens du test, moins de 3 px de déplacement sur 2 s.
- La recherche de bille secoue une bille immobile à 8 s et la remplace à 16 s.
- Le pivot des flippers reste fixe à 1 px près et la pointe parcourt au moins 95 px.
- Un lancement à puissance moyenne atteint les voies hautes, un lancement faible sort du couloir.
- Le tilt se déclenche après trois avertissements et coûte la bille.
- Zéro erreur console, zéro requête externe.
- Les budgets Lighthouse sont tenus.
- Tous les garde-fous games sont verts.
- La page reste à sa place dans les 78 cartes, 77 jeux et 79 URL.
