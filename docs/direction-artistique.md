# Direction artistique : dragons et dark fantasy

Demandée par Nayko le 24/12 (« cette nouvelle DA que j'adore ») : tout le jeu doit y être cohérent. À faire après le lien, le défi et le ladder.

## Règles
- Pixel art isométrique, un pixel dessiné = deux pixels à l'écran, contours francs, peu de teintes.
- Régions : Jardins des Ronces Mortes, Ossuaire de Givre, Côte d'Obsidienne. Fonds sombres et désaturés, lumière sur les créatures.
- Lisibilité d'abord : danger rouge-orangé hachuré, vie rose framboise, feu du héros jaune et blanc ne changent pas de sens.
- Une image par chose dessinée exprès. Le passage automatique (`pixelate`) n'est qu'un dépannage.

## État
| Élément | État |
| --- | --- |
| Héros (5 tenues de style), 26 monstres, 6 boss | dessinés |
| Sols des trois régions, rochers, haies, coffres, portail | dessinés |
| Autres décors, énigmes, pièges, clôtures, bêtes, butin | dessinés : `outils/dessins/objets.mjs`, posés par `src/dragon/objets.ts` |
| Bassins et terrain de volley | peints au chargement, point par point : `src/dragon/bassins.ts` |
| Sorts des quatre styles, tirs, signaux de danger, statuts | dessinés (`src/dragon/sorts.ts`, `images/sorts.png`, planche refaite par `outils/dessins/sorts.mjs`) |
| PNJ, visiteurs, animaux, village-refuge, portraits | dessinés (`src/dragon/village.ts`, `images/village.png`, `images/visages.png`, planche refaite par `outils/dessins/village.mjs`) |
| Montures, et le héros en selle | dessinés (`src/dragon/heros.ts`, `images/montures.png`, refait par `outils/dessins/heros.mjs`) |
| Armes en main et 24 cosmétiques | dessinés (`images/heros.png` et `images/armes.png`, même outil : corps et armes séparés, mêmes gestes) |
| Objets, butin, gemmes, icônes de compétences et de statistiques | dessinés (`images/icones.png`, refait par `outils/dessins/icones.mjs`) |
| Barres, cercles de vie et de mana, menus, inventaire, arbre, carte, établi | dessinés (`src/dragon/interface`, refait par `outils/dessins/interface.mjs`) |
| Écran titre, enseigne, récits illustrés | dessinés (`images/tableaux.png` et `interface/enseigne.png`, refaits par `outils/dessins/tableaux.mjs` ; paysages peints par `src/dragon/paysage.ts`) |
| Ciels et météo en jeu | dessinés par paliers francs, sans fondu : `outils/dessins/objets.mjs` |

## Jalons (retour de Nayko entre chaque)
1. Sorts, tirs et signaux des quatre styles
2. PNJ, portraits, village-refuge
3. Interface, icônes, objets
4. Écran titre et récits illustrés
5. Armes, cosmétiques, montures
6. Derniers décors, énigmes, ciels, puis revue complète de chaque écran
