# Journal des modifications

## 1.2.0 - 2026-11-29

- Mode plein ecran : bouton dans l'en-tete, touche F, Echap ou bouton Quitter pour revenir ; la partie continue derriere.
- En immersion, le plateau, le bandeau DMD et le pied du flipper occupent la hauteur disponible (796 x 1280 en 2560 x 1440), sans tableaux lateraux.
- Mise en page responsive : conteneur limite a 1560 px, plateau jusqu'a 760 px selon la hauteur, colonnes a 290 px ; les rails decoratifs disparaissent sur mobile.
- Le bandeau, le plateau et le pied partagent la meme largeur ; le bouton Quitter est loge dans le bandeau pour ne rien recouvrir.
- Le bouton Quitter mesure 44 px de cote en immersion, y compris sur mobile ou seul le symbole reste visible.
- Le focus entre dans le plateau a l'ouverture du plein ecran et revient au bouton Plein ecran a la sortie, sauf en fin de partie.
- En 641 a 1279 px de large, l'immersion ne reserve plus 18rem de hauteur : en 1024 x 768 le plateau passe de 298 x 480 a 378 x 608.

## 1.1.0 - 2026-11-29

- Plateau redessiné : arche continue, orbites gauche et droite, trois voies hautes, trois bumpers, banque de cibles, inlanes et outlanes, slingshots séparés. Aucun creux plus étroit qu'une bille.
- Flippers de 100 px utiles, pivot à une extrémité et contrainte Matter.js corrigée. Le drain central mesure 36 px.
- Tilt actif : X à gauche, C à droite, V en haut. Avertissement à trois secousses, tilt à la quatrième, secousse supprimée avec `prefers-reduced-motion`.
- Recherche de bille : une bille immobile est secouée à 8 s, puis remplacée au centre haut à 16 s.
- Physique en quatre sous-pas à 240 Hz, vitesse bornée à 19 px par sous-pas dans le plateau et 24 px dans le couloir du plongeur.
- API de test `?debug=1&manual=1` et garde-fou `deploy/check-flipper.mjs` : 200 billes, pivot, frappe, lancement, tilt, multiboule, mouvement réduit et mobile.
- Chargement des polices optimisé : préchargement et feuille de style intégrée. Lighthouse performance 0,90, accessibilité 0,95, bonnes pratiques 1,00, SEO 1,00, CLS 0,001.
- Vérification : 18 tests Vitest, 10 contrôles navigateur, 200 billes sans bille coincée.

## 1.0.4 - 2026-11-27

- Interface : le pied de page affiche « TILT DÉSACTIVÉ » au lieu de « TILT 0/3 », qui suggérait une mécanique absente. L'aide ne promet plus de petits coups secs.
- Relance : `startGame` retire les billes restantes et remet à zéro multiplicateur, multiboule, compteurs de bumpers, voies, secousse et flash. La touche N appelle la même fonction que le bouton Rejouer.
- Vérification : touche N et bouton Rejouer, trois billes, score à zéro, record conservé après rechargement.

## 1.0.3 - 2026-11-26

- Fin de partie : le bouton « Rejouer » relance une partie. Le garde-fou sur `started` bloquait la relance ; le score courant repart à zéro et le record est conservé.
- Vérification : trois billes lancées puis perdues, écran de fin, relance et score à zéro.
- Image Open Graph, capture de documentation et vignette rafraîchies.

## 1.0.2 - 2026-11-26

- Rampe de lancement dégagée : le mur droit `railRight` et l'orbite droite empiétaient sur le tube du plongeur. La bille montait puis retombait sans sortir.
- Point de sortie reculé à (385, 110) pour éviter la courbe supérieure droite.
- Relance : `launchPlunger` retrouve une bille restée dans la rampe même si la référence a été perdue ; les boutons souris, tactile et clavier rappellent le lancement sans condition.
- Textes : « 60 HZ • PHYSIQUE MATTER.JS » et « FLIPPERS PHYSIQUES ».

## 1.0.1 - 2026-11-26

- Record initial remis à zéro : plus de faux score de 125 400 points avant la première partie. Un enregistrement existant est conservé.
- Remplacement des tirets cadratins visibles dans les contrôles, les astuces et la signature par des deux-points ou des virgules.

## 1.0.0 - 2026-11-26

- Import de la variante `retro-pinball-machine-development (1).zip`.
- Base Vite passée à `/stardust-flipper/`.
- Polices Fragment Mono, Space Grotesk et Syne téléchargées et auto-hébergées.
- Liens Google Fonts retirés de la page.
- Titre publié en français : Flipper Stardust '87.
- Textes visibles traduits : départ, partie terminée, plongeur.
- Licence AGPL-3.0-or-later et README de publication.
