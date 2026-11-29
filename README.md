# Flipper Stardust '87

**Flipper rétro en canvas, trois billes, tilt et jackpot multiboule.**

Flipper Stardust '87 est un flipper widebody inspiré de la fin des années 80. Le plateau a été redessiné avec de vrais inlanes et outlanes, des slingshots séparés et une arche continue. La physique est simulée avec Matter.js, le rendu est en Canvas 2D et les commandes fonctionnent au clavier, à la souris ou au doigt. Le score et le record sont conservés dans le navigateur.

Joue ici : [games.hylst.fr/stardust-flipper/](https://games.hylst.fr/stardust-flipper/)

![Flipper Stardust '87](public/og-image.png)

## Contrôles

| Action | Clavier | Tactile |
|---|---|---|
| Flipper gauche | Flèche gauche, A, Z ou Q | Bouton FLIPPER GAUCHE |
| Flipper droit | Flèche droite ou D | Bouton FLIPPER DROIT |
| Plongeur | Maintenir Espace ou Flèche bas | Bouton TIREZ / LANCEZ |
| Secousse gauche | X | Bouton SECOUER GAUCHE |
| Secousse droite | C | Bouton SECOUER DROITE |
| Secousse haute | V | non exposée sur mobile |
| Nouvelle partie | N | Bouton Rejouer |

## Fonctionnalités

- Trois billes, jackpot multiboule et multiplicateur jusqu'à 6x.
- Écran de fin avec bouton Rejouer : le score courant repart à zéro, le record est conservé.
- Bumpers, voies de passage, cibles tombantes, slingshots, orbites et inlanes.
- Tilt actif : trois secousses donnent un avertissement, la quatrième coûte la bille.
- Recherche de bille : une bille immobile est secouée à 8 s et replacée à 16 s.
- Physique Matter.js à 240 Hz en quatre sous-pas, rendu à 60 images par seconde.
- Secousse du cabinet et effets sonores synthétisés.
- Record local conservé sous la clé `pin87_hs`.
- Interface responsive, commandes tactiles et clavier, mouvement réduit respecté.

## Technique

- React 19, TypeScript, Vite 7 et Tailwind CSS 4.
- Matter.js pour la physique, Canvas 2D pour le rendu.
- Polices Fragment Mono, Space Grotesk et Syne auto-hébergées dans `public/fonts/`.
- Build en un seul fichier `index.html`.
- Aucune requête réseau pendant la partie, aucun compte, aucun cookie.

```bash
npm ci
npm run build
```

Le build sort dans `dist/` et se sert sous `/stardust-flipper/`.

## Structure

```
src/table.ts     géométrie unique du plateau
src/physics.ts   corps Matter.js, flippers et contraintes
src/rules.ts     tilt, score et immobilité
src/render.ts    rendu Canvas 2D
src/usePinball.ts boucle de jeu, API de debug et état React
src/App.tsx      interface et commandes
src/index.css    styles et polices
public/fonts/    polices woff2 et feuille fonts.css
```

## Données locales

Le record est enregistré dans `localStorage` sous la clé `pin87_hs`. Aucune donnée nominative n'est collectée.

## Licence

AGPL-3.0-or-later. Voir `LICENSE`.

Jeu créé par Geoffroy Streit (Hylst) avec l'aide d'une IA.
