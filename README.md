# Unskilled

Hack & slash isométrique en solo : un aventurier sans pouvoir qui apprend quatre styles de combat en battant les boss, trois régions (le Potager Détraqué, les Neiges Éternuelles et la Plage Caniculaire),
six boss, un village-refuge avec ses quêtes, un établi, des uniques et des panoplies.

## Jouer sans rien installer
Ouvrir `jouer/unskilled.html` dans un navigateur récent.
La partie est sauvegardée dans le navigateur. Le menu permet de l'exporter dans un fichier.

## Développer
    npm install
    npm run dev      # serveur local
    npm test         # tests Vitest
    npm run build    # vérification des types + fichier unique dans dist/

## Organisation
- `src/core`  : simulation (aucun import Phaser), testée
- `src/data`  : contenu JSON validé par Zod, avec la règle d'équité des dégâts
- `src/game`  : affichage Phaser 4, entrées, visuels dessinés par code
- `src/audio`, `src/ui`, `src/debug`, `src/i18n`

Les décisions prises et les réglages validés sont dans `CLAUDE.md`, la vision du jeu dans `docs/cahier-des-charges.md`.
