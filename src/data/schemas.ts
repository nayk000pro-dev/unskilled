import { z } from 'zod';

/** Règle d'équité : seuils exprimés en part de la vie maximale du héros. */
export const FAIRNESS = { telegraphAbove: 0.15, minTelegraph: 0.6, maxUntelegraphed: 0.08 };
export const SKILL_SLOTS = 6;

const positive = z.number().positive();
const zeroUp = z.number().min(0);
const ratio = z.number().min(0).max(1);

export const heroSchema = z.strictObject({
  id: z.string(),
  radius: positive,
  speed: positive,
  life: positive,
  mana: positive,
  manaRegen: zeroUp,
  armour: zeroUp,
  critChance: ratio,
  critMultiplier: z.number().min(1),
  /** Dégâts de référence des compétences : un dégât ajouté compte en proportion du coup. */
  baseDamage: positive,
  furyMax: positive,
  furyDecayPerSecond: zeroUp,
  /** Ressource gagnée par seconde de course (Élan). Elle ne diminue alors qu'à l'arrêt. */
  furyMoving: zeroUp,
  /** Compétences de la classe. */
  skills: z.array(z.string()).min(SKILL_SLOTS),
  /** Dégâts augmentés quand la Fureur est pleine. */
  furyDamage: zeroUp,
  loadout: z.array(z.string()).length(SKILL_SLOTS),
  progress: z.strictObject({
    maxLevel: positive, xpBase: positive, xpPower: positive, xpPerZoneLevel: zeroUp, life: zeroUp, mana: zeroUp, /** Au niveau maximal, l'expérience donne des rangs de renommée : dégâts et vie par rang, et part d'expérience en plus à chacun. */ renown: z.strictObject({ damage: ratio, life: zeroUp, xp: ratio }), sockets: z.number().int().positive(),
  }),
  roll: z.strictObject({ duration: positive, invulnerable: positive, cooldown: positive, distance: positive }),
  flasks: z.strictObject({ maxCharges: positive, cost: positive, chargePerKill: positive, lifeRatio: ratio, manaRatio: ratio }),
});

const hitShape = {
  damage: positive,
  knockback: zeroUp,
  stagger: zeroUp,
  fury: zeroUp,
  /** Un arrêt sur image signale un coup lourd, qui interrompt les attaques. */
  hitstopMs: z.number().min(0).max(80),
};
export const hitSchema = z.strictObject(hitShape);
export const swingSchema = z.strictObject({
  ...hitShape,
  windup: positive,
  active: positive,
  recover: positive,
  range: positive,
  arcDeg: z.number().positive().max(360),
  lunge: zeroUp,
});

const cost = { mana: zeroUp, furyCost: zeroUp, cooldown: zeroUp, moveFactor: ratio };
export const skillSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('combo'), ...cost, comboWindow: positive, steps: z.array(swingSchema).min(1) }),
  z.strictObject({
    kind: z.literal('strike'), ...cost, swing: swingSchema,
    consumeAll: z.boolean().optional(), damagePerFury: zeroUp.optional(),
  }),
  z.strictObject({ kind: z.literal('dash'), ...cost, speed: positive, distance: positive, width: positive, hit: hitSchema }),
  z.strictObject({ kind: z.literal('spin'), ...cost, furyPerSecond: positive, tick: positive, range: positive, hit: hitSchema }),
  z.strictObject({
    kind: z.literal('wave'), ...cost, windup: positive, recover: positive, speed: positive, ttl: positive, radius: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('shout'), ...cost, windup: positive, recover: positive, radius: positive, furyGain: zeroUp, more: zeroUp, duration: positive, hit: hitSchema,
  }),
  z.strictObject({ kind: z.literal('leap'), ...cost, duration: positive, distance: positive, radius: positive, recover: positive, hit: hitSchema }),
  z.strictObject({
    kind: z.literal('shot'), ...cost, windup: positive, recover: positive, speed: positive, ttl: positive, radius: positive, hit: hitSchema,
    count: z.number().int().positive(), spread: positive,
    /** Ennemis traversés, puis sauts d'un ennemi à l'autre. */
    pierce: z.number().int().min(0), chain: z.number().int().min(0),
  }),
  z.strictObject({
    kind: z.literal('trap'), ...cost, windup: positive, recover: positive, distance: positive, arm: positive, ttl: positive, max: z.number().int().positive(), trigger: positive, radius: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('vault'), ...cost, duration: positive, distance: positive, furyGain: zeroUp, speed: positive, ttl: positive, radius: positive, count: z.number().int().min(0), spread: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('storm'), ...cost, windup: positive, recover: positive, aimed: z.boolean(), distance: positive, speed: zeroUp, ttl: positive, ttlPerFury: zeroUp, consumeAll: z.boolean(),
    tick: positive, radius: positive, pull: zeroUp, hit: hitSchema,
    /** Vitesse qui reste aux ennemis dans la zone. */
    slow: ratio.optional(),
  }),
  z.strictObject({
    kind: z.literal('rune'), ...cost, windup: positive, recover: positive, distance: positive, arm: positive, ttl: positive, max: z.number().int().positive(), trigger: positive, radius: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('summon'), ...cost, windup: positive, recover: positive, distance: positive, ttl: positive, max: z.number().int().positive(), speed: positive, reach: positive, tick: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('blot'), ...cost, windup: positive, recover: positive, distance: positive, radius: positive, consumeAll: z.boolean(), damagePerFury: zeroUp, hit: hitSchema,
  }),
  // Faucheuse : faux lancée qui revient, main qui attrape, pas qui laisse un double, lames en orbite, récolte des ombres.
  z.strictObject({
    kind: z.literal('scythe'), ...cost, windup: positive, recover: positive, distance: positive, speed: positive, hang: zeroUp, radius: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('grasp'), ...cost, windup: positive, recover: positive, distance: positive, width: positive, max: z.number().int().positive(), hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('fade'), ...cost, duration: positive, distance: positive, furyGain: zeroUp, delay: positive, radius: positive, hit: hitSchema,
  }),
  z.strictObject({
    kind: z.literal('orbit'), ...cost, windup: positive, recover: positive, ttl: positive, tick: positive, inner: positive, radius: positive, hit: hitSchema,
  }),
  /** `hit` : dégâts par ombre récoltée. */
  /** Rentre dans sa carapace, puis éclate d'autant plus fort qu'elle a encaissé de coups. */
  z.strictObject({ kind: z.literal('shell'), ...cost, duration: positive, recover: positive, radius: positive, perHit: zeroUp, max: positive, hit: hitSchema }),
  /** Coup de sifflet : tout s'arrête autour, projectiles compris. */
  z.strictObject({ kind: z.literal('whistle'), ...cost, windup: positive, recover: positive, radius: positive, seconds: positive, hit: hitSchema }),
  z.strictObject({ kind: z.literal('reap'), ...cost, windup: positive, recover: positive, radius: positive, hit: hitSchema }),
]);
export const skillsSchema = z.record(z.string(), skillSchema);

const attackCommon = { triggerRange: positive, telegraph: zeroUp, recover: positive, cooldown: zeroUp };
export const DAMAGE_TYPES = ['physical', 'fire', 'cold', 'lightning', 'poison'] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];
const damageType = z.enum(DAMAGE_TYPES);
const damaging = { damage: positive, type: damageType };
export const slamSchema = z.strictObject({ kind: z.literal('slam'), ...attackCommon, ...damaging, radius: positive, offset: zeroUp });
export const attackSchema = z.discriminatedUnion('kind', [
  slamSchema,
  /** `count` tirs répartis sur l'angle `spread` : un seul par défaut. `sweep` : ils partent l'un après l'autre, en tant de secondes. */
  z.strictObject({ kind: z.literal('shoot'), ...attackCommon, ...damaging, keepDistance: zeroUp, speed: positive, range: positive, radius: positive, count: z.number().int().positive().optional(), spread: positive.optional(), sweep: positive.optional() }),
  /** Tir en cloche : tombe là où se trouvait le héros à l'annonce. `count` : les suivants tombent autour, annoncés à leur tour. */
  z.strictObject({ kind: z.literal('lob'), ...attackCommon, ...damaging, keepDistance: zeroUp, radius: positive, count: z.number().int().positive().optional(), spread: positive.optional() }),
  /** Bond sur la place du héros : `time` secondes en l'air, ou sous terre (`under`). `repeat` : bonds de suite en plus. */
  z.strictObject({ kind: z.literal('leap'), ...attackCommon, ...damaging, radius: positive, time: positive, under: z.boolean().optional(), repeat: z.number().int().positive().optional() }),
  z.strictObject({ kind: z.literal('charge'), ...attackCommon, ...damaging, length: positive, width: positive, speed: positive, crashStagger: positive, repeat: z.number().int().positive().optional() }),
  /** Une tour s'abat de tout son long devant elle. */
  z.strictObject({ kind: z.literal('timber'), ...attackCommon, ...damaging, length: positive, width: positive }),
  z.strictObject({ kind: z.literal('heal'), ...attackCommon, keepDistance: zeroUp, ratio }),
  /** Fait naître `count` monstres : `limit` vivants à la fois, `total` en tout. Ils ne rapportent rien. */
  /** Encourage sa meute autour de lui, pour `seconds`. */
  z.strictObject({ kind: z.literal('cheer'), ...attackCommon, radius: positive, seconds: positive }),
  z.strictObject({ kind: z.literal('summon'), ...attackCommon, keepDistance: zeroUp, monster: z.string(), count: z.number().int().positive(), limit: positive, total: positive }),
]);

export const monsterSchema = z.strictObject({
  role: z.enum(['essaim', 'tireur', 'chargeur', 'tank', 'soigneur', 'invocateur', 'meneur']),
  radius: positive,
  life: positive,
  armour: zeroUp,
  speed: positive,
  weight: positive,
  /** Seuls les coups lourds le font chanceler. */
  steadfast: z.boolean(),
  /** Planté là : il ne marche pas et rien ne le déplace. */
  rooted: z.boolean().optional(),
  loot: ratio,
  /** Vaincu, il se défait en monstres plus petits. */
  splits: z.strictObject({ kind: z.string(), count: z.number().int().positive() }).optional(),
  /** Vaincu, il éclate : une zone de danger annoncée. */
  bursts: slamSchema.optional(),
  /** Vaincu, il fond en une flaque qui rafraîchit comme l'ombre. */
  melts: z.strictObject({ radius: positive, seconds: positive }).optional(),
  xp: zeroUp,
  attack: attackSchema,
  /** Façon de se battre, la même à tous les niveaux (`core/manners.ts`). Les élites s'en passent. */
  manner: z.discriminatedUnion('kind', [
    /** Se grimpent dessus, puis s'abattent d'un bloc. */
    z.strictObject({ kind: z.literal('totem'), size: z.number().int().min(3), floor: positive, near: zeroUp, far: positive, gather: positive, every: positive, stun: positive, attack: attackSchema }),
    /** Roule sans s'arrêter, tourne mal (`turn` en radians par seconde) et grossit en `ripe` secondes, jusqu'à `swell` fois sa taille en plus. */
    z.strictObject({ kind: z.literal('roll'), speed: positive, turn: positive, ripe: positive, swell: positive }),
    /** Encercle, puis pince deux par deux, face à face, toutes les `beat` secondes ; ensuite toute la ronde souffle. */
    z.strictObject({ kind: z.literal('ring'), radius: positive, speed: positive, every: positive, pairs: z.number().int().positive(), beat: positive, rest: positive, attack: attackSchema }),
    /** Se cache dans sa coquille ; un coup l'envoie glisser. */
    z.strictObject({ kind: z.literal('shell'), within: positive, seconds: positive, guard: ratio, every: positive, kick: positive, time: positive }),
    /** Un coup lourd l'envoie rebondir. */
    z.strictObject({ kind: z.literal('balloon'), every: positive, kick: positive, time: positive }),
    /** Sa charge renverse les autres monstres : part de leur vie perdue. */
    z.strictObject({ kind: z.literal('bowl'), share: ratio, stun: positive }),
    /** N'avance que lorsqu'on ne le regarde pas, jusqu'à perdre patience. */
    z.strictObject({ kind: z.literal('statue'), speed: positive, cone: ratio, patience: positive }),
    /** Perd un morceau à `at` de sa vie : il en court plus vite. */
    z.strictObject({ kind: z.literal('shed'), at: ratio, monster: z.string(), speed: positive, quick: ratio }),
    /** En file derrière le premier, qui charge ; les autres suivent, toutes les `beat` secondes. */
    z.strictObject({ kind: z.literal('convoy'), speed: positive, turn: positive, gap: positive, beat: positive }),
    /** Se dédouble : `count` faux, qui disparaissent au premier coup ou après `seconds`. */
    z.strictObject({ kind: z.literal('decoys'), within: positive, count: z.number().int().positive(), seconds: positive, every: positive }),
    /** Reste `up` secondes à son trou, puis en change en passant sous terre. */
    z.strictObject({ kind: z.literal('mole'), up: positive, under: positive, near: positive, far: positive }),
    /** Vole en cercle autour du héros, puis se pose, essoufflée. */
    z.strictObject({ kind: z.literal('soar'), radius: positive, speed: positive, every: positive, land: positive }),
    /** Deux d'entre elles tendent un éclair, annoncé, qui dure `live` secondes. */
    z.strictObject({ kind: z.literal('arc'), reach: positive, every: positive, live: positive, width: positive, attack: slamSchema }),
    /** Une charge manquée le laisse sur le dos. */
    z.strictObject({ kind: z.literal('tumble'), seconds: positive }),
    /** Protégé de face, il se retourne lentement (`turn`) ; un coup lourd casse sa protection et le fâche. */
    z.strictObject({ kind: z.literal('wall'), guard: ratio, turn: positive, speed: positive }),
    /** Frappé, il sème : les graines tombent autour de lui, annoncées. */
    z.strictObject({ kind: z.literal('seeds'), every: positive, count: z.number().int().positive(), spread: positive, attack: slamSchema }),
    /** Vaincu, il éclate : le gaz blesse le héros, et ses copains d'une part de leur vie. */
    z.strictObject({ kind: z.literal('gas'), share: ratio, attack: slamSchema }),
    /** Se cache derrière un copain. */
    z.strictObject({ kind: z.literal('cover'), speed: positive }),
  ]).optional(),
  /** Seconde attaque : à partir de quel niveau, entre quelles distances, et toutes les combien de secondes. */
  second: z.strictObject({ level: z.number().int().positive(), near: zeroUp, far: positive, every: positive, attack: attackSchema }).optional(),
  /** Bondit en arrière quand le héros est plus près que `within`. */
  skittish: z.strictObject({ within: positive, push: positive, every: positive }).optional(),
});

const manoeuvre = { every: positive, telegraph: positive, damage: positive };
export const elitesSchema = z.strictObject({
  life: positive,
  damage: positive,
  scale: positive,
  /** Dégâts à infliger pour une rupture, en part de la vie maximale. */
  ruptureShare: ratio,
  ruptureSeconds: positive,
  modifiers: z.record(z.string(), z.strictObject({
    speed: z.number(), life: z.number(), armour: zeroUp, recover: z.number(), explosion: slamSchema.optional(),
    /** Niveau de zone à partir duquel il apparaît, élément de ses attaques, et sa manœuvre (`core/champions.ts`), toutes les `every` secondes. */
    level: positive.optional(), element: damageType.optional(),
    act: z.discriminatedUnion('kind', [
      /** Traits annoncés d'un coup, parcourus d'une traite, puis `winded` secondes à bout de souffle. */
      z.strictObject({ kind: z.literal('zigzag'), ...manoeuvre, legs: z.number().int().positive(), length: positive, width: positive, speed: positive, winded: positive }),
      /** Plaques qui arrêtent `guard` des dégâts ; `wear` : usure par petit coup. Toutes cassées, il est rompu ; elles repoussent après `every` secondes. */
      z.strictObject({ kind: z.literal('plates'), count: z.number().int().positive(), guard: ratio, wear: ratio, every: positive }),
      /** Bombes que l'on peut renvoyer : elles coûtent `share` de leur vie aux monstres. */
      z.strictObject({ kind: z.literal('bombs'), ...manoeuvre, count: z.number().int().positive(), radius: positive, share: ratio }),
      /** Un disque, puis l'anneau autour, `gap` secondes après. */
      z.strictObject({ kind: z.literal('rings'), ...manoeuvre, radius: positive, outer: positive, gap: z.number().min(0.6) }),
      /** Éclairs tendus jusqu'à ses voisins, pendant `live` secondes. */
      z.strictObject({ kind: z.literal('web'), ...manoeuvre, links: z.number().int().positive(), reach: positive, live: positive, width: positive }),
      /** Court en semant des flaques, une toutes les `step` secondes. */
      z.strictObject({ kind: z.literal('trail'), ...manoeuvre, seconds: positive, step: positive, radius: positive, speed: positive }),
    ]).optional(),
  })),
});

const TILES = /^[#.opCXS~]+$/;
const plans = z.array(z.array(z.string().regex(TILES))).min(1);
export const roomsSchema = z.strictObject({
  size: z.number().int().positive(),
  boss: z.array(z.string().regex(TILES)),
  /** `#` : haie, `~` : eau, que l'on ne traverse pas mais par-dessus laquelle on voit et on tire. */
  start: plans, exit: plans, chest: plans, normal: plans,
  /** Moitiés de grande salle, et chance qu'une zone en ait une. */
  halls: plans, hallChance: ratio,
}).refine((r) => [...r.start, ...r.exit, ...r.chest, ...r.normal, ...r.halls].every((t) => t.length === r.size && t.every((row) => row.length === r.size)), 'salle aux mauvaises dimensions');

/** Attaques de boss. Toutes passent par des zones de danger annoncées. */
const bossCommon = { telegraph: positive, recover: positive };
export const bossAttackSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('slam'), ...bossCommon, ...damaging, radius: positive, offset: zeroUp }),
  z.strictObject({ kind: z.literal('fan'), ...bossCommon, ...damaging, count: positive, spread: positive, speed: positive, range: positive, radius: positive }),
  z.strictObject({ kind: z.literal('charge'), ...bossCommon, ...damaging, length: positive, width: positive, speed: positive, repeat: positive, crashStagger: positive }),
  z.strictObject({ kind: z.literal('rain'), ...bossCommon, ...damaging, count: positive, radius: positive, interval: positive, spread: positive }),
  z.strictObject({ kind: z.literal('crown'), ...bossCommon, ...damaging, inner: positive, outer: positive, gap: positive }),
  /** Plonge sous terre (`telegraph`), poursuit le héros `travel` secondes au plus, puis jaillit sous ses pieds après `rise`. Près d'un rocher, il s'y cogne. */
  z.strictObject({ kind: z.literal('burrow'), ...bossCommon, ...damaging, speed: positive, travel: positive, rise: positive, radius: positive, repeat: positive, crashStagger: positive,
    /** Éclaboussures en couronne à la sortie, dans `count` directions tracées pendant `rise`. */
    splash: z.strictObject({ damage: positive, count: positive, speed: positive, range: positive, radius: positive }).optional() }),
  /** « Un, deux, trois, soleil ! » : après l'annonce, bouger pendant `hold` secondes est puni (tolérance de `grace` secondes). Sinon il reste bête `dazed` secondes. */
  z.strictObject({ kind: z.literal('statue'), ...bossCommon, ...damaging, radius: positive, hold: positive, grace: positive, dazed: positive }),
  /** Lance `count` bouées qui reviennent par le même couloir. `tangled` : il s'emmêle en les rattrapant. */
  z.strictObject({ kind: z.literal('boomerang'), ...bossCommon, ...damaging, count: positive, spread: zeroUp, length: positive, width: positive, speed: positive, tangled: zeroUp }),
  /** Tourbillon qui aspire (`pull` par seconde, jusqu'à `reach`) avant de se refermer. */
  z.strictObject({ kind: z.literal('whirl'), ...bossCommon, ...damaging, count: positive, radius: positive, reach: positive, pull: positive, distance: positive }),
  /** Failles qui partent du boss : `arms` branches sur l'angle `spread`, un éclat tous les `step`. Un rocher les arrête. */
  z.strictObject({ kind: z.literal('rift'), ...bossCommon, ...damaging, arms: positive, spread: zeroUp, length: positive, step: positive, radius: positive, interval: positive }),
  /** Tout s'effondre, sauf un refuge de rayon `inner` à `distance` du héros. `count` refuges se suivent. */
  z.strictObject({ kind: z.literal('shelter'), ...bossCommon, ...damaging, inner: positive, outer: positive, distance: positive, count: positive }),
  /** Souffle toute la salle, sauf derrière un rocher ou un mur. Il en reste étourdi `dazed` secondes. */
  z.strictObject({ kind: z.literal('sneeze'), ...bossCommon, ...damaging, radius: positive, dazed: positive }),
  /** Figure de patinage : `legs` traits enchaînés à travers le héros, tous tracés d'avance. Un rocher sur le trait la fait tomber. */
  z.strictObject({ kind: z.literal('skate'), ...bossCommon, ...damaging, legs: positive, length: positive, width: positive, speed: positive, crashStagger: positive }),
  /** Tourne sur elle-même `duration` secondes en semant des plumes sur `arms` bras (tours par seconde : `turn`), puis a le tournis. `flip` : change de sens au milieu. */
  z.strictObject({ kind: z.literal('spin'), ...bossCommon, ...damaging, arms: positive, turn: positive, duration: positive, every: positive, speed: positive, range: positive, radius: positive, dizzy: positive, flip: z.boolean() }),
  /** Toute la salle gèle, sauf sous un projecteur de rayon `inner`, qui se promène `hold` secondes. Le froid mord toutes les `every` secondes. */
  z.strictObject({ kind: z.literal('spotlight'), ...bossCommon, ...damaging, inner: positive, outer: positive, distance: positive, hold: positive, every: positive, speed: positive }),
  /** Roule dans sa coquille : `legs` traits tracés d'avance, qui rebondissent sur les murs. Un rocher sur le trait le renverse. */
  z.strictObject({ kind: z.literal('ricochet'), ...bossCommon, ...damaging, legs: positive, length: positive, width: positive, speed: positive, crashStagger: positive }),
  /** Toute la salle brûle, sauf à l'ombre. Il en reste ébloui `dazed` secondes, et le parasol qui a servi s'envole. */
  z.strictObject({ kind: z.literal('blaze'), ...bossCommon, ...damaging, radius: positive, dazed: positive }),
  z.strictObject({ kind: z.literal('summon'), ...bossCommon, monsters: z.array(z.string()), limit: positive }),
]);
export const bossSchema = z.strictObject({
  radius: positive, life: positive, armour: zeroUp, speed: positive, weight: positive, xp: positive, ruptureShare: ratio,
  /** Durée du changement de phase, pendant laquelle il est intouchable. */
  transition: positive,
  attacks: z.record(z.string(), bossAttackSchema),
  /** Une phase dure jusqu'à cette part de vie restante. */
  phases: z.array(z.strictObject({ until: ratio, pause: zeroUp, /** Part des dégâts qu'encaisse sa coquille, quand on le frappe dans le dos. */ shell: ratio.optional(), pattern: z.array(z.string()).min(1) })).min(1),
});

export const zoneSchema = z.strictObject({
  zonesPerBoss: z.number().int().positive(),
  main: z.number().int().min(3),
  side: z.number().int().min(1),
  levelLife: zeroUp,
  levelDamage: zeroUp,
  eliteChance: ratio,
  /** Au-delà du niveau `from`, tout s'accélère, par niveau : vie, force, vitesse et cadence des monstres (jamais la durée des annonces), élites, élites à deux pouvoirs, chance d'uniques. `steep` : part de vie qui croît au carré. `crowd` : niveaux où chaque meute gagne un monstre. `far` : au-delà de ce niveau, vie et force ne gagnent plus que cette part de leur valeur d'alors, par niveau. */
  heights: z.strictObject({ from: positive, life: zeroUp, steep: zeroUp, damage: zeroUp, speed: ratio, speedMax: ratio, haste: ratio, hasteMax: ratio, elite: ratio, eliteMax: ratio, pair: ratio, pairFrom: positive, pairMax: ratio, crowd: z.array(positive), luck: zeroUp, luckMax: z.number().min(1), far: z.strictObject({ from: positive, life: ratio, damage: ratio }) }),
  chestItems: z.number().int().positive(),
  /** Plaques de verglas : chance d'en avoir une par salle, et rayon. */
  ice: z.strictObject({ rooms: ratio, min: positive, max: positive }).optional(),
  /** Soleil : secondes en plein soleil avant le coup de chaud, et pour refroidir à l'ombre ; part de vie perdue par seconde, jamais sous `floor`. Parasols : chance par salle, et rayon de leur ombre. */
  sun: z.strictObject({ fill: positive, cool: positive, burn: ratio, floor: ratio, rooms: ratio, min: positive, max: positive }).optional(),
  packs: z.array(z.strictObject({ weight: positive, level: positive.optional(), monsters: z.array(z.string()).min(1) })).min(1),
  guards: z.array(z.string()).min(1),
});

/** Régions et boss traversés : `start` une fois, puis `loop` sans fin. */
const stretch = z.strictObject({ zone: z.string(), boss: z.string() });
export const routeSchema = z.strictObject({ start: z.array(stretch), loop: z.array(stretch).min(1) });
export type Stretch = z.infer<typeof stretch>;

export const STATS = [
  'life', 'lifeRegen', 'lifeOnKill', 'mana', 'manaRegen', 'armour', 'fireResist', 'coldResist', 'lightningResist', 'poisonResist', 'allResist', 'addedDamage', 'increasedDamage',
  'cold', 'lightning', 'poison', 'ailment', 'attackSpeed', 'critChance', 'critMultiplier', 'furyGain', 'area', 'cooldown', 'moveSpeed',
  'bleed', 'leech', 'execute', 'opener', 'eliteDamage', 'rupture', 'momentum', 'thorns', 'dodge', 'barrier', 'flaskPower', 'manaOnKill', 'manaCost', 'rollCooldown', 'xpGain', 'find',
] as const;
export type StatId = (typeof STATS)[number];
/** Statistiques exprimées en part (0,1 = 10 %). */
export const PERCENT: ReadonlySet<StatId> = new Set<StatId>(['fireResist', 'coldResist', 'lightningResist', 'poisonResist', 'allResist', 'cold', 'lightning', 'poison', 'ailment', 'increasedDamage', 'attackSpeed', 'critChance', 'critMultiplier', 'furyGain', 'area', 'cooldown', 'moveSpeed',
  'bleed', 'leech', 'execute', 'opener', 'eliteDamage', 'rupture', 'momentum', 'dodge', 'flaskPower', 'manaCost', 'rollCooldown', 'xpGain', 'find']);

export const ITEM_TYPES = ['arme', 'second', 'casque', 'torse', 'gants', 'bottes', 'ceinture', 'amulette', 'anneau'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];
const stat = z.enum(STATS);
const itemType = z.enum(ITEM_TYPES);
const range = { min: positive, max: positive };
export const basesSchema = z.record(z.string(), z.strictObject({
  slot: itemType, class: z.string().optional(), level: positive, implicit: z.strictObject({ stat, ...range }),
}));
export const affixesSchema = z.record(z.string(), z.strictObject({
  stat, side: z.enum(['prefix', 'suffix']), slots: z.array(itemType).min(1),
  tiers: z.array(z.strictObject({ level: positive, ...range })).min(1),
}));

export const MATERIALS = ['epluchure', 'seve', 'noyau'] as const;
export type Material = (typeof MATERIALS)[number];
const price = z.partialRecord(z.enum(MATERIALS), z.number().int().positive());
export type Cost = z.infer<typeof price>;
/** Prix de l'établi, matériaux rendus et trouvés. */
export const craftingSchema = z.strictObject({
  ennoble: z.strictObject({ normal: price, magic: price }),
  add: z.strictObject({ magic: price, rare: price }),
  reroll: price,
  /** Surcoût de chaque relance déjà faite sur le même objet. */
  rerollGrowth: ratio,
  hone: z.strictObject({ tier: price, perfect: price }),
  salvage: z.strictObject({ normal: price, magic: price, rare: price, set: price, unique: price }),
  drops: z.strictObject({ ordinary: z.strictObject({ material: z.enum(MATERIALS), chance: ratio }), elite: price, boss: price }),
});

/** Règles que changent les objets uniques. Le code de chacune est dans `core/world.ts`. */
export const POWERS = [
  'splitWave', 'finisherBlast', 'dodgeFury', 'shoutReset', 'furyHold', 'dashReset', 'rollBlast', 'spinPull', 'bloodMagic', 'waveReturn', 'corpseBlast',
  'wordRefund', 'dashGuard', 'firstCrit', 'barkBlast', 'critHaste', 'rollStun', 'flaskFury', 'ruptureReset', 'leapTwice',
  'fifthVolley', 'trapRearm', 'chainMore', 'stormFollow',
  'pierceMore', 'vaultTrap', 'rainAim', 'fullTriple', 'killChain', 'volleyReset',
  'boltPuddle', 'puddleHeal', 'creatureGuard', 'chainMana', 'siphonBurst', 'pageCreature', 'parapheKeep', 'runeRipen', 'killRune', 'inkRest',
  'frostBurst', 'arcMore', 'plague',
  'rollSlide', 'snowKill', 'flaskFreeze', 'avalanche', 'heavyFrost', 'trapFrost', 'puddleFrost', 'encore', 'sunray',
  'tipDouble', 'reapMana', 'veilGuard', 'scytheTwice', 'graspAll', 'stepVeil', 'shadeMore', 'danceLonger', 'hourReap', 'dodgeShade', 'reapFrost', 'catchWave',
  'brolly', 'clap', 'beachBall', 'dashGeyser', 'palm', 'octopus', 'whistle',
] as const;
export type Power = (typeof POWERS)[number];
export const uniquesSchema = z.record(z.string(), z.strictObject({
  base: z.string(), power: z.enum(POWERS), class: z.string().optional(),
  /** Région, et boss, où il se trouve. Sans rien : partout. */
  from: z.string().optional(), boss: z.string().optional(),
  mods: z.array(z.strictObject({ stat, min: z.number(), max: z.number() })),
}));

const mod = z.strictObject({ stat, value: z.number() });
/** Panoplies : un bonus à deux pièces, une règle changée à quatre. */
export const SET_POWERS = ['bloom', 'zenith', 'harvest', 'ice', 'sneeze', 'tide'] as const;
export type SetPower = (typeof SET_POWERS)[number];
export const setsSchema = z.record(z.string(), z.strictObject({
  two: z.array(mod).min(1), four: z.enum(SET_POWERS), from: z.string().optional(),
  pieces: z.record(z.string(), z.strictObject({ base: z.string(), mods: z.array(z.strictObject({ stat, min: z.number(), max: z.number() })) })),
}));

/** Spécialisations de classe : une au choix, chaque trait s'ouvre à son niveau. */
export const TRAITS = ['unleash', 'unleashKills', 'fissures', 'fissureGrip', 'windrun', 'rollVolley', 'trapShot', 'trapMark', 'runeTrail', 'chainFinish', 'inkPack', 'inkBurst', 'soulBurst', 'doubleReap', 'nightTwin', 'twinThrow'] as const;
export type Trait = (typeof TRAITS)[number];
export const specializationsSchema = z.record(z.string(), z.strictObject({
  class: z.string(),
  traits: z.array(z.strictObject({ level: z.number().int().positive(), power: z.enum(TRAITS) })).min(1),
}));

/** Nœuds clés : chacun donne un avantage fort et un vrai défaut. */
export const KEYSTONES = ['gosier', 'main_sure', 'coeur_nu', 'colere_noire', 'dernier_souffle', 'pied_leger', 'racines', 'esprit_avant'] as const;
export type Keystone = (typeof KEYSTONES)[number];
export const passivesSchema = z.strictObject({
  starts: z.record(z.string(), z.string()),
  keystones: z.array(z.enum(KEYSTONES)),
  sectors: z.array(z.strictObject({
    id: z.string(), small: z.array(mod).min(1), notable: z.strictObject({ id: z.string(), mods: z.array(mod) }),
    clusters: z.array(z.strictObject({ id: z.string(), small: mod, mods: z.array(mod), keystone: z.enum(KEYSTONES).optional() })),
  })),
});

/** Effets d'une gemme de soutien. Les parts s'ajoutent à 1 : -0,15 = 15 % de moins. */
export const supportSchema = z.strictObject({
  kinds: z.array(z.enum(['combo', 'strike', 'dash', 'spin', 'wave', 'shout', 'leap', 'shot', 'trap', 'vault', 'storm', 'rune', 'summon', 'blot', 'scythe', 'grasp', 'fade', 'orbit', 'reap', 'shell', 'whistle'])).min(1),
  damage: z.number().optional(), area: z.number().optional(), speed: z.number().optional(), cooldown: z.number().optional(),
  mana: z.number().optional(), fury: z.number().optional(), furyGain: z.number().optional(), rupture: z.number().optional(),
  leech: z.number().optional(), echo: z.number().optional(), deathBlast: z.number().optional(), multi: z.number().int().optional(), bounces: z.number().int().optional(),
  /** Part des dégâts ajoutée dans cet élément. */
  cold: ratio.optional(), lightning: ratio.optional(), poison: ratio.optional(),
});

export type HeroDef = z.infer<typeof heroSchema>;

/** Petits pouvoirs, gagnés avec les étincelles. Ils servent avec tous les styles. */
export const MINORS = ['riposte', 'quilles', 'foulee', 'renvoi', 'reflexe', 'pas_encore'] as const;
export type Minor = (typeof MINORS)[number];
const some = z.number().int().positive();
export const powersSchema = z.strictObject({
  /** L'aventurier sans pouvoir : une attaque, rien d'autre. Un emplacement vide s'écrit "". */
  hero: heroSchema.extend({ skills: z.array(z.string()).min(1) }),
  /** Classe dont il partage l'arbre, les armes et le butin tant qu'il n'a pas de style. */
  kin: z.string(),
  sparks: z.strictObject({ enemy: some, elite: some }),
  /** Ce que donne chaque boss, une fois : un style et ses premières compétences, ou un pouvoir commun à tous. */
  majors: z.array(z.union([
    z.strictObject({ boss: z.string(), style: z.string(), gift: z.array(z.string()).min(2) }),
    z.strictObject({ boss: z.string(), skill: z.string() }),
  ])),
  /** Étincelles pour la première compétence apprise dans un style, et supplément à chaque suivante. */
  skillCost: z.strictObject({ first: some, step: zeroUp }),
  minors: z.array(z.strictObject({ id: z.enum(MINORS), cost: some })),
  tuning: z.strictObject({
    riposte: z.strictObject({ window: positive, radius: positive, damage: positive, knockback: positive, stagger: positive }),
    quilles: z.strictObject({ seconds: positive, damage: positive, knockback: positive, stagger: positive }),
    renvoi: z.strictObject({ reach: positive, window: positive, rest: positive, damage: positive, speed: positive }),
    reflexe: z.strictObject({ seconds: positive, slow: ratio, rest: positive }),
    pas_encore: z.strictObject({ life: ratio, invulnerable: positive, radius: positive, damage: positive }),
  }),
});
export type PowersDef = z.infer<typeof powersSchema>;
export type HitDef = z.infer<typeof hitSchema>;
export type SwingDef = z.infer<typeof swingSchema>;
export type SkillDef = z.infer<typeof skillSchema>;
export type MonsterDef = z.infer<typeof monsterSchema>;
export type AttackDef = z.infer<typeof attackSchema>;
export type SlamDef = z.infer<typeof slamSchema>;
export type ElitesDef = z.infer<typeof elitesSchema>;
const gadget = { from: z.number().int().positive(), telegraph: z.number().min(0.6), damage: positive, share: ratio, stun: positive };
/** Pièges du terrain. `share` : part de leur vie que perdent les monstres pris dedans. */
const jumpSchemaOf = { time: positive, height: positive, reach: positive, ahead: positive, tolerance: positive, rest: positive, rock: z.number().nonnegative() };
export type JumpDef = z.infer<z.ZodObject<typeof jumpSchemaOf>>;
/** Saut : durée, hauteur dessinée, distance maximale, écart d'angle toléré, taille des rochers franchissables ; et les murets des salles. */
export const jumpSchema = z.strictObject({
  hero: z.strictObject(jumpSchemaOf),
  enemies: z.strictObject({ ...jumpSchemaOf, sight: positive, calm: positive }),
  fences: z.strictObject({ rooms: z.number().min(0).max(1), tries: z.number().int().positive(), most: z.number().int().positive(), short: z.number().int().positive(), long: z.number().int().positive(), clear: positive }),
});

export const gadgetsSchema = z.strictObject({
  rooms: ratio,
  kinds: z.strictObject({
    claque: z.strictObject({ ...gadget, count: z.number().int().positive(), reach: positive, radius: positive, rest: positive }),
    jets: z.strictObject({ ...gadget, count: z.number().int().positive(), every: positive, radius: positive }),
    rouleau: z.strictObject({ ...gadget, every: positive, length: positive, width: positive, speed: positive }),
  }),
});
export type GadgetsDef = z.infer<typeof gadgetsSchema>;
export type RoomsDef = z.infer<typeof roomsSchema>;
export type BossDef = z.infer<typeof bossSchema>;
export type BossAttack = z.infer<typeof bossAttackSchema>;
export type PassivesDef = z.infer<typeof passivesSchema>;
export type SupportDef = z.infer<typeof supportSchema>;
export type ZoneDef = z.infer<typeof zoneSchema>;

/**
 * Renvoie la liste des attaques qui violent la règle d'équité. `scale` majore les dégâts :
 * les élites et les niveaux de zone doivent respecter la règle aussi.
 */
export function fairnessViolations(monsters: Record<string, { attack: AttackDef }>, heroLife: number, scale = 1): string[] {
  const out: string[] = [];
  for (const [id, { attack }] of Object.entries(monsters)) {
    if (attack.kind === 'heal' || attack.kind === 'summon' || attack.kind === 'cheer') continue;
    const share = (attack.damage * scale) / heroLife;
    if (share > FAIRNESS.telegraphAbove && attack.telegraph < FAIRNESS.minTelegraph) {
      out.push(`${id} : un coup lourd doit être annoncé au moins ${FAIRNESS.minTelegraph} s`);
    } else if (attack.telegraph === 0 && share > FAIRNESS.maxUntelegraphed) {
      out.push(`${id} : un coup non annoncé dépasse ${FAIRNESS.maxUntelegraphed * 100} % de la vie`);
    }
  }
  return out;
}

/** Ce qui attend dans une salle ordinaire, à la place d'une meute endormie. */
export const SCENES = ['ronde', 'embuscade', 'tambour', 'chamaillerie', 'nid', 'barrage'] as const;
export type SceneKind = (typeof SCENES)[number];
const opens = z.strictObject({ from: z.number().int().positive() });
export const scenesSchema = z.strictObject({
  from: z.number().int().positive(),
  /** Part des salles qui gardent une meute endormie. */
  rest: ratio,
  /** Niveau où chacune apparaît. Un nid n'existe que dans les régions nommées. */
  kinds: z.strictObject({ ronde: opens, embuscade: opens, tambour: opens, chamaillerie: opens, nid: opens.extend({ monsters: z.record(z.string(), z.string()) }), barrage: opens }),
  /** Allure et écart des marcheurs, distances où ils voient devant eux et entendent derrière, ouverture du regard (cosinus), secondes d'hésitation avant d'attaquer ; s'ils sont surpris, étourdissement et dégâts en plus tant qu'il dure. */
  ronde: z.strictObject({ pace: positive, gap: positive, sight: positive, hear: positive, cone: ratio, doubt: positive, stun: positive, dazed: ratio }),
  /** Rayons du cercle, distance au panier ou à une cachette qui les fait bondir, temps pour en sortir et retard de la seconde moitié, chance d'un tas vide par salle, fioles rendues par le panier. */
  embuscade: z.strictObject({ near: positive, far: positive, trigger: positive, step: positive, rise: positive, late: positive, stun: positive, heaps: ratio, flask: positive }),
  /** Vitesse gagnée et dégâts épargnés par la meute encouragée. */
  tambour: z.strictObject({ monster: z.string(), speed: positive, guard: ratio, stun: positive }),
  /** Monstres en plus, distances où la dispute commence et où elle s'arrête, part de vie perdue à chaque coup, et ce qu'ils gardent. */
  chamaillerie: z.strictObject({ more: z.number().int().positive(), watch: positive, sight: positive, every: positive, bite: ratio, floor: ratio, elite: ratio }),
  nid: z.strictObject({ fewer: z.number().int().positive(), stun: positive }),
  /** Pas à faire dans la salle (en cases), monstres en plus par vague, pause entre deux, temps pour se relever. */
  barrage: z.strictObject({ inset: positive, more: z.number().int().positive(), rest: positive, land: positive }),
});

/** Événements des zones. `kinds` : poids de chacun ; `second` : chance d'un deuxième à partir de ce niveau. */
const count = z.number().int().positive();
const prize = z.strictObject({ items: count, rare: count, gem: ratio, materials: price });
/** Cadeau qui peut ne contenir aucun objet. */
const gift = prize.extend({ items: z.number().int().min(0), rare: z.number().int().min(0) });
const hideout = { from: z.number().int().positive(), weight: positive };
/** Salles cachées et énigmes. `hits` : coups pour fendre la haie. `rounds` : longueur de chaque mélodie. */
export const secretsSchema = z.strictObject({
  rooms: ratio, hits: z.number().int().positive(), size: z.number().int().min(5).max(11),
  kinds: z.strictObject({
    tresor: z.strictObject({ ...hideout, prize }),
    source: z.strictObject({ ...hideout, reach: positive, more: ratio, seconds: positive, prize: gift }),
    magot: z.strictObject(hideout),
    gouter: z.strictObject({ ...hideout, guests: z.number().int().positive(), reach: positive, wait: positive, prize }),
    vitrine: z.strictObject({ ...hideout, spread: positive, unique: ratio, set: ratio }),
    bibliotheque: z.strictObject({ ...hideout, reach: positive, xp: ratio, prize: gift }),
    pinata: z.strictObject({ ...hideout, seconds: positive, goal: z.number().int().positive(), each: price, prize }),
  }),
  riddles: z.strictObject({
    chance: ratio,
    carillon: z.strictObject({ from: z.number().int().positive(), gap: positive, reach: positive, leave: positive, rounds: z.array(z.number().int().positive()).min(1), note: positive, prize }),
    intrus: z.strictObject({ from: z.number().int().positive(), count: z.number().int().min(3), gap: positive, shy: positive, tries: z.number().int().positive(), guards: z.number().int().positive(), prize }),
    // Une énigme propre à chaque région.
    bonneteau: z.strictObject({ from: z.number().int().positive(), region: z.string(), gap: positive, reach: positive, leave: positive, show: positive, rounds: z.array(z.strictObject({ swaps: z.number().int().positive(), time: positive })).min(1), prize }),
    lanternes: z.strictObject({ from: z.number().int().positive(), region: z.string(), count: z.number().int().min(3), gap: positive, prize }),
    paires: z.strictObject({ from: z.number().int().positive(), region: z.string(), gap: positive, show: positive, pinch: z.number().int().positive(), guard: z.string(), prize }),
  }),
});
export const eventsSchema = z.strictObject({
  from: count,
  kinds: z.strictObject({ altar: positive, golden: positive, treasure: positive }),
  /** Tirage propre à une région, à la place de `kinds`. */
  regions: z.record(z.string(), z.partialRecord(z.enum(['altar', 'golden', 'treasure', 'ball', 'camp', 'race', 'cart', 'volley', 'hunt']), positive)),
  second: z.strictObject({ from: count, chance: ratio }),
  /** Portée, durée de l'appui qui accepte, distance sans monstre exigée. */
  altar: z.strictObject({ reach: positive, hold: positive, calm: positive, wagers: z.strictObject({
    /** Des vagues à vaincre. */
    horde: z.strictObject({ weight: positive, waves: count, rest: positive, items: count, rare: count, gem: ratio, materials: price }),
    /** Fioles vidées, un champion seul. */
    duel: z.strictObject({ weight: positive, from: count, items: count, unique: ratio, set: ratio, gem: ratio, materials: price }),
    /** Jusqu'à la fin de la zone : coups reçus et donnés, chance de trouver mieux. */
    verre: z.strictObject({ weight: positive, taken: ratio, dealt: ratio, find: ratio, luck: z.number().min(1) }),
    /** Des épluchures contre un objet, ou rien. */
    epluchures: z.strictObject({ weight: positive, price, tries: count, nothing: ratio, unique: ratio, set: ratio }),
  }) }),
  golden: z.strictObject({ life: positive, pairFrom: count, bonus: ratio, unique: ratio, set: ratio }),
  /** Secondes avant de disparaître, course et souffle, sommes semées quand on le frappe. */
  treasure: z.strictObject({ seconds: positive, run: positive, breath: positive, spills: count, spillItem: ratio, spill: price, items: count, seeds: count }),
  /** Neiges. Boule : tailles, vitesses données par un coup, chocs avant de céder. Feu : secondes à tenir et pour s'éteindre, part rendue par un monstre, rayons de chaleur. Course : allure du pingouin par rapport au pas du héros, longueur du tracé. */
  winter: z.strictObject({
    ball: z.strictObject({ radius: positive, grown: positive, growth: positive, light: positive, heavy: positive, drag: positive, roll: positive, crash: positive, cracks: count, damage: positive, bonus: count, blast: z.strictObject({ radius: positive, damage: positive }), prize }),
    camp: z.strictObject({ seconds: positive, burn: positive, kill: ratio, small: positive, large: positive, regen: ratio, every: positive, last: positive, crowd: count, pack: count, more: count, kinds: z.array(z.string()).min(1), prize }),
    race: z.strictObject({ count: positive, pen: positive, pace: positive, near: positive, far: positive, finish: positive, dizzy: positive, wary: positive, tries: count, prize }),
  }),
  /** Plage. Chariot : secondes avant que tout fonde, fonte quand on le lèche, distance d'escorte, embuscades selon la part du trajet. Volley : demi-longueur et demi-largeur du terrain, instants où frapper, durées de vol, allure de l'otarie. Détecteur : secondes de piles, secondes rendues par trouvaille, portée du signal. */
  summer: z.strictObject({
    cart: z.strictObject({ speed: positive, melt: positive, greed: positive, lick: positive, escort: positive, ambushes: z.array(ratio).min(1), pack: count, more: count, kinds: z.array(z.string()).min(1), near: positive, far: positive, prize }),
    volley: z.strictObject({ length: positive, width: positive, count: positive, points: count, tries: count, arm: positive, window: positive, perfect: positive, late: positive, miss: positive, soft: positive, smash: positive, slow: positive, quicken: positive, fastest: positive, rest: positive,
      seal: z.strictObject({ speed: positive, keen: positive, tire: ratio, react: positive, reach: positive }), prize }),
    hunt: z.strictObject({ seconds: positive, more: positive, near: positive, far: positive, range: positive, reach: positive, pack: count, crowd: count, guard: z.string(), first: price, prize }),
  }),
});

/** Partition : suites d'accords et mélodies, mesure par mesure. Lue par `core/score.ts`. */
export const scoreSchema = z.object({
  bpm: z.number().min(40).max(220),
  swing: z.number().min(0).max(0.33),
  form: z.array(z.string()).min(1),
  parts: z.record(z.string(), z.object({ chords: z.array(z.string()).min(1), melody: z.array(z.string()) }).refine((p) => p.chords.length === p.melody.length, 'Autant de mesures de mélodie que d\'accords')),
});
export type Score = z.infer<typeof scoreSchema>;

/** Refuge : prix des bâtiments, étal de la forge, breuvages et route risquée. Les listes vont du niveau 0 au niveau 3. */
const byLevel = <S extends z.ZodType>(s: S) => z.array(s).length(4);
export const villageSchema = z.strictObject({
  costs: z.strictObject({ forge: z.array(price).length(3), jardin: z.array(price).length(3), tour: z.array(price).length(3) }),
  stock: byLevel(z.array(z.enum(['magic', 'rare', 'special']))),
  prices: z.strictObject({ normal: price, magic: price, rare: price, set: price, unique: price }),
  brewPrice: price,
  brewSlots: byLevel(z.number().int().min(0)),
  flaskCharges: byLevel(z.number().int().min(0)),
  brews: z.record(z.string(), z.strictObject({ level: z.number().int().min(1).max(3), stat: z.enum(STATS), value: z.number(), perLevel: z.number() })),
  risk: z.strictObject({ eliteChance: ratio, modifiers: z.number().int().positive(), eliteItems: z.number().int(), chestItems: z.number().int() }),
  /** Vie du refuge : villageois présents dès le début, secondes avant le premier événement puis entre deux, et prix du navet voleur. */
  life: z.strictObject({ start: z.number().int().positive(), first: z.number().positive(), every: z.tuple([z.number().positive(), z.number().positive()]), thief: price }),
  map: z.array(z.string()),
});

/** Montures : part de vitesse par rareté, attente après une chute, ce qui fait descendre, et d'où vient chacune (chances de 0 à 1). */
export const MOUNT_RARITIES = ['commune', 'rare', 'epique', 'legendaire'] as const;
export const mountsSchema = z.strictObject({
  speed: z.record(z.enum(MOUNT_RARITIES), z.number().positive()),
  rest: z.number().nonnegative(),
  dismount: z.strictObject({ attack: z.boolean(), hurt: z.boolean(), indoors: z.boolean() }),
  list: z.record(z.string(), z.strictObject({
    rarity: z.enum(MOUNT_RARITIES),
    from: z.strictObject({ quest: z.string().optional(), step: z.number().int().positive().optional(), chest: ratio.optional(), elite: ratio.optional(), boss: z.string().optional() }),
  })),
});

/** Cosmétiques : rareté, et d'où vient chacun (chances de 0 à 1). `type` : style de combat dont l'arme prend cette apparence. */
const origin = z.strictObject({ start: z.boolean().optional(), quest: z.string().optional(), step: z.number().int().positive().optional(), enemy: ratio.optional(), elite: ratio.optional(), chest: ratio.optional(), boss: z.string().optional(), chance: ratio.optional() });
export const cosmeticsSchema = z.strictObject({
  outfits: z.record(z.string(), z.strictObject({ rarity: z.enum(MOUNT_RARITIES), from: origin })),
  weapons: z.record(z.string(), z.strictObject({ type: z.string(), rarity: z.enum(MOUNT_RARITIES), from: origin })),
});

/** Quêtes du refuge. Chaque villageois a les siennes, dans l'ordre ; ensuite il demande des services (`favours`), à répéter. */
export const GOALS = ['kill', 'elite', 'boss', 'chest', 'clean', 'find'] as const;
const task = { goal: z.enum(GOALS), what: z.string().optional(), count: z.number().int().positive(), /** Région où ça se passe. */ region: z.string().optional() };
const questSchema = z.strictObject({
  ...task, level: z.number().int().positive().optional(), cost: price, seeds: z.number().int().min(0), gem: z.boolean().optional(),
  /** Ce que la quête ajoute au refuge. */
  adds: z.string().optional(),
  /** Bonus qui dure toujours. */
  gift: z.strictObject({ stat: z.enum(STATS), value: z.number() }).optional(),
});
export type QuestDef = z.infer<typeof questSchema>;
export const questsSchema = z.strictObject({
  active: z.number().int().positive(),
  folk: z.record(z.string(), z.array(questSchema).min(1)),
  /** Villageois venus d'une autre région : ils arrivent quand la route y mène. */
  visitors: z.record(z.string(), z.string()),
  favours: z.array(z.strictObject(task)).min(1),
  favour: z.strictObject({ cost: price, seeds: z.number().int().min(0) }),
});
