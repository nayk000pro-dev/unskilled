import type { Jump } from './jump';
import type { Off, Refusal } from './mounts';
import type { Way } from './manners';
import type { Treasure } from './events';
import type { AttackDef, BossDef, Cost, DamageType, HitDef, MonsterDef, Minor } from '../data/schemas';
import type { Ailments, Element } from './elements';
import type { Item, Rarity } from './items';

export interface Commands {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  /** Premier emplacement de compétence. */
  attack: boolean;
  /** Emplacements suivants. */
  slots: readonly boolean[];
  roll: boolean;
  jump: boolean;
  /** Monter ou descendre. */
  mount: boolean;
  lifeFlask: boolean;
  manaFlask: boolean;
}

export const IDLE: Commands = {
  moveX: 0, moveY: 0, aimX: 1, aimY: 0,
  attack: false, slots: [], roll: false, jump: false, mount: false, lifeFlask: false, manaFlask: false,
};

export type AttackPhase = 'windup' | 'active' | 'recover';

/** Compétence en cours d'exécution. */
export interface Action {
  skill: string;
  slot: number;
  step: number;
  phase: AttackPhase;
  t: number;
  angle: number;
  hit: Set<number>;
  /** Point de départ et d'arrivée des bonds. */
  fromX: number; fromY: number; toX: number; toY: number;
  /** Fureur consommée au lancement. */
  spent: number;
  /** Lancée avec la jauge pleine. */
  full: boolean;
}

export interface Hero {
  x: number; y: number; px: number; py: number;
  aim: number;
  life: number; mana: number; fury: number;
  moving: boolean;
  attack: Action | null;
  nextStep: number;
  comboTimer: number;
  buffer: { slot: number; t: number } | null;
  rollBuffer: number;
  roll: { t: number; dx: number; dy: number } | null;
  jump: Jump | null;
  jumpBuffer: number;
  jumpRest: number;
  /** Monture sous le héros, ou null à pied, et secondes avant de pouvoir remonter après une chute. */
  riding: string | null; saddleRest: number;
  rollCooldown: number;
  invulnerable: number;
  cooldowns: Record<string, number>;
  /** Dégâts « davantage » temporaires. */
  buff: { more: number; t: number } | null;
  /** Temps restant du Déchaînement (spécialisation Ouragan). */
  unleashed: number;
  lifeCharges: number;
  manaCharges: number;
  /** Effets subis : ralenti, électrocuté (temps restants), poison restant et sa durée. */
  chilled: number; shocked: number; poison: number; poisoned: number;
  /** Bouclier restant, et secondes depuis le dernier coup reçu. */
  barrier: number; calm: number;
  /** Élan d'après roulade (temps restant). Soleil de la panoplie d'été (secondes sans blessure). Critiques engrangés de celle d'automne. */
  momentum: number; sun: number; sheaves: number;
  /** Panoplie du rhume : envie d'éternuer (coups), et soulagement restant. Glissade de la Luge (temps restant). */
  tickle: number; tickled: number; relief: number; sled: number; /** Attente avant le prochain « Bis ! » des patins. */ encore: number;
  /** Vitesse acquise sur le verglas. */
  slideX: number; slideY: number;
  /** Plage : chaleur de 0 à 1, assez haute pour qu'on savoure l'ombre, et attente du prochain rayon du Cœur de l'Été. */
  heat: number; sweaty: boolean; ray: number;
  dead: boolean;
}

export type EnemyState = 'sleep' | 'approach' | 'windup' | 'active' | 'recover' | 'stagger' | 'broken';

/** Une élite : ses pouvoirs, sa jauge de rupture, et la manœuvre en cours. */
export interface Champion {
  mods: string[]; rupture: number; ruptureMax: number;
  /** Pouvoir suivant, quand il en a plusieurs. */
  turn?: number;
  /** Traits à parcourir, celui en cours, l'attaque à reprendre ensuite et le dernier trait qui a touché. */
  dash?: { path: { x: number; y: number }[]; from: { x: number; y: number }; leg: number; main: AttackDef; hit: number } | undefined;
  trail?: { left: number; next: number; speed: number; step: number; radius: number; telegraph: number; damage: number; type: DamageType } | undefined;
  /** Plaques restantes, et temps avant qu'elles repoussent. */
  plates?: number | undefined;
  regrow?: number | undefined;
}

/** Bombe d'une élite. `air` : encore en vol. `sent` : renvoyée par le héros. */
export interface Bomb { id: number; x: number; y: number; px: number; py: number; toX: number; toY: number; air: number; t: number; telegraph: number; vx: number; vy: number; radius: number; damage: number; share: number; sent: boolean; pushed: number }

export interface Enemy {
  id: number;
  kind: string;
  def: MonsterDef;
  x: number; y: number; px: number; py: number;
  homeX: number; homeY: number;
  vx: number; vy: number;
  life: number;
  state: EnemyState;
  t: number;
  cooldown: number;
  targetX: number; targetY: number;
  /** Direction figée des tirs et des charges. */
  angle: number;
  healTarget: Enemy | null;
  struck: boolean;
  alive: boolean;
  pack: number;
  /** Temps restant de la marque des pièges (Braconnière) : dégâts reçus augmentés. */
  marked: number;
  /** Ombres de la Faucheuse : combien, et temps restant. */
  shade?: { n: number; t: number };
  /** Froid, foudre et poison. */
  ail: Ailments;
  /** Temps avant la prochaine manœuvre d'une élite. */
  pulse: number;
  /** Jauge de rupture des élites et des boss. */
  elite: Champion | null;
  boss: BossState | null;
  /** Meute dorée : plus solide, chacun lâche un objet. */
  golden?: boolean;
  /** Navet cousu d'or, qui s'enfuit. */
  treasure?: Treasure;
  /** Invité du goûter caché : il ne fait pas attention au héros tant qu'on ne le frappe pas. */
  guest?: true;
  /** Né d'un invocateur : il ne rapporte rien. Et, pour l'invocateur, nombre de naissances. */
  mother?: number;
  brood?: number;
  /** Attaque de base et seconde attaque (`def.attack` est celle en cours), attente avant la prochaine seconde attaque, coups de suite restants, attente avant un saut en arrière. */
  moves?: { main: AttackDef; second: AttackDef; wait: number };
  again?: number;
  hop?: number;
  /** Façon de se battre en cours. */
  way?: Way;
  /** Tapi sous un tas, en embuscade. */
  hidden?: boolean;
  /** Surpris : temps restant pendant lequel il encaisse plus. */
  dazed?: number;
  /** Encouragé par un tambour : temps restant. */
  cheered?: number;
  /** Il contourne une haie : il se fait assez mince pour un passage d'une case. */
  slim?: boolean;
  /** Il saute un muret. Et l'attente avant le suivant. */
  vault?: Jump;
  vaultRest?: number;
}

/** Ce qu'un boss a de plus qu'un monstre : ses phases et son enchaînement d'attaques. */
export interface BossState {
  def: BossDef;
  phase: number;
  /** Place dans l'enchaînement de la phase. */
  step: number;
  attack: string | null;
  pause: number;
  /** Temps restant du changement de phase. Le boss est alors intouchable. */
  transition: number;
  /** Sous terre : rien ne le touche, il ne touche rien. */
  buried: boolean;
  /** Charges ou plongées restantes de la série. */
  charges: number;
  /** Bouées lancées, à l'aller puis au retour. */
  buoys: Buoy[];
  /** Directions figées des tirs. */
  lanes: number[];
  /** Durée de l'annonce en cours. */
  telegraph: number;
  /** Figure de patinage : points restants, le premier étant le prochain. `trip` : elle finit contre un rocher. */
  path: { x: number; y: number }[];
  trip: boolean;
  /** Direction de sa tête : sa coquille couvre le côté opposé. */
  face: number;
  /** Pirouette : temps avant la prochaine salve de plumes. */
  tick: number;
}

/** Bouée lancée : `d` compte la distance depuis son point de départ. */
export interface Buoy { fromX: number; fromY: number; x: number; y: number; angle: number; d: number; home: boolean }

export interface Projectile {
  active: boolean;
  owner: 'hero' | 'enemy' | 'decor';
  x: number; y: number; px: number; py: number;
  vx: number; vy: number;
  ttl: number;
  radius: number;
  damage: number;
  type: DamageType;
  hit: HitDef | null;
  skill: string;
  /** Déjà revenu vers le héros (Anneau Boomerang). */
  back: boolean;
  bounces: number;
  /** Ricochets restants d'une flèche perdue (Arc-en-Palmier). */
  skips: number;
  /** Ennemis encore traversés, puis sauts restants vers un autre ennemi. */
  pierce: number;
  chain: number;
  /** Lâchée par la roulade du Courant d'Air. */
  rolled: boolean;
  /** Trait de Plume passé dans une flaque. */
  charged: boolean;
  /** Combo ouvert par une Rature. */
  combo?: Combo | undefined;
  seen: Set<number>;
}

/** Zone de danger au sol. Elle n'apparaît que pendant son annonce, une fois `t` descendu sous `telegraph`. */
export interface Hazard {
  x: number; y: number;
  t: number;
  telegraph: number;
  radius: number;
  /** Rayon du centre sûr : 0 pour un disque plein. */
  inner: number;
  /** Souffle : un rocher ou un mur entre le centre et le héros le protège. */
  screened?: boolean;
  /** Canicule : l'ombre protège, où qu'elle soit. */
  blaze?: boolean;
  /** « Soleil ! » : après l'annonce, il ne faut plus bouger pendant `hold` secondes. */
  still?: { hold: number };
  /** Tourbillon : le courant entraîne le héros pendant l'annonce. */
  pull?: { reach: number; speed: number };
  /** Projecteur : le centre sûr se promène encore `left` secondes, et le reste mord toutes les `every` secondes. */
  light?: { left: number; every: number; speed: number; toX: number; toY: number };
  /** Éclair tendu entre deux méduses, encore `left` secondes : il ne touche qu'une fois. */
  arc?: { x: number; y: number; width: number; left: number; from: Enemy; to: Enemy; bitten?: boolean };
  /** Piège du terrain : il frappe aussi les monstres. */
  gadget?: 'claque' | 'jets';
  damage: number;
  type: DamageType;
}

/** Piège posé par le héros. Il s'arme après un court instant. */
export interface Trap { x: number; y: number; t: number; arm: number; skill: string; rearmed: boolean; /** Compte à rebours d'une réaction en chaîne. */ fuse?: number }

/** Tourbillon ou pluie de flèches : une zone qui frappe à intervalles réguliers. */
export interface Storm { x: number; y: number; px: number; py: number; vx: number; vy: number; t: number; next: number; skill: string; radius: number; combo?: Combo; /** Moment où elle est née. */ since: number }

/** Suite de réactions entre les zones de l'Encrière. Toutes partagent le même compteur. */
export interface Combo { n: number }

/** Rune posée au sol. `fuse` : éclate dans un instant, entraînée par une voisine. */
export interface Rune { x: number; y: number; t: number; arm: number; age: number; power: number; keep: boolean; fuse?: number | undefined; combo?: Combo; done?: boolean }

/** Créature d'encre. `lunge` : temps restant du coup de dents, pour l'affichage. */
export interface Minion { id: number; x: number; y: number; px: number; py: number; t: number; next: number; lunge: number; angle: number; /** Temps restant sous forme géante. */ giant: number }

/** Fissure au sol (spécialisation Casse-Montagne) ou fleur de panoplie. */
export interface Mark { x: number; y: number; t: number }

/** `bare` : obstacle déjà dessiné par le décor, sans rocher. */
export interface Obstacle { x: number; y: number; r: number; bare?: boolean }

export interface GroundItem {
  id: number;
  x: number; y: number;
  item: Item;
  /** Jeté par le joueur : ne se ramasse qu'après s'en être éloigné. */
  held: boolean;
}

export type GameEvent =
  | { type: 'swing'; skill: string; /** Fureur dépensée, de 0 à 1. */ power: number; range: number; arcDeg: number; heavy: boolean; x: number; y: number; angle: number }
  | { type: 'cast'; skill: string; x: number; y: number }
  | { type: 'blast'; skill: string; x: number; y: number; radius: number; /** Rang de la réaction dans un combo. */ chain?: number }
  | { type: 'denied'; slot: number; reason: 'mana' | 'fury' | 'cooldown' | 'shade' }
  | { type: 'hit'; id: number; skill: string; nx: number; ny: number; x: number; y: number; amount: number; crit: boolean; heavy: boolean; /** Éléments portés par le coup. */ elements: readonly Element[]; /** Du bout de la lame. */ tip?: boolean }
  /** Faucheuse : ombre posée ou récoltée, main qui attrape, faux rattrapée, ombre qui imite, âme arrivée. */
  | { type: 'shade' | 'reap'; id: number; n: number; x: number; y: number }
  | { type: 'grasp'; /** 0 : la main n'a rien trouvé. */ id: number; x: number; y: number }
  | { type: 'catch' | 'soul'; x: number; y: number }
  | { type: 'twin'; x: number; y: number; angle: number; t: number }
  | { type: 'kill'; id: number; kind: string; vx: number; vy: number; x: number; y: number }
  | { type: 'rupture'; x: number; y: number }
  | { type: 'trap'; x: number; y: number }
  | { type: 'rune'; x: number; y: number }
  | { type: 'summon'; x: number; y: number }
  | { type: 'grow'; x: number; y: number }
  | { type: 'fade'; x: number; y: number }
  | { type: 'combo'; n: number; x: number; y: number }
  | { type: 'thud'; x: number; y: number }
  | { type: 'telegraph'; x: number; y: number }
  | { type: 'unleash'; x: number; y: number }
  | { type: 'fissure'; x: number; y: number }
  | { type: 'flower'; x: number; y: number }
  | { type: 'slam'; x: number; y: number; radius: number; element?: DamageType }
  | { type: 'freeze'; x: number; y: number }
  | { type: 'shatter'; x: number; y: number }
  | { type: 'arc'; x: number; y: number; toX: number; toY: number }
  | { type: 'discharge'; x: number; y: number }
  | { type: 'plague'; x: number; y: number }
  /** Dégâts d'un effet élémentaire, sans coup. */
  | { type: 'harm'; id: number; element: Element | 'bleed'; x: number; y: number; amount: number; fatal: boolean }
  | { type: 'roar'; x: number; y: number }
  | { type: 'inhale'; x: number; y: number }
  | { type: 'sneeze'; x: number; y: number }
  /** Butin de la Plage : parasol planté, tongs prêtes, marée, jet d'encre, ricochet. */
  | { type: 'trip'; what: 'brolly' | 'ready' | 'tide' | 'squirt' | 'skim' | 'whistle'; x: number; y: number }
  | { type: 'skate'; x: number; y: number }
  | { type: 'pirouette'; x: number; y: number }
  | { type: 'spotlight'; x: number; y: number }
  /** Le froid mord hors du projecteur. */
  | { type: 'chillwave'; x: number; y: number }
  | { type: 'encore'; x: number; y: number }
  | { type: 'fresh' | 'sunstroke' | 'glare' | 'blaze' | 'roll_up' | 'freeze_now' | 'caught' | 'unmoved' | 'buoys' | 'buoy_turn' | 'tangled' | 'whirl' | 'bounce' | 'melt' | 'hatch'; x: number; y: number }
  /** Coup encaissé par la coquille d'un boss. */
  | { type: 'shell'; x: number; y: number }
  | { type: 'parasol'; x: number; y: number; fromX: number; fromY: number }
  | { type: 'split'; x: number; y: number }
  | { type: 'dig'; x: number; y: number }
  | { type: 'emerge'; x: number; y: number }
  | { type: 'phase'; phase: number; x: number; y: number }
  | { type: 'bossDown'; x: number; y: number }
  /** Étincelles gagnées, pouvoir appris grâce à elles, Don arraché à un boss, petit pouvoir qui sert, coup encaissé dans la carapace, style changé. */
  | { type: 'spark'; count: number; x: number; y: number }
  | { type: 'lesson'; kind: 'minor' | 'skill'; id: string; slot: number; x: number; y: number }
  | { type: 'major'; boss: string; x: number; y: number }
  | { type: 'minor'; id: Minor; x: number; y: number }
  | { type: 'blocked'; n: number; x: number; y: number }
  | { type: 'style'; style: string; x: number; y: number }
  | { type: 'levelUp'; level: number; /** Rang de renommée, au niveau maximal. */ renown: number }
  | { type: 'gem'; gem: string; x: number; y: number }
  | { type: 'seeds'; count: number }
  | { type: 'quest'; who: string; n: number; count: number }
  /** Le navet voleur du refuge est attrapé, ou s'est sauvé. */
  | { type: 'thief'; caught: boolean; x: number; y: number }
  | { type: 'found'; what: string; x: number; y: number }
  | { type: 'materials'; found: Cost }
  | { type: 'shoot'; x: number; y: number }
  | { type: 'rush'; x: number; y: number }
  | { type: 'crash'; x: number; y: number }
  | { type: 'heal'; x: number; y: number; amount: number }
  | { type: 'hurt'; element: DamageType; amount: number; x: number; y: number }
  /** Coup évité par chance, ou encaissé en entier par le bouclier. */
  | { type: 'evaded'; x: number; y: number }
  | { type: 'shielded'; amount: number; broken: boolean; x: number; y: number }
  | { type: 'sunrise'; x: number; y: number }
  | { type: 'roll'; x: number; y: number }
  | { type: 'jump' | 'landed' | 'vaulted'; x: number; y: number }
  | { type: 'mount'; mount: string; x: number; y: number }
  | { type: 'dismount'; mount: string; why: Off; x: number; y: number }
  | { type: 'noMount'; why: Refusal }
  | { type: 'tamed'; mount: string }
  | { type: 'cosmetic'; id: string }
  | { type: 'flask'; kind: 'life' | 'mana' }
  | { type: 'drop'; rarity: Rarity; x: number; y: number }
  /** `better` : à porter plutôt que l'objet actuel. */
  | { type: 'pickup'; item: Item; better: boolean }
  | { type: 'scrapped'; cost: Cost }
  | { type: 'bagFull' }
  | { type: 'chest'; x: number; y: number }
  | { type: 'altar'; what: 'taken' | 'wave' | 'won' | 'lost' | 'nothing'; x: number; y: number }
  | { type: 'treasure'; what: 'spotted' | 'spill' | 'caught' | 'gone'; x: number; y: number }
  | { type: 'ball'; what: 'push' | 'crush' | 'bump' | 'split'; x: number; y: number }
  | { type: 'camp'; what: 'lit' | 'wave' | 'stoked' | 'won' | 'lost'; x: number; y: number }
  | { type: 'race'; what: 'ready' | 'go' | 'dizzy' | 'won' | 'lost'; x: number; y: number }
  | { type: 'cart'; what: 'go' | 'ambush' | 'scoop' | 'won' | 'lost'; x: number; y: number }
  | { type: 'volley'; what: 'ready' | 'hit' | 'smash' | 'early' | 'mine' | 'theirs' | 'won' | 'lost'; x: number; y: number }
  | { type: 'hunt'; what: 'go' | 'found' | 'trap' | 'won' | 'lost'; x: number; y: number }
  /** Situations des meutes. `id` : le monstre concerné. */
  | { type: 'scene'; what: 'surprise' | 'doubt' | 'spotted' | 'pop' | 'ambush' | 'foiled' | 'picnic' | 'truce' | 'scuffle' | 'shut' | 'wave' | 'land' | 'open' | 'drum' | 'silence' | 'razed'; x: number; y: number; id?: number }
  /** Seconde attaque : départ d'un bond ou d'une plongée. Et saut en arrière des craintifs. */
  | { type: 'pounce'; x: number; y: number; under: boolean; id: number }
  | { type: 'antic'; what: 'stack' | 'topple' | 'shut' | 'kick' | 'bowl' | 'shed' | 'ring' | 'smoke' | 'puff' | 'dig' | 'emerge' | 'land' | 'spark' | 'tumble' | 'crack' | 'gas' | 'thud'; x: number; y: number; id: number }
  | { type: 'gadget'; what: 'click' | 'hiss' | 'rumble' | 'bowled' | 'claque' | 'jets' | 'rouleau'; x: number; y: number }
  /** Secrets : haie fendue, salle cachée, énigmes. `n` : la cloche qui sonne. */
  | { type: 'secret'; what: 'crack' | 'open' | 'chest' | 'spring' | 'served' | 'spoiled' | 'rude' | 'note' | 'wrong' | 'round' | 'turn' | 'sung' | 'unmasked' | 'smashed' | 'escaped' | 'busy' | 'chosen' | 'whack' | 'candy' | 'gone' | 'read' | 'guess' | 'swap' | 'peekaboo' | 'empty' | 'keen' | 'lamp' | 'bright' | 'lift' | 'pair' | 'pinch' | 'matched'; x: number; y: number; n?: number }
  | { type: 'champion'; what: 'dash' | 'winded' | 'plate' | 'bare' | 'plated' | 'throw' | 'bomb' | 'bombBack' | 'trail'; x: number; y: number; id: number }
  | { type: 'hop'; x: number; y: number; id: number }
  | { type: 'exit' }
  | { type: 'death' };
