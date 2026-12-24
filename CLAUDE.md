# Unskilled

Hack & slash isométrique en TypeScript strict, Phaser 4, Vite. Solo. Un classement en ligne est prévu (Nayko, 24/12) : le jeu doit rester jouable sans lui.
Répondre en français. L'utilisateur est un habitué des ARPG et teste sous Windows.

Cahier des charges complet : @docs/cahier-des-charges.md
(Phaser 3 y est remplacé par Phaser 4, validé le 22/12/2026.)

## Décisions validées
- Combat méthodique type PoE 2 : 5 à 12 ennemis engagés. 150 ennemis / 300 projectiles = test de charge.
- Roulade : 0,45 s, invulnérable 0,25 s, recharge 0,8 s, annule toute animation.
- Coup > 15 % de la vie max : annoncé au moins 0,6 s. Coup non annoncé : 8 % au plus (vérifié au chargement).
- Danger = rouge-orangé + hachures. Vie en rose framboise, feu du héros en jaune et blanc.
- Fioles rechargées en tuant, et à chaque rupture ou changement de phase de boss.
- 4 panoplies (une par saison, 4 pièces, bonus à 2 et à 4 ; celui à 4 change une règle).
- Touches liées à la position physique (KeyboardEvent.code). Clavier-souris seul.
- Livraison : code source + un fichier HTML unique.

## Méthode (obligatoire)
Avancer par jalons et attendre le retour de l'utilisateur entre deux. À chaque jalon : le jeu se lance
sans erreur, les tests passent, dire comment tester, ce qui marche et ce qui manque.
Ne rien annoncer comme terminé sans l'avoir vérifié.

## Jalons
1. Combat de base (validé le 22/12)
2. Briselame complet, 5 monstres, butin de base, une zone (validé le 22/12, impact et uniques compris)
3. Un boss, gemmes de soutien, arbre passif, sauvegarde : 30 minutes de jeu (boss validé le 22/12, « bien dosé »)
4. Briselame approfondi (validé le 22/12 : panneaux clairs, les deux spécialisations plaisent), puis Tisse-Vent (difficulté validée le 22/12),
   puis Tisse-Vent approfondie (impact des tirs et spécialisations validés le 22/12),
   puis artisanat (établi « clair », matériaux « bien dosés », validé le 22/12),
   puis Encrière (difficulté validée le 22/12), puis Encrière approfondie (combos et spécialisations validés le 22/12),
   puis froid, foudre et poison, musique et conseils, puis village-refuge, choix de l'utilisateur (retour de jeu attendu). Ensuite actes 2 à 4
5. Fin de jeu, équilibrage, finitions

## Commandes
`npm install`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`

## Règles d'architecture
- `src/core` ne doit importer ni Phaser ni le DOM. Pas fixe de 60 Hz, hasard via `Rng` uniquement.
- Contenu dans `src/data/*.json`, validé par les schémas Zod de `schemas.ts`.
- Textes dans `src/i18n/fr.json`. Visuels dessinés dans `src/game/textures.ts`, remplaçables par des sprites.

## État au 22/12/2026
Une boucle : trois zones, un boss, puis on recommence plus haut (`stageAt` dans `core/zone.ts`).
- Deuxième région, « Les Neiges Éternuelles » (`neiges`), à partir du niveau 7. Le trajet (région et boss par tranche de trois niveaux) est dans `route.json`,
  lu par `stretchAt` : `start` une fois, puis `loop` sans fin. Pour ajouter une région : une entrée dans `zones.json`, `route.json`, `T.regions`, `music.json`
  (thème du même nom) et ses décors. Monstres : boule (essaim), pingouin (charge), renard (trois tirs, `count`/`spread`), marmotte (`lob`, tir en cloche),
  bonhomme (`splits` : se défait en deux boules), thermos (soin). Dessins dans `game/snow-art.ts`. Neige bleutée exprès : les effets blancs et jaunes s'y voient.
  Verglas (`zone.ice`, `SLIDE` dans `world.ts`) : +18 % de vitesse, 0,24 s pour changer de direction ; roulade et ennemis non concernés.
  Atchoum : `sneeze` souffle toute la salle sauf derrière un rocher (`sheltered`, même calcul que le dessin `gust`), puis reste étourdi. Mesuré sur trois parties
  par héros simulées, 35 % des annonces ignorées : zones de 70 à 103 s et yéti en 25 à 70 s aux niveaux 7 à 9, aucune mort.
- Troisième région, « Plage Caniculaire » (`plage`), niveaux 13 à 15 puis dans la boucle. Soleil (`core/summer.ts`, réglages `sun` de `zones.json`) : `hero.heat` monte en 24 s,
  retombe à l'ombre (`zone.shade`, parasols) ou dans une flaque de cornet fondu (`w.slush`) ; pleine, elle ronge 2 % de vie par seconde, jamais sous 35 %. Se rafraîchir après une suée : +20 % de dégâts 8 s.
  Monstres : premier invocateur (`chateau`, attaque `summon`, crabes `mother` sans butin ni expérience ni quête), `bursts` (la bouée éclate, annoncé), `melts` (le cornet fond). Dessins dans `game/beach-art.ts`, décor par région dans `LOOKS`.
  Bernard : `shell` par phase (le dos encaisse 50 puis 60 %, `shielded`, direction `b.face`), `ricochet` (roule et rebondit sur un trajet tracé, un rocher le renverse), `blaze` (canicule : tout brûle sauf l'ombre,
  puis le parasol qui a servi se replante ailleurs, `replant`). Trophée : Cœur de l'Été (`sunray`, un rayon toutes les 4 s, et plus de chaleur).
  Mesuré au niveau 13 à 15, 35 % des annonces ignorées : zones de 80 à 114 s, Bernard de 26 à 103 s, aucune mort ; environ deux rafraîchissements par zone, un coup de chaud toutes les deux zones.
  Événements propres (`core/shore.ts`, réglages `summer` d'`events.json`) : chariot de glaces à escorter (avance si le héros est près et qu'aucun monstre ne le lèche ; sa glace fond, sauf sous un parasol ; un objet de moins par boule fondue), beach-volley contre une otarie (se placer sur la marque, frapper dans la dernière demi-seconde, smash dans les 0,2 s ; `world.match`), détecteur de trésors (trois cachettes, signal selon le chemin à parcourir, piles en pause pendant un combat). Sans la place d'un terrain ou de trois cachettes, le chariot vient à la place.
  Butin de la Plage (`core/holiday.ts` pour les règles et réglages `TRIP`, état dans `world.trip`, dessins dans `game/holiday-view.ts`) : Bob Parasol (`brolly`, ombre au bout d'une roulade,
  compte dans `shaded`, donc aussi contre la canicule de Bernard), Tongs Claquantes (`clap`, chargées par la marche), Bague à Ballon (`beachBall`), Espadon (`dashGeyser`), Arc-en-Palmier (`palm` :
  `Projectile.skips`, une flèche perdue ricoche une fois), Poulpe en Peluche (`octopus`, jets d'encre quand un Gribouillis disparaît). Panoplie « Les Grandes Vacances » (`tide`) : la troisième
  compétence hors attaque de base lève une marée, qui pousse à l'aller et ramène au retour. Seuls les coups de compétence déclenchent ces pouvoirs, jamais leurs propres effets : pas de réaction en chaîne.
  Pas encore de villageois propre à la Plage. Reste l'automne pour une quatrième région.
- Butin des Neiges : `from` (région) et `boss` (trophée) dans `uniques.json` et `sets.json`. Tirage dans `Character.createItem` : la moitié des uniques et panoplies trouvés
  dans la région en viennent, son boss en donne toujours, son trophée d'abord ; jamais ailleurs ni chez le marchand. Réglages `SNEEZE` et `SNOW` dans `world.ts`.
  Mesuré au niveau 13 (six zones et six boss par héros simulées) : Le Gros Rhume se place entre L'Éclosion et Le Plein Soleil ; le Cœur de l'Hiver raccourcit les zones
  de 11 à 28 % et ne change rien aux boss ; la Pelle à Neige, zones de 10 %. Le gel causé par une avalanche n'en appelle pas d'autre (en chaîne, il gagnait 20 à 28 %). Uniques des Neiges validés par Nayko (« Oui, ils me plaisent »), panoplie aussi (« Oui, j'adore éternuer »).
- Événements des zones (niveau 2 et plus, jamais chez un boss) : `core/events.ts`, réglages dans `events.json`, textes dans `T.events` et `i18n/events.ts`.
  Un par zone, parfois deux dès le niveau 6. Placés après coup avec leur propre hasard (`placeEvents`) : le reste de la zone ne change pas.
  Autel à pari : `horde`, `duel`, `verre`, `epluchures` ; appui maintenu 0,7 s, salle vidée d'abord, une mort perd le pari. Monstres appelés : meute `WAGERED`, sans butin.
  Meute dorée : `Enemy.golden`, une meute existante, un objet par monstre. Navet cousu d'or (`navet_dor`) : `Enemy.treasure`, fuit 20 s par `map.away`.
  Or = butin, jamais danger. Mesuré avec `playZone(…, wagers = true)` : +5 % d'objets aux niveaux 2 à 5, +20 % aux niveaux 6 à 14, zones 10 à 15 % plus longues.
- Boss : `bosses` de `zones.json` se relaient (`bossAt`), textes par boss dans `T.bosses` (`bossText`), un thème par boss dans `music.json`.
  Rhubarbe charge (niveaux 3, 21, 39…), Taupin creuse (6, 30, 48…), Atchoum éternue (9, 24, 42…), Odile patine (12, 33, 51…), Bernard roule (15, 27, 45…), Maurice siffle (18, 36, 54…). Attaques dans `core/boss.ts` : `burrow` (plongée, motte qui poursuit, sortie
  annoncée ; près d'un rocher il s'y cogne), `rift` (failles arrêtées par les rochers), `shelter` (tout s'effondre sauf un refuge).
  Odile (`odile`, patinoire = `zone.ice` de l'antre) : `skate` trace toute la figure d'avance (un trait sur deux par le héros, un rocher sur le trait = chute, `b.trip`),
  `spin` sème des plumes sur des bras tournants puis donne le tournis, `spotlight` gèle tout sauf un rond de lumière mobile (`Hazard.light`), où elle vient poser sans garde.
  Trophée : Patins d'Odile (`encore`, toutes les `ENCORE` = 6 s, la compétence lancée ne se recharge pas). Mesuré à 8 s : boss 3 à 11 % plus courts, zones inchangées ; à 6 s, pas remesuré.
  Mesuré au niveau 12, 35 % des annonces ignorées, quatre parties par héros : combat de 29 à 85 s, aucune mort.
  Sous terre ou en changement de phase : `untouchable`, à vérifier dans tout nouvel effet qui vise un ennemi.
- Hauts niveaux : `scaling` (`core/zone.ts`) donne vie, force, vitesse et cadence des monstres. Les niveaux 1 à 5 sont validés, ne pas y toucher ;
  au-delà, réglages `heights` de `zones.json` (élites à deux pouvoirs dès 10, un monstre de plus par meute aux niveaux 8, 14 et 20, plus d'uniques).
  Jamais d'annonce raccourcie. Affixes : paliers jusqu'au niveau 21, seuls les trois derniers ouverts se tirent (`OPEN_TIERS`) ; modèles, uniques et
  panoplies grandissent avec leur niveau jusqu'à 30 (`grown`). Les boss résistent à l'encre (`INK.boss`), sinon l'Encrière les abat deux fois trop vite.
  Visé en parties automatiques où 35 % des annonces sont ignorées (`playZone`, `miss`) : zone 70 à 130 s, boss 40 à 120 s jusqu'au niveau 24, puis un mur.
- `core/zone.ts` assemble les salles de `rooms.json` ; `core/map.ts` gère murs, lignes de vue et chemins.
- Quatre classes (`heroes.json`), chacune avec ses 8 compétences, ses 2 spécialisations, son départ dans l'arbre et sa sauvegarde.
  `new Character(DATA, 'tisse_vent')`. Le champ `class` d'une base, d'un unique ou d'une spécialisation la réserve à une classe ;
  objets et gemmes trouvés conviennent toujours à la classe jouée. Le choix se fait sur l'écran de départ ou de pause.
- Tisse-Vent : arc et carquois, moins de vie, plus rapide. Son Élan est la Fureur sous un autre nom (`speakAs` réécrit les textes) :
  il monte en courant (`furyMoving`) et baisse à l'arrêt. Couleur vert d'eau. Compétences de type shot, trap, vault, storm.
  Spécialisations : Courant d'Air (`windrun`, `rollVolley` : ses flèches avancent la roulade suivante) et Braconnière
  (`trapShot` : explosions en chaîne, `trapMark` : un ennemi marqué qui meurt laisse un piège ; réglages `SNARE`).
  Pointer le corps d'un ennemi vise ses pieds (`aimAtBody`), sinon la flèche passe derrière lui.
  Traînées (`TAILS`), flèches plantées et ennemis secoués sont purement visuels, dans `ArenaScene.ts`.
- Encrière (`core/ink.ts`, réglages `INK`) : runes, flaques et créatures d'encre. Une zone qui éclate déclenche celles qu'elle touche ; toute la
  suite partage un objet `Combo`, et chaque réaction frappe 25 % plus fort (quatre fois au plus). Rature raye, Grand Paraphe déclenche tout.
  Un trait pointillé relie les zones qui s'enchaîneront (`renderLinks`). Un Trait de Plume renforcé par une flaque : `charged`.
  Son Encre est la Fureur sous un autre nom : elle vient des coups et des combos, et baisse lentement. Bleu nuit bordé de lilas.
  Impact des combos : recul et arrêt sur image croissants (`INK.weight`), geysers, ondes et ennemis soulevés (visuels, `ArenaScene.ts`),
  total des dégâts en fin de combo à partir de 3 réactions.
  Le Siphon ramasse runes et flaques et les fait éclater en se refermant. Rature sur un Gribouillis le rend géant (`INK.giant`).
  Spécialisations : Calligraphe (`runeTrail`, `chainFinish`, réactions à +35 % : `INK.bold`) et Ménagerie (`inkPack`, `inkBurst`).
  Les créatures ne prennent pas de coups et n'attirent pas les ennemis. Les flaques sont dessinées sous les annonces de danger.
- Éléments (`core/elements.ts`, réglages `AILMENT` pour les ennemis, `AFFLICTION` pour le héros) : une part de chaque coup s'ajoute en froid,
  foudre ou poison (statistiques `cold`, `lightning`, `poison`, gemmes Givre, Orage, Venin), sans tenir compte de l'armure.
  Froid : ralentit, gèle, un coup lourd brise la glace (+80 %, éclats sur les voisins, `shatter`) ; une élite ou un boss ne gèle pas, sa jauge de rupture monte. Il ne raccourcit
  ni n'allonge jamais une annonce de danger. Foudre : dégâts reçus augmentés, un coup sur trois, ou la mort de l'ennemi, le foudroie avec
  trois voisins, qui chancellent sans jamais perdre une attaque annoncée (`discharge`).
  Poison : 1,8 fois sa part, en 4 s, cumulable, peut achever (`world.harm`).
  Sur le héros : froid = ralenti, foudre = coup suivant plus fort, poison = perte de vie qui ne tue pas et qu'une fiole de vie soigne.
  Quatre résistances ; `allResist` est réparti entre elles par `computeStats`. Le héros n'a pas de feu : il reste aux ennemis.
  Dès la zone 2 (`level` des meutes et des modificateurs) : congère, pissenlit, vesse, élites givrante, orageuse et toxique (`act`, voir `core/champions.ts`).
  Le danger reste orangé et hachuré : l'élément n'est qu'un signe au centre.
- Musique (`audio/music.ts`, partitions dans `data/music.json`, lues par `core/score.ts`) : jouée par synthèse, sans fichier. L'exploration et le
  combat partagent le morceau `potager` (le combat ajoute batterie, basse et accords), le boss a `rhubarbe`, plus vif en dernière phase, le refuge a `refuge`.
  `core/mood.ts` choisit l'ambiance. Un test refuse une mesure incomplète ou une note tenue étrangère à son accord. Étouffée dans les menus.
- Conseils (`core/tutorial.ts`, textes `tutorial` de `fr.json`) : dits par Tremblin, le cartographe. Ils n'arrêtent jamais le jeu, attendent leur
  moment, les urgents (`urgent`) passent devant. Vus une fois pour toutes les parties, sauf celui de la classe. À passer ou à revoir dans le menu.
  Le carnet (`ui/book.ts`, textes `tutorial.book`) reprend toutes les règles : le tenir à jour quand une règle change.
- Refuge (`core/village.ts`, réglages et plan dans `village.json`, panneau `ui/village.ts`, dessins `game/village-art.ts`) : une zone sans combat
  (`world.peaceful`), entre deux étapes, atteinte depuis l'écran de fin, de mort ou de pause (une zone quittée est à refaire). Trois maisons à trois
  niveaux, payées en matériaux. Forge de Bourrasse : objets à vendre, renouvelés à chaque nouvelle meilleure étape (`restock`). Jardin de Distrel :
  breuvages et fioles plus grandes (`character.flaskMax`). Tour de Tremblin : coffres et sortie sur la carte, retour à une étape déjà atteinte,
  route risquée (`zone.risk` : élites à deux modificateurs, plus de butin, jamais pour un boss). Breuvages et risque valent une sortie (`endTrip`).
  L'état est dans `character.village`, donc par classe et dans la sauvegarde. `scene.stage` y est la prochaine étape, pas celle en cours.
- Sensations de combat (`ArenaScene.ts`, purement visuel) : arrêt sur image à chaque coup (`freeze`, coups légers espacés par `rest`), croissant de lame
  (`drawSlash`), corps tranché en deux par la Briselame (`half`), posture du héros (`strikePose`), corps touché qui s'écrase et
  bascule (`jolt`), trace de lame (`cut`), mort avec gerbe et trace de couleur (`fell`), court ralenti sur élite, rupture, boss et gros coup reçu (`slowDown`).
  Curseur « Secousses » du menu pause : à 0, ni secousse, ni voile, ni ralenti. Sons (`sfx.ts`) : hauteur variée (`VARIED`), côté de l'écran (`pan`),
  bruit par monstre (`crushed`), sortie arrondie contre la saturation.
- Vie du refuge (`core/life.ts`) : villageois et animaux se promènent, se parlent (`village.chats`, quatre répliques), s'arrêtent près du héros,
  sursautent à ses roulades. Trois villageois au départ, un de plus par niveau de maison ;
  Basile (luth), deux enfants (jeu du chat), le chien Patate et des moineaux sont toujours là. Chacun a ses occupations (`HABITS`, `Act`, outil `TOOLS`)
  et salue à l'arrivée. Événements toutes les 12 à 20 s (`start`) : ronde, soupe, étoiles la nuit, navet voleur à attraper une fois par visite. Outils, lanternes et heure du jour (une par passage,
  `visits`) dans `ArenaScene.ts`. Répliques selon la dernière sortie (`news`) et la classe. Tout accord au masculin ou au féminin du joueur est évité.
- Quêtes (`core/quests.ts`, `quests.json`, `ui/folk.ts`) : trois par villageois, dans l'ordre, puis un service par étape gagnée ; trois à la fois au
  plus. Buts : kill, elite, boss, chest, clean (étape sans tomber), find (objet caché par `hide`, point blanc sur la carte). Le dernier cadeau est
  un petit bonus durable (`gifts`), d'autres ajoutent un animal ou un décor (`adds`, posé par `furnish`). Rien ne compte à l'arène.
- Visiteurs (`quests.json`, `visitors` : villageois et sa région) : Joséphine arrive dès que la meilleure étape atteint les Neiges (`opens`), sans compter dans les maisons.
- Événements des Neiges (`core/winter.ts`, `events.json` : `regions.neiges` pour le tirage, `winter` pour les réglages) : le Potager garde les siens, au même tirage qu'avant.
  - Boule géante : un coup l'envoie à l'opposé du héros ; elle grossit, écrase (90 à 180) et s'ouvre au 3e choc franc. Un objet de plus par deux monstres vaincus, 3 au plus.
  - Feu de camp : 30 s à tenir. Il s'éteint en 12 s sans victoire, un monstre vaincu rend 9 %. Dehors, le blizzard ralentit ; dedans, 1,5 % de vie par seconde.
  - Course : pingouin à 1,13 fois le pas du héros, il faut donc rouler. Un coup le fait tournoyer 0,9 s, puis il se méfie 4 s. Trois essais, gemme sûre au premier.
  - `Stand` (dans `events.ts`) : tout ce qui s'accepte d'un appui maintenu (autel, feu, course).
  - Joueurs automatiques, niveau 8 : feu toujours tenu (18 zones), course gagnée au 1er essai 11 fois sur 18, au plus tard au 3e. Le bot de mêlée ne quitte jamais le cercle.
  Elle attend près de l'entrée tant qu'on ne lui a rien promis, puis vit à son campement (`I` sur le plan, `village.camps.neiges`). Cinq quêtes au lieu de trois. `region` sur une quête :
  objets cachés seulement là-bas, et services de la même région. Un but `boss` peut nommer son boss (`what`). Glaçon le pingouin se caresse. Événement `neige` : bataille de boules.
- Réglages communs (`game/settings.ts`, clé `unskilled.reglages`) : volumes de la musique et des effets, conseils vus.
- Un comportement de compétence par `kind` (combo, strike, dash, spin, wave, shout, leap, shot, trap, vault, storm, rune, summon, blot), 6 équipées à la fois (K).
  Toujours lire une compétence par `character.skill(id).def` : gemmes et bonus y sont appliqués (`core/skills.ts`).
- 15 gemmes de soutien (`supports.json`), 2 emplacements par compétence, chacune avec un coût. Retirables sans frais.
- Niveau 40 au plus, 1 point par niveau. Arbre d'environ 200 nœuds construit par `core/passives.ts` depuis `passives.json` ;
  8 nœuds clés codés dans `computeStats` ou `world.ts`. Rendre un nœud coûte des graines.
- Boss Rhubarbe Ière (`bosses.json`, `core/boss.ts`) : 3 phases, 6 attaques. Enseigne à provoquer sa charge dans un mur ou un
  rocher (assommée 2 s, jauge de rupture deux fois plus rapide). Changement de phase : intouchable, sol vidé, fioles pleines.
- Sauvegarde (`core/save.ts`, `game/saves.ts`, version 1, clés `unskilled.sauvegarde` pour le Briselame, `unskilled.sauvegarde.<classe>` pour les autres,
  et `unskilled.classe` pour la dernière jouée) : personnage et étape, pas la position dans la zone.
  Écrite toutes les 15 s, à la fermeture d'un panneau, à la mort, en fin de zone et en quittant. Augmenter `SAVE_VERSION` si le format change.
- 8 monstres : navet, escargot-canon, courge-bélier, épouvantail, luciole, congère, pissenlit, vesse. Élites à 1 modificateur, avec jauge de rupture.
- Objets normaux, magiques et rares, 10 emplacements, 40 affixes, filtre (I). Ramassage en marchant (portée 72).
- Confort du sac (`core/gear.ts`, `InventoryPanel`) : `compare` estime dégâts et solidité (sans compétences ni pouvoirs) et rend un verdict
  ▲ ▼ ◆, montré sur les cases, l'établi, la forge et les étiquettes au sol. Fiche de l'objet porté à côté. Tri, F protège (`locked`), Ctrl + clic
  recycle, « sans intérêt » = normal ou magique, ni travaillé, ni protégé, ni meilleur. Recyclage au ramassage au choix (`character.recycle`).
- Réglages d'affichage (`settings.ts`, menu pause) : taille de l'interface (`--ui`, CSS `zoom` ; diviser `vw`/`vh` et positions par `--ui`),
  chiffres de dégâts, infos techniques, plein écran.
- Établi (touche C, `core/crafting.ts`, `ui/craft.ts`, prix dans `crafting.json`) : trois matériaux (épluchures, sève, noyaux) venus du recyclage,
  des élites et des boss. Rendre magique ou rare, ajouter, relancer (de plus en plus cher sur un même objet), affûter (sûr, palier suivant puis
  maximum). `quote` donne prix et résultats possibles, affichés avant de payer. Le niveau de l'objet limite les paliers. Uniques et panoplies :
  affûtage seulement. Recycler un objet rare ou travaillé demande deux clics.
- Spécialisations (`specializations.json`, traits aux niveaux 15 et 20, choix dans le panneau P, en changer coûte 10 graines) :
  Ouragan (Fureur pleine = Déchaînement de 6 s, réglages `UNLEASH`) et Casse-Montagne (fissures à faire éclater, réglages `FISSURE`).
- Quatre panoplies, une par saison (`sets.json`, champ `piece`, rareté `set`, vert tilleul), 4 pièces chacune : L'Éclosion (`bloom`, fleurs qui
  soignent et rechargent), Le Plein Soleil (`zenith`, éclat après 4 s sans perdre de vie), La Moisson (`harvest`, faux tous les 4 critiques),
  Le Long Hiver (`ice`, verglas laissé par la roulade, deux anneaux). Réglages `FLOWER`, `ZENITH`, `HARVEST`, `ICE` dans `world.ts`. Une pièce sûre par
  boss, 3 % par objet de coffre ; une panoplie commencée est favorisée (70 %).
- Toute règle changée (unique, nœud clé, panoplie, trait) se lit par `character.has(...)`.
- 40 uniques (`uniques.json` : 10 communs, 10 par classe), chacun avec un `power` codé dans `world.ts` et un test avec/sans dans `tests/uniques.test.ts`.
  Environ 0,8 par zone, sans doublon avant de les avoir tous vus. Couleur turquoise : l'orangé reste réservé au danger.
- Mort : retour à l'entrée, les vaincus le restent, le boss repart de zéro. Menu F1 : monstres, objets, gemmes, niveaux, zones, boss, arène.
- `tests/bot.ts` : `playZone` joue une zone, `playCampaign` une partie neuve. S'en servir pour juger un réglage.
280 tests passent. Partie complète vérifiée dans Chrome sans carte graphique (arbre, spécialisation, gemmes, panoplie, sauvegarde, export, import, boss).
Le joueur automatique boucle 9 zones et 3 boss en 17 à 26 min, finit niveau 13 ou 14, sans mourir. Avec la Tisse-Vent : 17 à 19 min,
deux à trois fois moins de vie perdue (il garde parfaitement ses distances, ce qu'un joueur fait moins bien).
Encrière sur 8 étapes : 10 à 12 min, comme la Tisse-Vent (Briselame 14 à 15), 0 mort. Boss au niveau 20, 10 combats : 1342 s sans voie, 1132 s en
Calligraphe, 938 s en Ménagerie (Tisse-Vent sans voie 1842 s). La Ménagerie est la plus forte des voies : à surveiller.
Éléments : 8 étapes en 11 à 17 min selon la classe, 0 mort, comme avant leur ajout. Une gemme d'élément sur chaque compétence raccourcit les boss de
4 à 21 % (Brutalité : 15 à 27 %).
Au niveau 20, chaque spécialisation raccourcit ses combats de boss d'environ 15 % (8 parties).
Panoplies complètes, niveau 9, le reste en rare, 2 parties : boss 23 à 38 % plus courts avec Plein Soleil et Moisson, 29 % avec Long Hiver au corps
à corps (7 % ou moins à distance : le joueur automatique n'exploite pas le verglas), 4 à 12 % avec L'Éclosion.
18 bonus de plus : 8 étapes en 551 à 776 s, contre 534 à 744 s avant, 0 mort.
Musique : niveaux mesurés par rendu hors ligne (calme -26 dB, combat -21, boss -20, crête 0,48 au volume par défaut), environ 0,1 ms par image.
Refuge : un joueur automatique gagne 6 à 17 épluchures à la première zone, 25 à 86 par boucle de quatre étapes, 18 sèves et 1 noyau. Tout reconstruire
coûte 166 épluchures, 36 sèves et 3 noyaux. Route risquée : 50 à 100 % de sève en plus, 0 mort.
Non vérifié : musique, sons des jalons 3 et 4 et des éléments à l'oreille, Firefox, un vrai clavier AZERTY.
Choix pris sans l'utilisateur : ramassage automatique, jeu en pause dans les panneaux, haies basses, 3 zones avant le boss, gemmes
ramassées aussitôt et retirables librement, niveau gagné = vie et mana remplies, une partie
par classe sans coffre commun.
Reporté : brûlure infligée par le héros (le feu reste aux ennemis).

## Retours de jeu (jalon 1)
- 22/12 : coups « trop lents ou rigides ». Enchaînement de Taillade passé de 1,23 à 0,95 s (mesuré), vitesse de
  déplacement pendant l'attaque de 25 à 55 %. Dégâts par coup inchangés. Validé.
- 22/12 : attaques des navets lisibles, sons validés, environ 60 i/s ou plus au test de charge sur son PC.
- 22/12, jalon 2 : difficulté bien dosée, environ 60 i/s ou plus dans la zone. Compétences sans assez d'impact : recul, fissures,
  poussière, corps projetés, caméra et sons propres ajoutés. Bonus d'objets trop ternes : uniques avancés. Les deux confirmés le 22/12.
- 22/12, jalon 3 : boss bien dosé. Arbre et gemmes « peu clairs » : chemin surligné et pris en un clic, pictogrammes, effet chiffré sur le héros,
  avantage et défaut de chaque gemme séparés. Confirmé le 22/12, avec les deux spécialisations du Briselame.
- 22/12, Tisse-Vent : bien dosée, mais « ses tirs manquent d'impact ». Traînées, recul de l'arc, sons, flèches plantées, visée sur le corps
  ajoutés. Confirmé le 22/12, ainsi que les deux spécialisations.
- 22/12, artisanat : établi clair, quantité de matériaux bien dosée.
- 22/12, Encrière : bien dosée, mais ses combos « manquent d'impact ». Geysers, ondes, recul, sons plus graves, total des dégâts ajoutés,
  Siphon, Rature et Calligraphe renforcés. Confirmé le 22/12, avec les deux spécialisations.
- 22/12, éléments : monstres et élites bien dosés, mais effets sur les ennemis « manquent d'impact ». Glace en pointes et éclats qui blessent
  autour, foudre tombée du ciel un coup sur trois et à la mort, nuages de poison à chaque morsure, sons plus forts.
- 22/12, musique : elle lui plaît. Conseils de Tremblin : il manquait des explications (neuf conseils et un carnet ajoutés).
- 22/12, refuge : prix bien dosés, mais « pas assez vivant ». Promenades, dialogues, animaux, heures du jour ajoutés. Suite choisie : des quêtes.
- 22/12, quêtes bien dosées, refuge « encore trop calme » : la première visite était presque vide. Animation présente dès le départ. Suite choisie : finitions.
- 22/12, refuge validé (« oui, il vit »). Première finition choisie : sensations de combat.
- 22/12, combat « encore trop mou » : arrêts sur image, croissant, recul de la Taillade augmenté et retours un peu plus courts. Sons « trop forts ou
  fatigants » : coups fréquents adoucis (`SOFT`) et atténués en mêlée (`hush`). Ne pas remonter. Suite choisie : confort de jeu.
  Coups et sons validés le 22/12 (« oui, ça claque », « oui, c'est mieux »).
- 22/12, confort du sac validé (« oui, c'est confortable »). Suite choisie : plus d'objets.
- 22/12, trois nouvelles panoplies « pas assez puissantes » : effets à 4 pièces environ doublés, avec un avantage de plus chacun. Suite choisie : équilibrage.
- 22/12, panoplies renforcées : « Oui, elles changent tout ».
- 22/12, hauts niveaux « bien dosés », butin « progresse bien ». Suite choisie : un deuxième boss au Potager.
- 22/12, Taupin : « Oui, bien dosé ». Suite choisie : des événements dans les zones (autel à pari, meute rare).
- 22/12, événements des zones : « Oui, ils me plaisent ». Suite choisie : une deuxième région.
- 22/12, Neiges Éternuelles : « Oui, bien dosées » (monstres et verglas). Atchoum : « Oui, il me plaît ». Suite choisie : du butin propre aux Neiges (uniques, panoplie d'hiver).
- Quand son avis est attendu, l'utilisateur veut des réponses à sélectionner.

## Optimisations faites
- Sol cuit dans une texture (`makeFloor`). Les annonces de danger ne le sont plus : voir « Zones de danger fondues ».
- Projectiles libres tenus dans une pile, grille spatiale vidée case utilisée par case utilisée.
- Le HUD n'écrit dans le DOM que si la valeur change ; le voile rouge ne dépend plus des i/s.
- Mesuré sans carte graphique, 150 ennemis et 20 annonces figés : 2,0 puis 1,3 ms de calcul par image.
  Sans annonce, aucun gain net (1,1 puis 1,0 ms). Les i/s n'y changent pas : le rendu logiciel les limite.
- 22/12, butin des Neiges validé (uniques et Gros Rhume). Suite choisie : un villageois et des quêtes des Neiges.
- 22/12, Joséphine et son campement validés (« oui, je l'adopte »).
- 22/12, quêtes de Joséphine bien dosées.
- 22/12, suite choisie : des événements propres aux Neiges.
- 22/12, événements des Neiges validés (« oui, ils me plaisent »).
- 22/12, difficulté des événements des Neiges bien dosée : ne plus y toucher.
- 22/12, suite choisie : finitions.

### Finitions du 22/12
- Textes : tutoiement partout, espaces insécables devant « : ; ! ? % », pluriels par `{n|mort|morts}` (singulier sous 2), pouvoirs d'élite en noms (« · cuirasse, givre ») pour éviter les accords. Écran de défaite selon le lieu (`T.dead`).
- Interface : `windowScale` s'ajoute au réglage du joueur (0,8 en petite fenêtre, rien de 1200x700 à 1080p, jusqu'à 2 en 4K). Menus serrés sous 720 px de haut. L'offre d'un événement s'efface quand la grande carte est ouverte.
- `World.collide` : un rocher collé à une haie ne pousse plus personne dedans, `TileMap.rescue` ressort un corps pris au milieu.
- Une soigneuse restée seule vient au contact, sinon elle pouvait garder un coffre fermé de loin.
- Vérifié par 653 parties jouées au hasard (trois classes, deux régions, antres) : ni plantage, ni valeur invalide, ni corps dans un mur.
- Calcul par image : 1,5 ms en zone, 2,6 ms dans l'antre avec la couronne, sans carte graphique.
- 23/12, tailles de l'interface validées (« oui, tout est lisible ») : ne plus y toucher.
- 23/12, suite choisie : un deuxième boss aux Neiges.
- 23/12, Odile validée (« oui, elle me plaît ») : ne plus y toucher.
- 23/12, suite choisie : une troisième région.
- 23/12, troisième région : l'été, une plage en folie.
- 23/12, Plage, soleil et monstres validés (« oui, elle me plaît ») : ne plus y toucher.
- 23/12, Bernard validé (« oui, il me plaît ») : ne plus y toucher.
- 23/12, suite choisie : des événements propres à la Plage.
- 23/12, événements de la Plage validés (« oui, ils me plaisent »).
- 23/12, difficulté des événements de la Plage bien dosée : ne plus y toucher.
- 23/12, suite choisie : du butin propre à la Plage.
- 23/12, uniques de la Plage validés (« Oui, ils me plaisent ») : ne plus y toucher.
- 23/12, Les Grandes Vacances validées (« Oui, j'adore la vague ») : ne plus y toucher.
- 23/12, suite choisie : finitions.

### Finitions du 23/12
- Boule géante des Neiges : arrêtée dans un passage, elle barrait la route à qui ne pensait pas à la frapper. On la pousse maintenant en marchant (`NUDGE`, sous le seuil `roll` : elle ne blesse pas).
- Chiffres de dégâts : deux textes ne se chevauchent plus, le nouveau se range au-dessus (`popNumber`, quatre crans au plus).
- « Infos techniques » (i/s, ennemis, graine) décochées au départ. Un réglage déjà enregistré ne change pas.
- Vérifié : 649 zones et boss joués par le joueur automatique équipé (trois classes, niveaux 1 à 24), tous finis ; campagnes de 24 étapes sans mort ; 37 zones d'affilée dans Chrome sans fuite (objets, page, mémoire stables).
- 23/12, après les finitions : « Le jeu saccade », « Quand il y a beaucoup d'ennemis ».

### Fluidité du 23/12
- Cause principale : les arrêts sur image de chaque coup. À 45 monstres, 28 à 31 % des images étaient figées. Réserve d'arrêts (`BREATH` dans `world.ts` et `ArenaScene.ts`) : un coup isolé garde tout son arrêt, elle se vide en série et remonte lentement dès six monstres proches (`world.packed`). Élites et rupture passent toujours. Mesuré après : 10 à 12 %.
- Dégâts affichés avec des chiffres déjà dessinés (`makeDigits`, BitmapText) ; les mots restent des `Text`. Pire image pour les nombres : 21 à 25 ms, puis 4 à 7.
- Trois bruits de coup au plus au même instant (`CROWDED`, `packed()` dans `sfx.ts`), jamais une blessure ni une annonce.
- Reste, dans les vingt premières images d'une zone : 15 à 45 ms de premier affichage en rendu logiciel. Jamais mesuré sur une vraie carte graphique.
- Validé le 23/12 (« oui, c'est fluide ») : ne plus toucher aux arrêts sur image.
- 23/12, suite choisie après la fluidité : un deuxième boss à la Plage.

### Maurice, deuxième boss de la Plage (23/12)
- Morse maître-nageur. Règles dans `core/lifeguard.ts`, dessins dans `game/pool-art.ts`, tourbillons, bouées et drapeau d'humeur dans `game/pool-view.ts`.
- `statue` (« Un, deux, trois, soleil ! ») : après l'annonce, se déplacer, rouler ou foncer est puni une fois (tolérance 0,3 s). Frapper sur place est permis, le petit pas d'un coup ne compte pas. Personne ne bouge : il reste bête 1,8 s. Jamais en même temps qu'un courant (testé).
- `boomerang` : bouées qui reviennent par le couloir annoncé, un rocher les renvoie ; trois à la fois l'emmêlent. `whirl` : aspire puis se referme, une roulade s'en arrache. `burrow` avec `splash` : bombe, un rocher lui fait faire un plat.
- Trophée : Sifflet de Maurice (`whistle`, `WHISTLE`), le premier monstre qui prépare un coup fige tout le monde autour.
- Mesuré, équipement rare, 3 classes, 8 graines : combats de 25 à 177 s (Bernard : 22 à 126 s), aucune mort même avec 35 % des annonces ignorées.
- Validé le 23/12 (« oui, il me plaît ») : ne plus toucher à Maurice.
- 23/12, suite choisie : un villageois et des quêtes de la Plage (modèle : Joséphine pour les Neiges).

### Marcel, villageois de la Plage (23/12)
- Deuxième visiteur, sur le modèle de Joséphine : arrive à la première étape de la Plage, campement `P` (`village.camps.plage`), `CAMPING` dans `core/life.ts`
  regroupe le geste, l'animal, la fête et les places de chaque visiteur. Un troisième visiteur s'ajoute là, dans `quests.json` et sur le plan.
- Quêtes : tong, 40 crabes, 3 coquillages, 5 châteaux, Maurice. Cadeaux : transat, Pincette le crabe, guirlande, château, piscine ; à la fin, 4 % de recharge.
- Une zone de Plage compte environ 55 à 70 crabes et 3 ou 4 châteaux : une quête prend une à deux zones.
- Fête `plage` : un ballon passe de l'un à l'autre (`life.ball`), au héros aussi s'il est près du puits.
- Validé le 23/12 (« oui, je l'adopte ») : ne plus toucher à Marcel ni à ses quêtes.
- 23/12, suite choisie : équilibrage après le niveau 18.

### Équilibrage après le niveau 24 (23/12)
- Constat (trois campagnes simulées, 54 étapes) : bon jusqu'au niveau 24, puis la vie des monstres montait au carré alors que le butin s'arrêtait
  (paliers à 21, croissance des uniques à 30, héros au niveau 40 vers la zone 30). Boss à 200-500 s vers le niveau 37, presque plus d'objet meilleur.
- `heights.far` (`zones.json`) : passé 24, vie +6 % et force +7 % de leur valeur au niveau 24, par niveau. La force suit donc à peu près l'ancienne courbe, la vie non.
- Paliers de bonus aux niveaux 25 à 40 pour les dégâts, la vie, l'armure… (`affixes.json`) ; pas pour les résistances ni les vitesses. `GROWTH.to` : 40.
- Renommée (`Character.renown`, `progress.renown`) : au niveau 40, chaque barre d'expérience donne un rang, sans fin (3 % de dégâts et 6 de vie). Sauvegardée.
- Mesuré ensuite jusqu'au niveau 52, trois classes : zones de 75 à 120 s, boss de 30 à 120 s, aucune mort. Rien ne change avant le niveau 25.
- Validé le 23/12 (« oui, bien dosés ») : ne plus toucher aux niveaux après 24.
- 23/12, suite choisie : finitions (demandé à Nayko ce qui le gêne).
- 23/12, ce qui gêne Nayko : « les combats se ressemblent » (variété des salles, des groupes, des objectifs).
- Situations des meutes (`core/scenes.ts`, réglages `scenes.json`, dessins `game/scene-art.ts`, textes `T.scenes`), dès le niveau 2, dans les salles ordinaires sans événement ; une salle sur cinq garde une meute endormie,
  et aucune situation ne revient avant que toutes soient passées. `placeScenes` déplace ou remplace des monstres après coup, avec son propre hasard : le nombre de monstres par zone ne change pas (vérifié, 80 à 118).
  `ronde` (2) : tourne dans la salle, regard dessiné au sol ; elle s'arrête et doute (`alert`, « ? », 0,75 s) avant d'attaquer (« ! ») ; frappée la première, toute la meute est étourdie 1,9 s et prend 40 % de dégâts en plus (`dazed`).
  `embuscade` (2) : `Enemy.hidden`, cachettes autour d'un panier (une fiole de chaque après la victoire), certaines vides (`zone.heaps`), les yeux clignent ; la moitié jaillit, l'autre 0,7 s plus tard dans le dos.
  `tambour` (3) : attaque `cheer`, meute `cheered` (vitesse +30 %, 35 % de dégâts en moins), étourdie quand il crève. `chamaillerie` (3) : deux bandes s'usent jusqu'à la moitié de leur vie sous les yeux du héros.
  `nid` (4) : compost ou igloo, attaque `summon`, `rooted` ; absent de la Plage, qui a ses châteaux. `barrage` (5) : portes fermées (`map.set` puis `map.refresh`), seconde vague, réouverture ; jamais sur le trajet d'une course ou d'un chariot.
  Sept plans de salle de plus dans `rooms.json` (douze) ; le milieu d'une salle peut être une haie (`tests/bot.ts` vise à côté).
- Mesuré du niveau 1 à 27 et plus, trois classes, trois graines, 35 % des annonces ignorées : zones de 74 à 134 s en moyenne par tranche, aucune mort ; aucune situation ne fait plus mal ou ne dure plus longtemps qu'une autre (3 s d'écart au plus).
- 23/12, réponses de Nayko : ce sont « les monstres eux-mêmes » qui se ressemblent ; situation à reprendre : « l'embuscade ou la ronde ».
- Secondes attaques (`second` dans `monsters.json`, `Enemy.moves`) : 18 monstres, à partir d'un niveau (`level`), entre deux distances, toutes les 5 s au moins, annoncées 0,6 s ou plus ; chacun son tour dans une même espèce (0,7 s d'écart).
  Attaque `leap` (bond, `under` : sous la terre), `repeat` (deuxième coup annoncé aussi), `lob` à plusieurs (`count`, `spread`). `skittish` : saute en arrière quand on approche. Tests : `tests/moves.test.ts`.
- Mesuré ensuite niveaux 1 à 24, trois classes, une graine : zones de 92 à 115 s en moyenne (92 à 104 avant), blessures semblables, aucune mort.
- Validé le 23/12 (« oui, les deux ») : ne plus toucher à l'embuscade ni à la ronde.
- 23/12, monstres jugés « encore trop semblables » : neuf façons de se battre dès le niveau 1 (`manner` dans `monsters.json`, `core/manners.ts`, état `Enemy.way`, événements `antic`, tests `manners.test.ts`). Les élites s'en passent.
  Potager : navets en totem de trois qui s'abat (un coup lourd le renverse), escargot qui rentre dans sa coquille (un coup l'envoie renverser les autres), épouvantail qui n'avance que dans le dos (`patience` 3 s), courge dont la charge renverse ses copains.
  Neiges : boules qui roulent sans s'arrêter et bondissent, bonhomme qui perd sa boule du bas à mi-vie et court. Plage : crabes en cercle qui pincent à plusieurs, bouée qui rebondit sous un coup lourd, barbecue qui balaie (`sweep`) puis surchauffe.
  Mesuré, niveaux 1 à 18, trois classes : zones de 84 à 112 s en moyenne, aucune mort ; niveau 1 comparé sur 24 parties : 141 s contre 142, blessures 1,8 contre 1,75. L'écart d'une seule graine ne veut rien dire : comparer sur plusieurs.
- 23/12, réponses : « ça va, continue avec les autres » et, à retravailler en premier, « navets, boules ou crabes ». Tous les monstres ordinaires ont donc leur `manner` (sauf châteaux, tambours, composts et igloos, qui ont déjà la leur).
  Revus : tour de quatre navets qui grimpe à vue et s'abat en couloir (attaque `timber`), un petit coup décroche celui du dessus ; boules qui grossissent en roulant (`grown`, couloir plus large) et s'écrasent contre un mur ; crabes qui pincent par paires face à face (`queue`), puis soufflent.
  Nouveaux : pissenlit qui sème (`seeds`), vesse au gaz qui blesse ses copains (`gas`), congère protégée de face (`wall`), pingouins en file (`convoy`), renard qui se dédouble (`decoys`, `way.fake`), marmotte qui change de trou (`mole`, intouchable 0,9 s),
  mouette qui tourne puis se pose (`soar`), méduses reliées par un éclair (`arc`, `Hazard.arc`), noix sur le dos après une charge manquée (`tumble`), soigneurs cachés derrière le plus gros (`cover`).
  Mesuré, niveaux 1 à 16, trois classes, aucune mort : zones de 90 à 119 s en moyenne (un peu plus longues qu'avant pour Briselame) ; niveau 1 sur 24 parties : 137 s, blessures 1,63 (142 s et 1,75 avant).
- Validé le 23/12 (« oui, les trois ») : ne plus toucher aux navets, aux boules ni aux crabes.

## Styles des élites (23/12)
- Une manœuvre par pouvoir (`act` dans `elites.json`, `core/champions.ts`, événements `champion`, conseils `champion_*`, tests `champions.test.ts`), la même quel que soit le monstre ; deux pouvoirs alternent.
  rapidité `zigzag` (trajet tracé, puis essoufflée 2 s), cuirasse `plates` (3 plaques, un coup lourd en casse une, la dernière donne la rupture), explosion `bombs` (à renvoyer d'un coup :
  sans danger pour le héros, 50 % de vie aux monstres), givre `rings` (sous elle, puis l'anneau autour), orage `web` (éclairs jusqu'à trois voisins), poison `trail` (flaques semées en courant).
- Compensé : dégâts des élites x1,25 -> x1,12, armure de la cuirasse 90 -> 45. Simulations, trois héros : même durée et mêmes blessures qu'avant, niveau 1 compris (24 parties).
- Une course a toujours une durée limite : un pingouin élite coincé contre un mur bloquait la zone.
- Styles des élites validés par Nayko le 23/12 : ne plus les régler.

## Salles et pièges du terrain (23/12)
- Formes dans `rooms.json` : `#` haie, `~` eau (on n'y marche pas, on voit et on tire par-dessus : `TileMap.sees`, `tallAt`, `isLow` ; `clear` et `solidAt` la comptent comme un mur).
  Une forme peut n'ouvrir que certains côtés : `opens` (`zone.ts`) la refuse si une porte demandée ou une meute n'est pas reliée. Pas deux fois la même forme dans une zone. `halls` : deux salles sans mur entre elles (`Room.hall`, jamais de barrage).
- Pièges (`gadgets.json`, `core/gadgets.ts`, `game/gadget-art.ts`, `game/gadget-view.ts`, événements `gadget`, tests `gadgets.test.ts`) : environ deux par zone, un genre par salle, jamais avec un événement, un nid, une embuscade ou un barrage.
  Ils blessent aussi les monstres (`share`, `stun`). claque dès 1 (râteau, ski, planche de surf), jets dès 2, rouleau dès 3 (citrouille, boule, pastèque). Rien ne bouge tant que le héros est ailleurs. À ne pas confondre avec `traps`, les pièges de la Tisse-Vent.
- Simulations, trois héros : difficulté proche d'avant, niveau 1 identique (24 parties : 140 s, 1,64 vie perdue contre 1,59).
- Salles et pièges validés par Nayko le 23/12 : ne plus les régler. Suite choisie : des secrets dans les zones.

## Secrets des zones (23/12)
- `secrets.json`, `core/secrets.ts` (`placeSecrets`, `tap`, `stepSecrets`, `tally`), `game/secret-art.ts`, `game/secret-view.ts`, événements `secret`, textes `T.secrets`, conseils `faille`, `carillon`, `intrus`, `gouter`, tests `secrets.test.ts`. Hasard à part : le reste de la zone ne change pas.
- Salle cachée (6 zones sur 10) : creusée dans une case vide de la grille (`World.hideout`), murée tant que la haie fendue n'a pas reçu trois coups, absente de la carte avant. `tresor`, `source` (vie, fioles, coups +20 % une minute), `magot` (navet cousu d'or endormi), `gouter` (`Enemy.guest` : rester assis 2,5 s donne une part, frapper un invité lève la table).
  Ses cases sont pleines jusqu'à l'ouverture (`map.set` puis `refresh`) : ses occupants naissent à ce moment-là, sinon les murs les repoussent.
- Énigme (une zone sur deux au plus, jamais avec un événement ou un piège) : `carillon` (trois mélodies de 3, 4, 5 notes, une couleur et un signe par cloche, essais illimités), `intrus` (cinq nains, un seul suit des yeux, sauf de près ; chaque erreur appelle deux monstres, il file à la troisième). Seule l'attaque de base compte, et la salle doit être vide.
- Le bilan de fin de zone compte les secrets trouvés. `playZone(..., secrets = true)` les cherche tous : 3 à 14 s de plus par zone, aucune mort, même niveau atteint, un peu plus de butin (niveaux 1 à 9, trois héros, une graine).
- Secrets validés par Nayko le 23/12 : ne plus les régler.

## Plus de secrets (23/12)
- Trois salles de plus : `vitrine` (trois objets, on maintient l'attaque pour en choisir un : `wareNear`, `choose`, même geste que l'autel ; le panneau montre ce que l'objet changerait), `bibliotheque` (20 % d'un niveau), `pinata` (14 coups en 10 s à partir du premier, une épluchure par coup).
- Une énigme par région, tirée deux fois plus souvent que le carillon ou le nain : `bonneteau` au Potager (suivre le navet sous trois pots, trois manches), `lanternes` aux Neiges (un coup change la lanterne et ses voisines, toujours soluble), `paires` à la Plage (six seaux, un crabe toutes les trois erreurs).
- Un second coup au même endroit dans les 0,6 s ne compte pas (`Riddle.again`) : un double clic ou un tir déjà parti défaisait la lanterne ou faussait le carillon.
- Joueur automatique, douze étapes, niveaux 1 à 9 : 107, 101 et 94 s par zone (Briselame, Tisse-Vent, Encrière), aucune mort, niveau 14 comme avant. Les énigmes de la Plage n'ont été simulées qu'avec un héros invincible.
- Nouveaux secrets validés par Nayko le 23/12 : ne plus les régler.
- 23/12, suite choisie : finitions (carte « ce qui te gêne le plus » posée en même temps).

### Finitions du 23/12, deuxième passe
- `barrage` : un monstre resté dans l'embrasure, ou poussé dehors, laissait la salle fermée pour toujours. La salle ne se ferme que si toute la meute est bien à l'intérieur, et se rouvre si un monstre en sort.
- `Enemy.slim` : un gros monstre qui contourne une haie prend un rayon de 28 au plus face aux haies. Plus large qu'une case, il restait coincé à l'entrée des couloirs, et son coffre restait fermé.
- Énigmes : un coup ignoré ne prolonge plus l'attente (0,8 s), l'attaque maintenue finit donc par compter.
- « La sortie s'ouvre quand… » a sa propre ligne : elle passait sous le nom de l'élite. Le carnet explique les secrets.
- Vérifié : environ 1 900 zones et boss joués automatiquement (trois classes, une zone sur deux avec des touches au hasard), sans plantage ; les deux blocages ci-dessus ont été trouvés ainsi. Quelques zones non finies restent dues au joueur automatique, qui ne va pas chercher une meute endormie près de la sortie.
- Durée des zones inchangée : 122 s avant et après (Briselame, cinq graines, douze étapes).
- 23/12, ce qui gêne Nayko : « ça manque de vie ou d'effets ».

## Vie du décor (23/12)
- `game/nature-art.ts` (plantes, oiseaux, bêtes) et `game/nature-view.ts` (`NatureView`, `Scarf`) : purement visuel, hasard à part, rien dans `src/core`. Absent du refuge et de l'arène ; pas de bêtes au sol chez les boss.
- Plantes par région (`PLANTS`) : elles plient au vent et au passage des corps, frémissent aux chocs (`shake`), et les plus souples se coupent. Rien ne pousse à moins de 80 d'un point d'intérêt (`landmarks`).
- Oiseaux sur les haies et bêtes au sol fuient puis reviennent hors de vue. Air : pollen, feuilles, papillons, neige, sable, jamais dans le vide (`land`). Mares : ronds, reflets, poissons. Ombres de nuages floues, sous tout le reste.
- Héros : poses `_pas1`, `_pas2`, écharpe, traces de pas, repos après 5 s. Images à yeux (`eyes`) : jumelle `_clin` faite par `makeBlinks` ; un monstre endormi a les yeux fermés et ronfle.
- `NatureView.light` : sous 42 images par seconde pendant 2 s, plus de nuages et moitié moins de particules ; tout revient au-dessus de 54.
- Mesuré sans carte graphique : zone 2,0 à 2,8 ms de calcul par image, 28 à 23 images par seconde ; antre à peu près inchangé.
- 23/12, avis de Nayko : « pas encore assez » vivant, puis suite choisie : « encore plus d'effets ».

## Météo, lumières et humeurs (23/12)
- `game/sky-view.ts` (`SkyView`, `WEATHERS`, `SKIES`), purement visuel : un temps par zone, tiré de la graine, jamais deux fois le même de suite. Potager : soleil, averse, soir, orage, nuit. Neiges : flocons, blizzard, aurore. Plage : soleil, couchant, ondée, vent de sable, nuit. Les boss n'ont ni orage, ni brume, ni nuit. Pour en forcer un : `unskilled.restart(graine, { level, weather: 'orage' })`.
- Le voile de couleur passe sous le contour des dangers (99999) ; quand il fait sombre, leur remplissage est renforcé (`drawTelegraph`). L'éclair ne tombe que sur une haie ou dans le vide, une seule lueur douce toutes les 7 à 16 s, sans bruit.
- Lumières : `lamp` (héros, tirs, portail, coffres, lucioles quand `lit`) et `flash` (coups lourds et critiques, explosions, éléments, coffres, niveau gagné). Mer de nuages en parallaxe sous l'île.
- Humeurs des monstres (`EnemyView.mood`, `humour`, `mock`) : surprise au réveil, ricanement quand le héros est touché, panique quand un voisin tombe, sueur sous 35 % de vie, petit fantôme à la mort. Aucune règle changée.
- Mesuré sans carte graphique, décor allégé : 18 images par seconde avant les deux passes, 14 à 16 après ; calcul par image à peu près inchangé.
- 23/12, avis de Nayko : « le héros bouge encore trop peu » ; suite choisie : « des sons d'ambiance ». Livrés ensemble.

## Héros en pantin et sons d'ambiance (23/12)
- `game/hero-rig.ts` (`HeroRig`, `LOOKS`, `makeHeroParts`) : pieds, corps, tête, visage et bras séparés, posés à chaque image par `pose(Stance)`. Purement visuel. De dos quand on vise vers le haut de l'écran ; les yeux suivent la visée. Visages `face_*` : calme, clin, effort, aie, joie, ko, las, boit.
- Minuteries à lancer depuis les événements : `ouch` (coup reçu), `drink` (fiole), `cheer` (sortie, niveau, coffre). Fatigue sous 30 % de vie, siffle après 5 s, s'assoit après 14 s, s'endort après 22 s.
- Un nouveau héros demande une entrée dans `LOOKS` (même cadre 60 × 72, pieds à 66) en plus de son image entière, qui sert encore aux silhouettes.
- `audio/ambience.ts` (`Ambience`, `beds`, `voices`, tests `ambience.test.ts`) : pluie, vent, vagues, grillons, tonnerre et voix lointaines, sans fichier son. Baisse en combat, étouffé dans les panneaux, réglage « Ambiance » (`Settings.ambience`, 0,5). Environ 5 à 10 dB sous la musique, jamais écouté à l'oreille.
- L'éclair suit le réglage « Secousses » (`SkyView.bright`).
- 23/12, avis de Nayko : le héros ne bouge « pas encore assez » ; les sons d'ambiance « me plaisent » (ne plus y toucher) ; suite choisie : « les boss plus vivants ».

## Un geste par compétence, et boss en pantins (23/12)
- `game/hero-moves.ts` (`MOVES`, `MoveBlend`, `phaseSeconds`) : une entrée par compétence, qui rend un `Move` (penché, bond, tour `yaw`, salto `flip`, main libre, sens de l'arme, visage) selon la phase et son avancée. Purement visuel : durées, portées et arrêts sur image inchangés. Une nouvelle compétence demande son entrée ici.
- Course plus ample, élan au départ et dérapage à l'arrêt (`HeroRig.gait`), recul sur coup reçu, visage `cri`.
- Boss : `makeParts` (textures.ts) dessine l'image entière puis chaque morceau seul, `<clé>#<morceau>` ; les morceaux `extra` (`clos`, `aie`, `cri`) n'existent que pour l'animation. `game/boss-rig.ts` (`BossRig`, `PUPPETS`) les articule autour de leurs pivots, d'après l'état et le genre d'attaque. L'image d'origine garde la place et l'écrasement ; elle reste seule visible sous terre, en boule ou les yeux cachés.
- Entrée en scène (`ArenaScene.intro`, `INTRO` = 2,8 s, `Hud.entrance`) : la première rencontre avec chaque boss depuis l'ouverture du jeu. Le combat attend, Espace ou Entrée la passe.
- Mesuré sans carte graphique : zone 22 images par seconde comme avant ; antre 19 contre 19, avec couronne 16 contre 17.
- Pour vérifier : une planche par compétence et une par boss, scripts hors dépôt.

## Traînées du héros et boss expressifs (23/12)
- 23/12, avis de Nayko sur la passe précédente : le héros « pas encore assez » ; les boss « encore plus expressifs » ; suite choisie : « finitions ».
- `game/hero-fx.ts` (`FLAIRS`, `HeroTrail`, `makeHeroFx`) : ruban de l'arme, anneaux, silhouettes et éclats, une entrée par compétence. Les éclats naissent hors du corps et derrière lui, pour ne pas cacher le visage. Héros dessiné 1,2 fois plus grand (`HERO_SIZE`), zone de contact inchangée. Posture de combat (`Stance.ready`), moulinet après le dernier ennemi, pirouette en changeant de compétence en moins de 0,8 s, trois postures alternées pour les attaques de base à distance.
- Répliques : `bossTalk` dans fr.json (`hello`, `rage` ×2, `taunt`, `hit`, `hurt`, `win`, `down`), une seule bulle, 7 à 12 s de silence entre deux piques. Une consigne à l'écran coupe la bulle. Tutoiement obligatoire, un test le vérifie.
- Colère : à chaque phase le boss perd un morceau (`LOSSES`, boss-rig.ts), fume, et un signe apparaît au-dessus de sa tête.
- Défaite : `ArenaScene.leave` et `renderFarewell`, 3,4 s (`FAREWELL`). Purement visuel : le butin et la sortie sont là tout de suite, les étiquettes sont pâlies le temps de la scène.
- Finitions : bulles du refuge et grands textes qui ne se couvrent plus, texte de la barre de niveau rogné, interface effacée derrière la pause (elle revient quand on règle sa taille), ligne des touches qui ne coupe plus « K : compétences ».
- Mesuré sans carte graphique, même machine, avant puis après : zone 21 et 22 images par seconde, antre 18 et 18, avec couronne 16 et 16.
- 23/12 : héros validé par Nayko (« Oui, il est vivant ») : ne plus toucher à ses gestes ni à ses effets.
- 23/12 : répliques, colères et défaites des boss validées par Nayko (« Oui, ils me plaisent ») : ne plus y toucher.

## Monstres en pantins (23/12)
- Suite choisie par Nayko : « les monstres en pantins ». Règles, durées et zones de contact inchangées.
- `game/monster-art.ts` : tous les dessins de monstres, morceau par morceau (`puppet`), avec pivots, bras, visages et ce qui flotte (`soft`). L'image entière existe toujours sous la clé du monstre (cadavres, paupières). Les morceaux sont rangés sur une seule planche (`ATLAS`, 1024 × 451) pour que les mêlées restent fluides. Un nouveau monstre se dessine ici.
- `game/monster-rig.ts` (`MonsterRigs`) : un pantin par monstre visible, réutilisé. `aim` choisit les gestes d'après l'état, le genre d'attaque et l'humeur. `stiff` retient les corps larges au sol. Aucune allocation par image dans `pose`.
- `ArenaScene.renderMonster` : l'image d'origine garde la place, l'écrasement et la teinte, puis se cache derrière le pantin. Cachettes, mottes et coquilles restent de simples images.
- L'igloo du refuge portait par erreur le visage du nid des Neiges (même clé) : il s'appelle maintenant `igloo_refuge`.
- Mesuré sans carte graphique : zone 21 images par seconde contre 20 avant. Mêlée de 45 monstres : 7,8 ms de calcul contre 7,1, et 7,1 images par seconde contre 7,5.
- **Validé par Nayko (23/12)** : les grosses mêlées restent fluides sur son PC avec les pantins. Ne pas alléger.
- **Validé par Nayko (23/12)** : les monstres sont vivants. Garder leurs gestes et leurs visages tels quels.

## Finitions (23/12, soir)
- Un panneau ouvert pose la classe `reading` sur `body` (`main.ts`) : les encarts du jeu (événement, pari, points à dépenser) se cachent au lieu de dépasser derrière lui. Tout nouvel encart du HUD doit suivre cette règle.
- Arbre passif : chaque nom se place sous son nœud, au-dessus ou à côté, là où il cache le moins les autres (`name` dans `tree.ts`).
- Monstre gelé : son pantin s'arrête vraiment (`at` dans `monster-rig.ts`), sans clin d'œil ni balancement.
- Rappel des touches : chaque touche reste entière sur sa ligne. Les textes courts des menus sont équilibrés (`text-wrap: balance`).

## Zones de danger fondues (23/12)
- Retour de Nayko : « trop de zones rouges mêlées » pendant les combats. Attaques, durées et tailles inchangées.
- Toute annonce passe par `drawTelegraph` ou `drawLane`, qui la confient à `DangerLayer` (`game/danger-view.ts`). Une fois par image, `render` les dessine ensemble : un seul remplissage, une seule trame, un seul contour extérieur. Ne jamais dessiner une zone de danger à part.
- La plus urgente (plus de 70 % de l'annonce, `URGENT`) garde son bord entier, plus épais.
- Second retour de Nayko : « encore trop chargé ». `busy` va de 0 (deux zones) à 1 (sept et plus) : les zones qui ne pressent pas pâlissent, une hachure sur deux s'efface, et les bords ne barrent presque plus les personnages. Une zone seule reste aussi marquée qu'avant.
- Troisième retour (« encore trop chargé ») : dès cinq zones, seules restent en plein celles qui vont toucher et qui sont sur le héros ou à moins de 46 (`NEAR`, `gap`). Les autres gardent un voile et un trait fin. Face à un boss, l'effacement est plus faible, pour lire ses figures en entier.
- Géométrie pure et testée dans `game/danger-shapes.ts` (`tests/danger.test.ts`). Les attaques qui couvrent toute la salle (éternuement, projecteur, soleil, canicule) gardent leur dessin.
- Mesuré sans carte graphique, 22 ennemis qui attaquent ensemble : 8,8 images par seconde contre 6,8 avant ; 5,4 ms de calcul contre 2,9. Trois ennemis : 12,8 contre 13,2.
- Quatrième héros demandé par Nayko (23/12) : une faucheuse aux attaques ombrales, kit de mi-portée entre le corps à corps et la distance.

## La Faucheuse, quatrième héroïne (23/12)
- Règles dans `core/shadow.ts` (état `Shadows`, constantes `SHADE`), dessin dans `game/shadow-view.ts`, gestes dans `hero-moves.ts`, tests dans `tests/faucheuse.test.ts`.
- Idée : la bonne distance. Le bout de la lame (au-delà de 52 % de la portée) frappe 35 % plus fort et pose une ombre, trois au plus par ennemi. La Récolte les fait toutes éclater ; elle ne part pas s'il n'y en a aucune (`denied.shade`).
- Kit : Fauchage, Faux Volante (aller et retour), Main d'Outre-Ombre (ramène les ennemis au bout de la lame), Pas de l'Ombre (laisse un double qui fauche), Ronde Macabre (épargne ce qui est collé), La Récolte, Voile de Minuit, Dernière Heure. Ressource : l'Effroi, mêmes règles que l'Élan.
- Spécialisations : Fossoyeuse (foule, âmes, double Récolte) et Noctambule (son ombre répète ses coups). Départ dans l'arbre : branche `fureur`. 12 uniques, 3 faux, 2 objets de seconde main.
- Couleurs : violet nuit et lilas (`NIGHT`, `DUSK`, `GLOW`), jamais d'orangé : le danger reste seul dans cette teinte.
- Mesuré avec le joueur automatique, niveaux 1, 6, 12 et 20 : zones de 64 à 85 s, boss de 36 à 82 s, aucune mort ; dans la fourchette de la Tisse-Vent et de l'Encrière. Vingt-huit ennemis marqués : même coût par image que les trois autres.
- Écran d'accueil : quatre cartes sur une ligne dès 1024 px de large.
- **Validé par Nayko (23/12)** : sa force est bien dosée. Ne plus toucher à ses chiffres.
- **Validé par Nayko (23/12)** : elle lui plaît à jouer. Garder son kit et ses effets.

## Le jeu devient « Unskilled » (23/12)
- Demande de Nayko : renommer, puis histoire, pouvoirs, saut, cercles de vie et de mana, montures, cosmétiques, menu de démarrage. Une étape à la fois, dans cet ordre, avec son accord entre chaque.
- Pitch : un aventurier venu d'un autre monde, sans aucun pouvoir, qui en gagne en battant ses ennemis et les boss.
- Anciennes parties : `game/legacy.ts` (`adopt`) copie les clés `orvale.*` vers `unskilled.*` au lancement, sans rien effacer ni écraser. Ne pas retirer.
- `jouer/les-coeurs-dorvale.html` n'est plus le jeu mais une passerelle, à garder. Elle transmet les parties aux navigateurs qui les rangent fichier par fichier (Firefox).
- Le monde s'appelle **Brindelune** (choix de Nayko, 23/12), plus jamais Orvale. Histoire validée : @docs/histoire.md. Tout nouveau texte doit la respecter.
- Récits illustrés : `ui/story.ts` (défilement, Échap pour passer) et `ui/story-art.ts` (tableaux dessinés par code), textes dans `story` de `fr.json`. `intro` au premier clic d'une partie neuve (`untold` dans `main.ts`), à revoir depuis le carnet ; `three`, fin provisoire, à la première victoire sur le dernier boss de `route.start`.
- Provisoire : la Gardienne de l'Automne et sa région n'existent pas encore.
- Dossier du projet sur le PC : toujours `orvale`. Un projet Godot vide de Nayko s'appelle déjà `unskilled` au même endroit : ne pas y toucher sans son accord.
- Version d'avant : étiquette git `avant-unskilled`.
- Choix de Nayko (23/12) : un seul héros, l'aventurier. Les quatre classes sont devenues quatre styles, appris au fil des boss. Fait à l'étape 3.
- Choix de Nayko (23/12) : marcher, sauter, rouler et attaquer avec une arme simple dès le début.

## Pouvoirs de l'aventurier (23/12, étape 3)
- Choix de Nayko : un style à la fois, changé hors combat avec son arme et ses compétences ; anciennes parties gardées à part, avec leur style complet ; l'aventure sans pouvoir est une nouvelle partie.
- Tout se règle dans `data/powers.json` : aventurier (`hero`), Don de chaque boss (`majors`), petits pouvoirs et leur prix (`minors`), prix des compétences (`skillCost`), étincelles par ennemi (`sparks`), effets (`tuning`).
- `Character.cls` est la partie jouée (clé de sauvegarde), `Character.hero` le style porté : l'un des quatre héros, ou l'aventurier nu. `kin` : classe des armes, de l'arbre et du butin (Briselame tant qu'il n'a pas de style). `known` : compétences utilisables. Une touche vide vaut `''` dans `loadout`.
- `adventure` est nul pour les anciennes parties : aucune règle de pouvoir ne s'y applique. Chaque style rangé garde touches, talents, voie et armes (`builds`).
- `core/powers.ts` : effets des petits pouvoirs, étincelles (`kindle`), Carapace et Sifflet. `World.wear` change de style, refusé si un ennemi réveillé est à moins de 900.
- Un boss vaincu : événement `major`, puis `ArenaScene.onAward` une fois sa sortie jouée, puis `Ceremony` (`ui/powers.ts`). Le premier style est pris d'office. Compétence ou petit pouvoir : bandeau sans arrêter le jeu (`Hud.lesson`).
- Écran des pouvoirs : touche `powers` (O). Rose clair (`EMBER`) = étincelles des Dons.
- Au menu, la carte « Sans-Don » vient d'abord. Les quatre anciens héros n'apparaissent que s'ils ont une sauvegarde.
- Mesuré avec le joueur automatique : sans pouvoir, zones de 78 à 126 s et Rhubarbe en 42 à 46 s, sans mort ; un petit pouvoir par zone au début ; tout est appris vers l'étape 24.
- Provisoire : silhouette de l'aventurier, parapluie, coquille, pictogrammes et son d'éveil sont faits par code. Les anciens champions, maîtres au Refuge dans l'histoire, n'y sont pas encore.

## Saut et murets (23/12, étape 4)
- `core/jump.ts`, réglages dans `data/jump.json` (`hero`, `enemies`, `fences`), dessins dans `game/fence-art.ts`. Touche `jump` (V).
- Un muret est une case basse d'un autre genre que l'eau : `TileMap.setFence` / `isFence`. `isLow` vaut pour les deux (on voit et on tire par-dessus),
  `isWater` pour l'eau seule. `wallAt` = ce que même un saut ne passe pas : haies, eau, barrages fermés.
- `landing` cherche l'arrivée : direction demandée, puis jusqu'à 30° d'écart ; elle doit être libre, à moins de `reach`, et joignable à pied. Rien de tel : simple bond dans la course.
  Murets et rochers de la salle (`rock` : rayon maximal) se franchissent ; les obstacles `bare` (maisons, puits, camps), jamais.
- Pas d'invulnérabilité : le saut sert à se déplacer, la roulade à esquiver. Il attend la fin du coup en cours, et part pendant la récupération.
- Ennemis (`vaults`) : si seuls des murets les séparent du héros, ils courent droit dessus et sautent ; sinon ils contournent. Ils ne peuvent pas attaquer aussitôt retombés (`calm`).
- `placeFences` passe en dernier, avec son propre hasard : rien d'autre ne change dans une zone. Chaque muret garde une case libre tout autour, donc aucune salle n'exige de sauter.
  Aucun dans les antres de boss ni dans les salles d'un pari, d'une boule, d'un feu ou d'un terrain de volley.

## Cercles de vie et de mana (23/12, étape 5)
- Direction choisie par Nayko sur images : « l'orfèvre des saisons ». `ui/globes.ts` dessine chaque cercle sur un canevas (`Globe.update` à chaque image, environ 0,1 ms chacun).
- Vie : cuivre, cœur et feuilles, matière framboise. Mana : argent, rayons et croissant de lune, matière bleue. Le symbole se lit aussi sans la couleur.
- Mana gris et immobile sans pouvoir, éveillé dès le premier (`gifted`), une pierre à la couleur de chaque souverain vaincu (`conquered`, dans `core/powers.ts`). Les anciennes parties comptent les boss dépassés sur la route.
- Coup : la part perdue s'attarde en clair. Soin : éclat blanc. Vie sous 32 % : battement et halo rose. Mana insuffisant : le cercle tremble (`lacking`, depuis `Hud.denied`).
- Un maximum qui change n'est ni un coup ni un soin ; un changement de héros remet le cercle à neuf (`reset`).

## Montures (23/12, étape 6)
- `core/mounts.ts`, réglages dans `data/mounts.json` : vitesse par rareté (`speed`), attente après une chute (`rest`), ce qui fait descendre (`dismount`), et d'où vient chacune (`list.*.from`).
  Choix de Nayko : quêtes, coffres, élites et boss. Cunégonde = 1re quête de Margote ; Fulgurant = coffres 8 % ; la Bicyclette = élites 2 %, coffres 2 % ; Sire Roux = Maurice, à coup sûr.
- Touches `mount` (G) pour monter et descendre, `mounts` (H) pour choisir (`ui/mounts.ts`). La place « Monture » de la barre n'apparaît qu'avec une première monture.
- `pace(w)` multiplie la course à chaque pas : rien ne se cumule, rien ne reste. Attaquer, rouler, prendre un coup, mourir font descendre. Le saut marche en selle.
- « Intérieur » = antres de boss et salles cachées (`indoors`). La course de luge se fait à pied. Le refuge et les zones sont dehors.
- Hasard à part (`mountRng`) : le butin d'une zone ne change pas. Une monture possédée ne retombe pas.
- Sauvegarde : `mounts` et `mount`, facultatifs. `catchUp` rend aux anciennes parties les montures des quêtes payées et des boss vaincus. Les quatre anciens héros en profitent aussi.
- Dessins : `game/mount-art.ts` (morceaux, allure de chacune, portrait et ombre pour les menus), `game/mount-rig.ts` (animation, renvoie la place de la selle). Le héros assis : `Stance.ride` dans `hero-rig.ts`.
- Ajouter une monture : une entrée dans `mounts.json`, une dans `T.mounts.list`, une dans `LOOKS`. Provisoire : les quatre voix (son `monture`) et le pictogramme.

## Cosmétiques (24/12, étape 7)
- `core/wardrobe.ts`, réglages dans `data/cosmetics.json` : 12 tenues, 12 apparences d'armes (3 par type), rareté et provenance (`from` : `start`, `quest` + `step`, `chest`, `elite`, `enemy`, `boss` + `chance`). Aucun effet sur les statistiques.
- Une garde-robe commune à toutes les parties : `main.ts` en crée une seule et la donne à chaque `Character`. Rangée à part (`game/closet.ts`, clé `unskilled.garde-robe`), copiée dans chaque sauvegarde (`wardrobe`, facultatif). Charger une partie ajoute ses trouvailles ; importer un fichier reprend aussi ses choix.
- `reclaim` rend les cosmétiques des quêtes déjà payées. Hasard à part (`styleRng`) : le butin ne change pas. Un cosmétique possédé ne retombe pas.
- Dessins : `game/outfit-art.ts` (tenues, cadre 60 × 72, les coiffes peuvent dépasser de 14), `game/arm-art.ts` (armes dans le cadre de l'arme d'origine, portraits pour les menus). Textures `tenue_<id>_*` et `arme_<id>` (`_tendu` pour un arc). Le parapluie de Bernard s'efface si une apparence de lame est choisie.
- Les tenues vont à l'aventurier ; les quatre anciens héros gardent leurs habits et profitent des apparences d'armes. La faux d'ombre lancée garde son dessin.
- Écran : `ui/wardrobe.ts`, bouton « Cosmétiques » de l'accueil et de la pause (`hud.onLooks`) ; l'étape 8 le reprendra dans le menu de démarrage. Annonce : `scene.adorned(id)`.
- Ajouter un cosmétique : une entrée dans `cosmetics.json`, une dans `T.looks.list` (nom, texte, indice), un dessin dans `OUTFITS`, `HANDS` ou `BOWS`. Provisoire : le son d'annonce reprend celui des pouvoirs.

## Menu de démarrage (24/12, étape 8)
- `ui/title.ts` : écran titre et menu (`view` : `wait`, `prompt`, `main`, `games`, `confirm`, `options`, `bye`). Il recouvre l'ancien écran d'accueil, qui reste dessous et sert encore après un import ou un changement de héros en pause. Actions branchées dans `main.ts` (`TitleHost`). « Écran titre » dans la pause y revient.
- Décor et logo : `ui/title-art.ts`, dessinés par code avec les outils de `story-art.ts`. `TitleScene` peint quatre plans fixes (`PLANES` : lointain, milieu, falaise, branches) une seule fois par taille d'écran, puis n'anime que le léger : étoiles, brume, oiseaux, feuilles, lucioles, écharpe. Un dessin qui dépasse la bande `y0`/`y1` de son plan est coupé. Les plans glissent un peu avec la souris. Le héros de dos porte la tenue choisie. 30 images par seconde, et une image moins fine si la machine peine ; la scène du jeu n'est pas dessinée tant que le titre est ouvert.
- « Continuer » reprend la dernière partie, ou en propose la liste s'il y en a plusieurs. « Nouvelle partie » lance toujours l'aventure du Sans-Don et demande confirmation si elle en efface une.
- Curseur : c'est le focus. `ui/navigator.ts` le déplace dans n'importe quel écran de boutons (titre, cosmétiques, touches) ; `menuKey` dans `main.ts` aiguille clavier et manette. Manette (`ui/pad.ts`) : menus et récits seulement, pas le combat.
- Musique : morceau `titre` de `music.json`, humeur `title`. Le navigateur n'autorise le son qu'après le premier appui, d'où « Appuie sur une touche ». Le plein écran choisi revient à ce même appui (`settings.full`).
- « Quitter » sauvegarde et tente de fermer la fenêtre ; un navigateur le refuse souvent, l'écran d'adieu le dit.
- Scripts de vérification : `unskilledSon.title.close()` passe l'écran titre.
- Provisoire : musique, sons du menu et logo sont faits par code.

## Habillage « dragons » (24/12, demandé par Nayko)
- Tout est dans `src/dragon/` : images, `decor.json` et `index.ts`. Purement visuel. Cinq branchements dans `ArenaScene.ts` : import, `preload`, `dressTextures`, `wearDragons`, profondeur du portail.
- Les pantins calculent toujours leurs gestes ; `wearDragons` les cache et pose l'image de la feuille à leur place. Une créature sans feuille garde son ancien dessin.
- Nouveau monstre : ajouter sa feuille dans `images/` et sa clé dans `SHEETS`. Feuille : 6 colonnes × 12 rangées, rangée = direction × 3 + geste.
- `pixelate` convertit au chargement les images dessinées par code. Ne pas relire les images une par une ni poser de `filter` par case de sol : le démarrage passait de 4 à 30 s.
- Provisoire : interface, menus et titre gardent leur ancien style ; l'arme équipée ne se voit plus sur le héros ; en selle, il se tient debout ; `gardienne` attend son boss.

## Suite décidée (24/12)
1. Lien public : `.github/workflows/jouer.yml` met `main` en ligne sur GitHub Pages après les tests. Travailler sur une branche ; `main` = version validée.
2. Défi commun : fait le 24/12, retour de Nayko attendu (section suivante). 3. Classement : pseudo seul, scores vérifiés en rejouant la partie. Donc `src/core` reste déterministe.
4. Toute la direction artistique : @docs/direction-artistique.md

## Défi de la semaine (24/12)
- Règles et score : `core/challenge.ts` (réglages `TRIAL`, testés dans `challenge.test.ts`). Tout découle du numéro de la semaine (lundi, heure universelle) : graine, style prêté, région, boss. Vingt-quatre semaines pour voir chaque style contre chaque boss.
- `Run` fait avancer le monde (`scene.run`), arrondit et garde les commandes (`tape`). `replay` refait la partie à l'identique : c'est la base du futur classement. Ne jamais modifier le monde d'un défi depuis l'affichage.
- Tout changement d'équilibrage qui touche le défi : augmenter `RULES`, les anciens records sont alors écartés.
- Pendant un défi, `trial` (`main.ts`) bloque toute écriture de la partie, les panneaux et F1. La partie attend dans `kept`.
- `World.trial` : ni butin, ni expérience, ni quête. `generateZone(..., trial)` : trois salles d'affilée, sans événement ni secret.
- Écrans : `ui/challenge.ts` et `challenge.css`, premiers écrans dans la nouvelle DA (cadres dans `dragon/interface`). Records : `game/records.ts`, clé `unskilled.defi`.
- Mesuré avec le joueur automatique, 35 % des annonces ignorées, 24 semaines : salles de 22 à 80 s, boss de 44 à 211 s, une seule mort. À confirmer par un vrai joueur.
- Rejeu identique d'un navigateur à l'autre : `src/core` calcule avec `core/exact.ts` (sinus, distances, angles, exponentielle), jamais avec `Math.sin`, `Math.hypot`, etc. Gardé par `exact.test.ts`, qui fausse exprès les calculs du navigateur. Pas encore essayé dans un vrai Firefox ni Safari.
- Coût mesuré d'un rejeu : 90 à 190 ms sur le PC de Nayko.

## Classement (24/12)
- Le jeu envoie les touches de la partie (`core/tape.ts`, environ 8 Ko), le serveur (`serveur/`, Cloudflare, un Durable Object) la rejoue avec le même `src/core` et compte lui-même les points. Un score annoncé différent est refusé.
- Joueur : pseudo et clé au hasard dans son navigateur (`unskilled.joueur`). Le serveur ne garde que l'empreinte de la clé, le pseudo et le meilleur score par semaine, douze semaines. Aucune adresse n'est enregistrée par notre code.
- L'adresse du serveur vient de `VITE_CLASSEMENT` (`.env.production`). Vide : le classement est caché.
- **À chaque changement de `src/core` ou `src/data` : republier aussi le serveur** (`cd serveur && npm run deploy`), sinon les scores honnêtes seront refusés avec « Recharge la page ». `empreinte.mjs` compare les versions.
- Essai local : `cd serveur && npm run dev -- --port 8799`, puis construire le jeu avec `VITE_CLASSEMENT=http://127.0.0.1:8799`.
- Serveur en ligne : `https://unskilled-classement.unskilled-classement.workers.dev` (compte Cloudflare de Nayko, offre gratuite).
- Retirer un joueur : envoi de `{admin, name}` sur `/retirer`. Le secret `ADMIN` est dans `serveur/.dev.vars`, hors de Git.
- Limite connue : un programme qui joue vraiment bien passe la vérification.
