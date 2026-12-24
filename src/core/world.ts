import * as exact from './exact';
import type { GameData } from '../data';
import type { AttackDef, Cost, DamageType, HitDef, MonsterDef, SkillDef, SwingDef } from '../data/schemas';
import { Life } from './life';
import { advance, type Find, hide, type Task } from './quests';
import { covered, pack, rollEnds, skim, stepTrip, TRIP, type Trip, tripHit, tripSkill } from './holiday';
import { flying, jump, vaulting, vaults } from './jump';
import { rummage } from './wardrobe';
import { conquer, dismount, pace as ridingPace, search, stepMount } from './mounts';
import { drag, WHISTLE } from './lifeguard';
import { blowWhistle, brushed, fling, foeTime, kindle, onAttack, openRiposte, spare, type Sparks, sparks, stepPowers, stepShell } from './powers';
import { replant, shaded, stepSun } from './summer';
import { shielded, stepLight, ADDS, sheltered, stepBoss, untouchable } from './boss';
import { addMinion, addPuddle, addRune, crossOut, flourish, INK, inPuddle, stepMinions, stepRunes, stepScribe, stepSiphon, summon } from './ink';
import { atTip, dread, grasp, harvestHour, leaveDouble, mourn, reap, ripe, SHADE, shadows, type Shadows, sidestep, startDance, stepShadow, stepVeil, throwScythe, tipped, twinSwing, veiled } from './shadow';
import { afflict, exposed, shatter, AFFLICTION, ELEMENTS, healthy, chill, AILMENT, wound, lastBreath, RESIST, type Element, type Shares, stepAfflictions, stepAilments, suffer, tempo } from './elements';
import { elementalTaken, outgoingDamage, physicalTaken } from './damage';
import { Character, type Item, rollRarity, type Rarity, RARITIES } from './items';
import { salvageValue } from './crafting';
import { type Altar, burstTreasure, forfeit, hoard, offer, stepAltar, stepTreasure, TREASURE, wakeAltar, WAGERED } from './events';
import { type Cart, forfeitShore, type Hunt, stepShore, type Volley, wakeCart, wakeHunt, wakeVolley } from './shore';
import { BALL, type Camp, forfeitWinter, type Race, shove, type Snowball, stepWinter, stoke, wakeBall, wakeCamp, wakeRace } from './winter';
import { compare, recycledOnPickup } from './gear';
import { Rng } from './rng';
import { SpatialHash } from './spatial';
import type { Action, Bomb, Commands, Enemy, GameEvent, GroundItem, Hazard, Hero, Mark, Minion, Obstacle, Projectile, Rune, Storm, Trap } from './types';
import { cheer, notices, pop, rouse, type Scene, settle, silence, stepScenes, wakeScene } from './scenes';
import { bat, chip, plated, platesOf, resetChampion, stepBombs, stepChampion } from './champions';
import { type Hideout, knockHedge, type Riddle, spoil, stepSecrets, tap, wakeHideout, wakeRiddle } from './secrets';
import { type Gadget, spring, stepGadgets, wakeGadget } from './gadgets';
import { calm, carried, fallen, guarded, jostled, landed, manage, plough, sweep, topple, wayOf } from './manners';
import type { ActiveSkill } from './skills';
import { scaling, type Zone } from './zone';

export const STEP = 1 / 60;
export const ARENA = 620;
/** Un gros monstre passe dans un couloir d'une case (62) quand il contourne une haie. */
const SLIM = 28;
const BUFFER = 0.18;
/** Arrêts sur image permis d'affilée, en secondes, et ce qui en revient par seconde : bien moins au milieu d'une foule. */
const BREATH = { max: 0.16, back: 0.05, packed: 0.012, crowd: 6, range: 280 };
const MAX_PROJECTILES = 300;
const AGGRO = 400;
const PICKUP = 72;
/** Panoplies. Été : secondes sans blessure avant l'éclat. Automne : critiques par coup de faux. Hiver : verglas laissé par la roulade. */
export const ZENITH = { seconds: 4, damage: 100, radius: 175, stagger: 1.1, more: 0.3, glow: 3 };
export const HARVEST = { crits: 4, damage: 85, radius: 170, bleed: 0.8, life: 0.03 };
export const ICE = { seconds: 5, radius: 115, every: 0.5, cold: 0.5, elite: 0.35, damage: 16, more: 0.35 };
/** Bouclier : repos avant de remonter, puis secondes pour se remplir. */
const BARRIER = { rest: 4, fill: 1.5 };
/** Élan d'après roulade, et rayon des épines. */
const MOMENTUM = 2.5;
const THORNS = 130;
/** Le boss attend que le héros s'avance. */
const BOSS_AGGRO = 285;
const ECHO_DELAY = 0.32;
/** Déchaînement (Ouragan) : durée, ajout par ennemi vaincu au second trait, vitesse des gestes et des recharges, part de Fureur encore perdue avec le temps. */
export const UNLEASH = { seconds: 6, perKill: 0.5, speed: 1.4, recharge: 2, decay: 0.4 };
/** Fissures (Casse-Montagne). */
export const FISSURE = { max: 5, seconds: 8, radius: 95, damage: 22, slow: 0.6 };
/** Tisse-Vent : marque et déclenchement des pièges (Braconnière), flèches de la roulade (Courant d'Air). */
export const SNARE = { max: 6, shot: 1.5, mark: 4, marked: 0.4, link: 170, fuse: 0.14 };
/** Avance de la roulade par flèche de roulade qui touche (Courant d'Air). */
const ROLL_REFUND = 0.1;
const ROLL_ARROWS = 8;
const CHAIN_REACH = 270;
/** Verglas des Neiges : vitesse en plus, et secondes pour changer de direction. */
export const SLIDE = { speed: 1.18, grip: 0.24 };
/** Panoplie du rhume : coups avant d'éternuer (un par `gap` secondes au plus), puis part des dégâts épargnée. */
export const SNEEZE = { hits: 7, gap: 0.25, damage: 150, radius: 260, relief: 4, guard: 0.25 };
/** Attente entre deux « Bis ! » des patins d'Odile. */
export const ENCORE = 6;
/** Butin des Neiges : glissade, boules du haut-de-forme, bouillotte, avalanche, encre gelée (part du gel par tic). */
export const SNOW = {
  sled: { seconds: 1.6, speed: 1.4, damage: 34, reach: 16 }, balls: { count: 2, damage: 30, reach: 380, speed: 560 },
  flask: { damage: 70, radius: 210 }, avalanche: { damage: 42, radius: 140 }, puddle: 0.3,
};
/** Fleurs de la panoplie du printemps. */
const FLOWER = { max: 12, seconds: 10, pickup: 42, life: 0.03, haste: 1, share: 0.08 };

export interface WorldOptions {
  /** Sans zone, le monde est l'arène d'entraînement et ses vagues. */
  zone?: Zone;
  level?: number;
  character?: Character;
  /** Défi : ni butin, ni expérience, ni quête. */
  trial?: boolean;
}

/** Répétition affaiblie : elle ne fige pas l'image et rapporte moins de Fureur. */
const weaken = (h: HitDef, damage: number): HitDef => ({ damage, knockback: h.knockback * 0.5, stagger: h.stagger * 0.5, fury: h.fury * 0.5, hitstopMs: 0 });

/** Directions d'un tir de monstre. */
export const volley = (angle: number, a: { count?: number; spread?: number }): number[] => Array.from({ length: a.count ?? 1 }, (_, i) => angle + (i - ((a.count ?? 1) - 1) / 2) * ((a.spread ?? 0) / Math.max(1, (a.count ?? 1) - 1)));

type Skill<K extends SkillDef['kind']> = Extract<SkillDef, { kind: K }>;

export class World {
  readonly hero: Hero;
  readonly character: Character;
  readonly zone: Zone | null;
  readonly level: number;
  enemies: Enemy[] = [];
  readonly projectiles: Projectile[] = [];
  readonly obstacles: Obstacle[] = [];
  hazards: Hazard[] = [];
  items: GroundItem[] = [];
  fissures: Mark[] = [];
  flowers: Mark[] = [];
  ices: Mark[] = [];
  /** Bombes lancées par les élites. */
  bombs: Bomb[] = [];
  /** Ennemis déjà bousculés pendant cette glissade. */
  private readonly bumped = new Set<number>();
  private iceBite = 0;
  /** Flaques de glace fondue, fraîches comme l'ombre. */
  slush: { x: number; y: number; r: number; t: number }[] = [];
  traps: Trap[] = [];
  storms: Storm[] = [];
  readonly runes: Rune[] = [];
  readonly minions: Minion[] = [];
  /** Distance courue depuis la dernière rune semée (Calligraphe). */
  trailed = 0;
  /** Tirs Vifs lancés (Corde Sensible). */
  private shots = 0;
  /** Touches de la dernière Volée. */
  private volley = 0;
  private aimX = 0;
  private aimY = 0;
  /** Petits pouvoirs de l'aventurier. */
  gifts: Sparks = sparks();
  readonly openedChests = new Set<number>();
  readonly visited = new Set<number>();
  /** Objets et animaux perdus, cachés dans la zone par les quêtes. */
  readonly finds: Find[] = [];
  falls = 0;
  readonly trial: boolean;
  /** Coups traversés en roulant, un au plus par roulade. */
  dodges = 0;
  private graced = false;
  readonly altar: Altar | null = null;
  /** Événements des Neiges. */
  ball: Snowball | null = null;
  readonly camp: Camp | null = null;
  readonly race: Race | null = null;
  /** Événements de la Plage. */
  readonly cart: Cart | null = null;
  readonly match: Volley | null = null;
  readonly hunt: Hunt | null = null;
  /** Pacte de verre : coups donnés et reçus plus forts, plus de chance, jusqu'à la fin de la zone ou la première mort. */
  pact = false;
  /** Vie du refuge : villageois et animaux. */
  readonly life: Life | null = null;
  /** Situations des meutes. */
  readonly scenes: Scene[] = [];
  readonly gadgets: Gadget[] = [];
  /** Secrets : salle cachée et énigme. */
  readonly hideout: Hideout | null = null;
  readonly riddle: Riddle | null = null;
  events: GameEvent[] = [];
  wave = 0;
  kills = 0;
  time = 0;
  finished = false;
  autoWaves = true;
  invincible = false;
  /** Les objets moins rares que ce seuil sont ignorés, à l'affichage comme au ramassage. */
  lootFilter: Rarity = 'normal';
  /** Emplacements libres, pour tirer sans parcourir tout le tableau. */
  private readonly freeProjectiles: Projectile[] = [];
  private waveTimer = 1.2;
  private hitstop = 0;
  /** Réserve d'arrêts sur image : les coups lourds en série finissent par ne plus figer le combat. */
  private breath = BREATH.max;
  /** Vrai quand assez de monstres entourent le personnage pour que chaque arrêt sur image hache le combat. */
  packed = false;
  private nextId = 1;
  private maxRadius = 0;
  private held: boolean[] = [];
  private bagWarning = 0;
  /** Compétence à l'origine des coups en cours de résolution. */
  source = '';
  /** Le coup en cours touche du bout de la lame. */
  private tip = false;
  /** Une roulade ne récompense qu'une esquive. */
  private dodged = false;
  /** Ennemis déjà traversés par la roulade en cours. */
  private readonly rolledOver = new Set<number>();
  /** Temps avant que le premier bond redevienne gratuit (Anneau Ricochet). */
  private leapWindow = 0;
  private barkCooldown = 0;
  /** Dernier Mot déjà remboursé (Point Final). */
  private refunded: Action | null = null;
  /** Coups répétés par la gemme Écho. */
  private echoes: { t: number; skill: string; run: () => void }[] = [];
  /** Majoration des dégâts du boss selon le niveau. */
  private bossDamage = 1;
  readonly rng: Rng;
  readonly lootRng: Rng;
  /** Hasard des montures, à part : le butin d'une zone ne change pas. */
  readonly mountRng: Rng;
  readonly styleRng: Rng;
  /** Pouvoirs du butin de la Plage. */
  trip: Trip = pack();
  /** Faux lancées, doubles et âmes de la Faucheuse. */
  shadow: Shadows = shadows();
  private readonly grid = new SpatialHash<Enemy>(64);

  constructor(readonly data: GameData, readonly seed: number, options: WorldOptions = {}) {
    this.rng = new Rng(seed);
    this.lootRng = new Rng(seed ^ 0x1007);
    this.mountRng = new Rng(seed ^ 0x3047);
    this.styleRng = new Rng(seed ^ 0x57e1);
    this.zone = options.zone ?? null;
    this.level = options.level ?? 1;
    this.trial = options.trial ?? false;
    this.character = options.character ?? new Character(data);
    const start = this.zone?.start ?? { x: 0, y: 0 };
    this.hero = {
      x: start.x, y: start.y, px: start.x, py: start.y, aim: 0,
      life: this.stats.life, mana: this.stats.mana, fury: 0, moving: false,
      attack: null, nextStep: 0, comboTimer: 0, buffer: null, rollBuffer: 0,
      roll: null, jump: null, jumpBuffer: 0, jumpRest: 0, riding: null, saddleRest: 0, rollCooldown: 0, invulnerable: 0, cooldowns: {}, buff: null, unleashed: 0,
      lifeCharges: this.character.flaskMax, manaCharges: this.character.flaskMax, dead: false,
      chilled: 0, shocked: 0, poison: 0, poisoned: 0, barrier: this.stats.barrier, calm: 0, momentum: 0, sun: 0, sheaves: 0, tickle: 0, tickled: 0, relief: 0, sled: 0, encore: 0, slideX: 0, slideY: 0, heat: 0, sweaty: false, ray: 0,
    };
    if (this.zone) {
      this.autoWaves = false;
      this.obstacles.push(...this.zone.obstacles);
      for (const s of this.zone.spawns) {
        const e = this.spawn(s.kind, s.x, s.y, s.elite);
        e.pack = s.pack;
        e.state = 'sleep';
        if (s.pack === this.zone.golden) {
          e.golden = true;
          e.def = { ...e.def, life: e.def.life * data.events.golden.life };
          e.life = e.def.life;
          if (e.elite) e.elite.ruptureMax = e.def.life * data.elites.ruptureShare;
        }
      }
      if (this.zone.village) this.life = new Life(this.zone, this.obstacles, data, this.character, new Rng(seed ^ 0x11fe));
      else this.finds.push(...hide(data, this.character, this.zone, new Rng(seed ^ 0xf1d)));
      if (this.zone.treasure) this.spawn(TREASURE, this.zone.treasure.x, this.zone.treasure.y).state = 'sleep';
      this.gadgets.push(...(this.zone.gadgets ?? []).map((g) => wakeGadget(g, data)));
      if (this.zone.secrets?.hideout) this.hideout = wakeHideout(this.zone.secrets.hideout);
      if (this.zone.secrets?.riddle) this.riddle = wakeRiddle(this.zone.secrets.riddle);
      if (this.zone.altar) this.altar = wakeAltar(this.zone.altar);
      if (this.zone.ball) this.ball = wakeBall(this.zone.ball, data.events.winter.ball.radius);
      if (this.zone.camp) this.camp = wakeCamp(this.zone.camp);
      if (this.zone.race) this.race = wakeRace(this.zone.race);
      if (this.zone.cart) this.cart = wakeCart(this.zone.cart);
      if (this.zone.volley) this.match = wakeVolley(this.zone.volley, data.events.summer.volley.length);
      if (this.zone.hunt) this.hunt = wakeHunt(this.zone.hunt[0]!, this.zone.hunt.slice(1));
      for (const p of this.zone.scenes ?? []) { const s = wakeScene(p); this.scenes.push(s); settle(this, s); }
      if (this.zone.boss) this.spawnBoss(this.zone.boss.id, this.zone.boss.x, this.zone.boss.y).state = 'sleep';
    } else {
      const layoutRng = new Rng(seed ^ 0x5eed);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + layoutRng.range(-0.3, 0.3);
        const d = layoutRng.range(230, 480);
        this.obstacles.push({ x: exact.cos(a) * d, y: exact.sin(a) * d, r: layoutRng.range(22, 40) });
      }
    }
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false, owner: 'decor', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, ttl: 0, radius: 5, damage: 0, type: 'physical', hit: null, skill: '', back: false, bounces: 0, skips: 0, pierce: 99, chain: 0, rolled: false, charged: false, seen: new Set(),
      });
    }
    this.freeProjectiles.push(...this.projectiles);
  }

  /** Au refuge, personne ne se bat. */
  get peaceful(): boolean {
    return this.zone?.village !== undefined;
  }

  get stats() {
    return this.character.stats;
  }

  // --- Apparitions -------------------------------------------------------------------------

  /** Caractéristiques d'un monstre selon le niveau de zone et ses modificateurs d'élite. */
  private scaled(base: MonsterDef, elite: readonly string[] | null): MonsterDef {
    const zone = this.zone && this.data.zones[this.zone.id];
    const scale = scaling(zone || undefined, this.level);
    let life = base.life * scale.life;
    let damage = scale.damage;
    if (!elite && damage === 1 && life === base.life) return base;
    let { speed, armour, radius, weight, loot } = base;
    speed *= scale.speed;
    let recover = scale.rest;
    if (elite) {
      const e = this.data.elites;
      const mods = elite.map((id) => e.modifiers[id]!);
      const sum = (k: 'speed' | 'life' | 'armour' | 'recover') => mods.reduce((a, m) => a + m[k], 0);
      life *= e.life * (1 + sum('life'));
      damage *= e.damage;
      speed *= 1 + sum('speed');
      armour += sum('armour');
      recover += sum('recover');
      radius = Math.round(radius * e.scale);
      weight *= 2;
      loot = 1;
    }
    const strengthen = (from: AttackDef): AttackDef => {
      const attack = { ...from, recover: from.recover * recover, cooldown: from.cooldown * scale.rest };
      if (attack.kind !== 'heal' && attack.kind !== 'summon' && attack.kind !== 'cheer') {
        attack.damage *= damage;
        const element = elite?.map((id) => this.data.elites.modifiers[id]!.element).find(Boolean);
        if (element) attack.type = element;
      }
      if (elite && (attack.kind === 'slam' || attack.kind === 'leap')) attack.radius = Math.round(attack.radius * this.data.elites.scale);
      if (elite && attack.kind === 'slam') {
        attack.triggerRange *= this.data.elites.scale;
        attack.offset *= this.data.elites.scale;
      }
      return attack;
    };
    const manner = base.manner && 'attack' in base.manner ? { ...base.manner, attack: strengthen(base.manner.attack) } as MonsterDef['manner'] : base.manner;
    const attack = strengthen(base.attack), second = base.second && { ...base.second, attack: strengthen(base.second.attack) };
    return { ...base, life, speed, armour, radius, weight, loot, attack, ...(second && { second }), ...(manner && { manner }) };
  }

  spawn(kind: string, x?: number, y?: number, elite: string[] | null = null): Enemy {
    const base = this.data.monsters[kind];
    if (!base) throw new Error(`Monstre inconnu : ${kind}`);
    const def = this.scaled(base, elite);
    if (x === undefined || y === undefined) ({ x, y } = this.randomPoint());
    const e: Enemy = {
      id: this.nextId++, kind, def, x, y, px: x, py: y, homeX: x, homeY: y, vx: 0, vy: 0,
      life: def.life, state: 'approach', t: 0, cooldown: this.rng.range(0.2, 0.8),
      targetX: 0, targetY: 0, angle: 0, healTarget: null, struck: false, alive: true, pack: 0, marked: 0, ail: healthy(), pulse: this.rng.range(0.5, 1.2),
      boss: null,
      elite: elite && { mods: elite, rupture: 0, ruptureMax: def.life * this.data.elites.ruptureShare, turn: 0, plates: platesOf(this, elite) },
    };
    if (def.second && def.second.level <= this.level) {
      e.def = { ...def };
      e.moves = { main: def.attack, second: def.second.attack, wait: this.rng.range(0.3, 1) * def.second.every };
    }
    if (def.manner || (def.attack.kind === 'shoot' && def.attack.sweep)) { e.def = { ...def }; e.way = wayOf(this, def.attack, def.radius); if (def.manner?.kind === 'roll') this.maxRadius = Math.max(this.maxRadius, def.radius * 1.7); }
    if (kind === TREASURE) e.treasure = hoard(this);
    this.maxRadius = Math.max(this.maxRadius, def.radius);
    this.enemies.push(e);
    return e;
  }

  /** Boss de la zone. Ses attaques sont dans `boss.ts` ; celle de sa fiche de monstre ne sert pas. */
  spawnBoss(id: string, x: number, y: number): Enemy {
    const def = this.data.bosses[id];
    if (!def) throw new Error(`Boss inconnu : ${id}`);
    const zone = this.zone && this.data.zones[this.zone.id];
    const scale = scaling(zone || undefined, this.level);
    const life = Math.round(def.life * scale.life);
    this.bossDamage = scale.damage;
    const e: Enemy = {
      id: this.nextId++, kind: id, x, y, px: x, py: y, homeX: x, homeY: y, vx: 0, vy: 0,
      def: {
        role: 'tank', radius: def.radius, life, armour: def.armour, speed: def.speed, weight: def.weight, steadfast: true, loot: 1, xp: def.xp,
        attack: { kind: 'heal', triggerRange: 1, telegraph: 1, recover: 1, cooldown: 0, keepDistance: 0, ratio: 0 },
      },
      life, state: 'approach', t: 0, cooldown: 0, targetX: 0, targetY: 0, angle: 0, healTarget: null, struck: false, alive: true, pack: 1, marked: 0, ail: healthy(), pulse: 0,
      elite: { mods: [], rupture: 0, ruptureMax: life * def.ruptureShare },
      boss: { def, phase: 0, step: 0, attack: null, pause: 0.8, transition: 0, buried: false, charges: 0, buoys: [], lanes: [], telegraph: 1, path: [], trip: false, tick: 0, face: 0 },
    };
    this.maxRadius = Math.max(this.maxRadius, def.radius);
    this.enemies.push(e);
    return e;
  }

  summon(kind: string, x: number, y: number): void {
    const e = this.spawn(kind, x, y);
    e.pack = ADDS;
    this.events.push({ type: 'slam', x, y, radius: 34 });
  }

  /** Boss présent, endormi ou non. */
  get boss(): Enemy | null {
    return this.enemies.find((e) => e.boss !== null) ?? null;
  }

  isFree(x: number, y: number, radius: number): boolean {
    return !this.zone || !this.zone.map.collide({ x, y }, radius);
  }

  /** Point d'apparition : jamais sur le héros. */
  private randomPoint(): { x: number; y: number } {
    const h = this.hero;
    let x = h.x, y = h.y;
    for (let tries = 0; tries < 40; tries++) {
      if (this.zone) {
        const a = this.rng.range(0, Math.PI * 2), d = this.rng.range(150, 320);
        const px = h.x + exact.cos(a) * d, py = h.y + exact.sin(a) * d;
        if (!this.zone.map.clear(h.x, h.y, px, py, 20)) continue;
        return { x: px, y: py };
      }
      x = this.rng.range(-ARENA + 40, ARENA - 40);
      y = this.rng.range(-ARENA + 40, ARENA - 40);
      if (exact.hypot(x - h.x, y - h.y) >= 320) break;
    }
    return { x, y };
  }

  fireProjectile(x: number, y: number, angle: number, speed: number, ttl: number, extra: Partial<Projectile> = {}): boolean {
    const p = this.freeProjectiles.pop();
    if (!p) return false;
    p.seen.clear();
    Object.assign(p, {
      active: true, owner: 'decor', x, y, px: x, py: y, vx: exact.cos(angle) * speed, vy: exact.sin(angle) * speed, ttl,
      radius: 5, damage: 0, type: 'physical', hit: null, skill: '', back: false, bounces: 0, skips: 0, pierce: 99, chain: 0, rolled: false, charged: false, combo: undefined,
    }, extra);
    return true;
  }

  private freeProjectile(p: Projectile): void {
    p.active = false;
    this.freeProjectiles.push(p);
  }

  /** 150 ennemis et 300 projectiles, héros invincible : test de charge. */
  stressTest(): void {
    this.invincible = true;
    this.autoWaves = false;
    while (this.enemies.length < 150) this.spawn('navet');
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.fireProjectile(this.hero.x + this.rng.range(-300, 300), this.hero.y + this.rng.range(-300, 300), this.rng.range(0, 6.28), 90, 60);
    }
  }

  clearEnemies(): void {
    this.enemies.length = 0;
    this.hazards.length = 0;
    this.fissures.length = this.flowers.length = this.ices.length = this.traps.length = this.storms.length = this.runes.length = this.minions.length = 0;
    for (const p of this.projectiles) if (p.active) this.freeProjectile(p);
  }

  /** Retour à l'entrée de la zone après une mort. Les monstres vaincus le restent, le boss repart de zéro. */
  /** Une action qui peut compter pour les quêtes. Rien ne compte à l'entraînement. */
  quest(goal: Task['goal'], what?: string): void {
    if (!this.zone) return;
    for (const q of advance(this.data, this.character, goal, what)) this.events.push({ type: 'quest', ...q });
  }

  respawn(): void {
    this.falls++;
    const h = this.hero;
    const start = this.zone?.start ?? { x: 0, y: 0 };
    Object.assign(h, {
      x: start.x, y: start.y, px: start.x, py: start.y, life: this.stats.life, mana: this.stats.mana, fury: 0, dead: false,
      attack: null, roll: null, jump: null, jumpBuffer: 0, jumpRest: 0, riding: null, saddleRest: 0, buffer: null, rollBuffer: 0, buff: null, unleashed: 0, cooldowns: {}, invulnerable: 0, rollCooldown: 0,
      chilled: 0, shocked: 0, poison: 0, poisoned: 0, barrier: this.stats.barrier, calm: 0, momentum: 0, sun: 0, sheaves: 0, tickle: 0, tickled: 0, relief: 0, sled: 0, encore: 0, slideX: 0, slideY: 0, heat: 0, sweaty: false, ray: 0,
      lifeCharges: this.character.flaskMax, manaCharges: this.character.flaskMax,
    });
    this.hitstop = 0;
    this.hazards.length = this.bombs.length = 0;
    this.echoes.length = 0;
    this.trip = pack();
    this.shadow = shadows();
    this.gifts = sparks(this.gifts.spared);
    this.fissures.length = this.flowers.length = this.ices.length = this.traps.length = this.storms.length = this.runes.length = this.minions.length = 0;
    this.leapWindow = this.barkCooldown = 0;
    this.enemies = this.enemies.filter((e) => e.pack !== ADDS && e.pack !== WAGERED && !e.mother);
    this.slush.length = 0;
    for (const p of this.projectiles) if (p.active) this.freeProjectile(p);
    for (const e of this.enemies) {
      Object.assign(e, { x: e.homeX, y: e.homeY, px: e.homeX, py: e.homeY, vx: 0, vy: 0, life: e.def.life, state: 'sleep', healTarget: null, ail: healthy() });
      if (e.elite) { e.elite.rupture = 0; resetChampion(this, e); }
      if (e.treasure) Object.assign(e.treasure, { left: this.data.events.treasure.seconds, to: null });
      delete e.brood;
      delete e.shade;
      if (e.moves) e.def.attack = e.moves.main;
      e.again = 0;
      calm(e);
      if (e.boss) Object.assign(e.boss, { phase: 0, step: 0, attack: null, pause: 0.8, transition: 0, buried: false, charges: 0, buoys: [] });
    }
    for (const s of this.scenes) settle(this, s);
  }

  // --- Boucle ------------------------------------------------------------------------------

  /** Avance d'un pas fixe. Les événements produits sont lus par l'affichage et le son. */
  step(cmd: Commands, dt = STEP): void {
    const h = this.hero;
    if (this.peaceful) cmd = { ...cmd, attack: false, slots: [] };
    cmd = offer(this, cmd, dt);
    // Les appuis sont mémorisés même pendant un arrêt sur image (file de commandes).
    this.readSlots(cmd);
    if (cmd.roll) h.rollBuffer = BUFFER;
    if (cmd.jump) h.jumpBuffer = BUFFER;
    if (!h.dead && cmd.lifeFlask) this.drink('life');
    if (!h.dead && cmd.manaFlask) this.drink('mana');
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      h.px = h.x; h.py = h.y;
      for (const e of this.enemies) { e.px = e.x; e.py = e.y; }
      for (const p of this.projectiles) { p.px = p.x; p.py = p.y; }
      return;
    }
    this.time += dt;
    let near = 0;
    for (const e of this.enemies) if (e.alive && Math.abs(e.x - h.x) < BREATH.range && Math.abs(e.y - h.y) < BREATH.range) near++;
    this.packed = near >= BREATH.crowd;
    this.breath = Math.min(BREATH.max, this.breath + dt * (this.packed ? BREATH.packed : BREATH.back));
    this.rebuildGrid();
    if (!h.dead) this.stepHero(cmd, dt);
    else { h.px = h.x; h.py = h.y; }
    this.zone?.map.flowTo(h.x, h.y);
    const thief = this.life?.step(h, dt);
    if (thief) {
      if (thief.caught) this.character.gain(this.data.village.life.thief);
      this.events.push({ type: 'thief', ...thief });
    }
    if (this.scenes.length > 0) stepScenes(this, dt);
    stepPowers(this, dt);
    // Dernière Seconde : le temps ralentit pour tout le monde, sauf pour le héros.
    const slow = dt * foeTime(this);
    for (const e of this.enemies) this.stepEnemy(e, slow);
    this.separate();
    this.stepProjectiles(dt);
    this.stepHazards(slow);
    this.stepEchoes(dt);
    this.stepMarks(dt);
    this.stepTraps(dt);
    this.stepStorms(dt);
    stepRunes(this, dt);
    stepMinions(this, dt);
    stepShadow(this, dt);
    this.enemies = this.enemies.filter((e) => e.alive);
    this.stepWaves(dt);
    stepWinter(this, dt);
    stepShore(this, dt);
    stepSun(this, dt);
    stepBombs(this, dt);
    stepGadgets(this, dt);
    if (!h.dead) { stepAltar(this, dt); if (this.hideout || this.riddle) stepSecrets(this, dt); this.stepZone(dt); }
  }

  private readSlots(cmd: Commands): void {
    const h = this.hero;
    for (let i = 0; i < this.character.loadout.length; i++) {
      const down = i === 0 ? cmd.attack : cmd.slots[i - 1] === true;
      const pressed = down && !this.held[i];
      this.held[i] = down;
      // Touche encore vide : rien à lancer.
      if (this.character.loadout[i] === '') continue;
      // Un appui prime sur tout ; une touche maintenue n'écrase pas une autre commande en attente.
      if (pressed || (down && (!h.buffer || h.buffer.slot === i))) {
        h.buffer = { slot: i, t: BUFFER };
        if (pressed) this.refuse(i, true);
      }
    }
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) this.grid.insert(e);
  }

  private stepWaves(dt: number): void {
    if (!this.autoWaves || this.enemies.length > 0 || this.hero.dead) return;
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;
    this.wave++;
    const count = Math.min(2 + this.wave * 2, 12);
    for (let i = 0; i < count; i++) this.spawn('navet');
    this.waveTimer = 1.5;
  }

  // --- Héros -------------------------------------------------------------------------------

  private stepHero(cmd: Commands, dt: number): void {
    this.aimX = cmd.aimX; this.aimY = cmd.aimY;
    const h = this.hero;
    const def = this.character.hero;
    const s = this.stats;
    h.px = h.x; h.py = h.y;
    const len = exact.hypot(cmd.moveX, cmd.moveY);
    h.aim = exact.atan2(cmd.aimY - h.y, cmd.aimX - h.x);
    h.rollCooldown = Math.max(0, h.rollCooldown - dt);
    h.invulnerable = Math.max(0, h.invulnerable - dt);
    stepAfflictions(h, dt);
    // Colère Noire : la Fureur brûle, sans jamais achever.
    if (this.character.has('colere_noire') && h.fury > def.furyMax / 2) h.life = Math.max(Math.min(1, h.life), h.life - s.life * 0.02 * dt);
    this.leapWindow -= dt;
    this.barkCooldown -= dt;
    this.stepUnleash(dt);
    if (def.furyMoving > 0 && (len > 0 || h.roll)) h.fury = Math.min(def.furyMax, h.fury + def.furyMoving * s.furyGain * dt);
    else if (h.unleashed <= 0 && !this.character.has('furyHold')) h.fury = Math.max(0, h.fury - def.furyDecayPerSecond * (this.character.has('unleash') ? UNLEASH.decay : 1) * dt);
    h.life = Math.min(s.life, h.life + s.lifeRegen * dt);
    h.calm += dt;
    h.momentum = Math.max(0, h.momentum - dt);
    h.tickled = Math.max(0, h.tickled - dt);
    h.relief = Math.max(0, h.relief - dt);
    if (!this.character.has('sneeze')) h.tickle = 0;
    if (h.calm > BARRIER.rest) h.barrier += (s.barrier / BARRIER.fill) * dt;
    h.barrier = Math.min(s.barrier, h.barrier);
    if (this.character.has('zenith') && !h.dead) {
      const before = h.sun;
      h.sun = Math.min(ZENITH.seconds, h.sun + dt);
      if (before < ZENITH.seconds && h.sun >= ZENITH.seconds) this.events.push({ type: 'sunrise', x: h.x, y: h.y });
    } else h.sun = 0;
    h.mana = Math.min(s.mana, h.mana + s.manaRegen * dt);
    h.encore = Math.max(0, h.encore - dt);
    for (const id in h.cooldowns) h.cooldowns[id] = Math.max(0, h.cooldowns[id]! - dt * (h.unleashed > 0 ? UNLEASH.recharge : 1));
    if (h.buff && (h.buff.t -= dt) <= 0) h.buff = null;

    const mx = len > 0 ? cmd.moveX / len : 0;
    const my = len > 0 ? cmd.moveY / len : 0;
    h.moving = len > 0;

    stepMount(this, cmd, dt);
    // Le saut attend la fin d'un geste ou d'une roulade ; il ne protège de rien.
    h.jumpRest = Math.max(0, h.jumpRest - dt);
    if (h.jumpBuffer > 0 && !h.jump && !h.roll && h.jumpRest <= 0 && (!h.attack || h.attack.phase === 'recover')) {
      h.attack = null;
      jump(this, mx, my, def.speed * s.moveSpeed * ridingPace(this) * (h.chilled > 0 ? 1 - AFFLICTION.slow : 1));
    }
    h.jumpBuffer = Math.max(0, h.jumpBuffer - dt);

    // La roulade est prioritaire : elle annule l'attaque en cours.
    if (h.rollBuffer > 0 && !h.roll && !h.jump && h.rollCooldown <= 0) {
      const dx = len > 0 ? mx : exact.cos(h.aim);
      const dy = len > 0 ? my : exact.sin(h.aim);
      dismount(this, 'roll');
      h.roll = { t: 0, dx, dy };
      h.attack = null;
      h.rollBuffer = 0;
      h.rollCooldown = this.rollCooldown;
      h.invulnerable = def.roll.invulnerable;
      this.dodged = this.graced = false;
      h.momentum = MOMENTUM;
      if (this.character.has('ice')) this.ices.push({ x: h.x, y: h.y, t: ICE.seconds });
      this.rolledOver.clear();
      this.events.push({ type: 'roll', x: h.x, y: h.y });
      if (this.character.has('rollBlast')) this.burst(h.x, h.y, 90, 26);
      const arrow = this.character.has('rollVolley') && this.skill('tir_vif');
      if (arrow && arrow.kind === 'shot') this.fan('tir_vif', arrow, h.aim, ROLL_ARROWS, (Math.PI * 2) / ROLL_ARROWS, 1, true);
    }
    h.rollBuffer = Math.max(0, h.rollBuffer - dt);

    let aloft = false;
    if (h.jump) aloft = flying(this, dt);
    else if (h.roll) {
      const speed = def.roll.distance / def.roll.duration;
      h.x += h.roll.dx * speed * dt;
      h.y += h.roll.dy * speed * dt;
      h.roll.t += dt;
      h.slideX = h.slideY = 0;
      if (this.character.has('rollStun')) {
        // Compte comme un coup lourd : il interrompt les attaques annoncées.
        this.source = 'unique';
        this.strike(h.x, h.y, def.radius + 16, { damage: 8, knockback: 60, stagger: 1.2, fury: 0, hitstopMs: 1 }, this.rolledOver);
      }
      if (h.roll.t >= def.roll.duration) {
        h.roll = null;
        rollEnds(this);
        openRiposte(this);
        if (this.character.has('rollSlide')) { h.sled = SNOW.sled.seconds; this.bumped.clear(); }
      }
    } else {
      this.stepAction(cmd, dt);
      const slow = (h.attack && !(this.skill(h.attack.skill).kind === 'shot' && this.character.has('windrun')) ? this.skill(h.attack.skill).moveFactor : 1) * (h.chilled > 0 ? 1 - AFFLICTION.slow : 1);
      if (h.sled > 0) this.sledge(dt);
      const pace = def.speed * s.moveSpeed * ridingPace(this) * slow * (h.sled > 0 ? SNOW.sled.speed : 1), icy = this.slippery(h.x, h.y), k = 1 - exact.exp(-dt / SLIDE.grip);
      h.slideX = icy ? h.slideX + (mx * pace * SLIDE.speed - h.slideX) * k : mx * pace;
      h.slideY = icy ? h.slideY + (my * pace * SLIDE.speed - h.slideY) * k : my * pace;
      h.x += h.slideX * dt;
      h.y += h.slideY * dt;
    }
    if (h.buffer && (h.buffer.t -= dt) <= 0) h.buffer = null;
    if (!aloft) this.collide(h, def.radius);
    stepTrip(this, dt);
    stepScribe(this, exact.hypot(h.x - h.px, h.y - h.py), dt);
  }

  /** Luge de Poche : lancé, le héros bouscule une fois chaque ennemi qu'il croise. */
  private sledge(dt: number): void {
    const h = this.hero, { damage, reach } = SNOW.sled;
    h.sled = Math.max(0, h.sled - dt);
    if (!h.moving) return;
    const source = this.source;
    this.source = 'luge';
    this.strike(h.x, h.y, this.character.hero.radius + reach, { damage, knockback: 210, stagger: 0.6, fury: 0, hitstopMs: 0 }, this.bumped);
    this.source = source;
  }

  slippery(x: number, y: number): boolean {
    return this.zone?.ice?.some((p) => exact.hypot(p.x - x, p.y - y) < p.r) ?? false;
  }

  /** Ouragan : la Fureur pleine se libère. Tout ce qui en coûte devient gratuit, puis elle retombe à zéro. */
  private stepUnleash(dt: number): void {
    const h = this.hero;
    const max = this.character.hero.furyMax;
    if (h.unleashed > 0) {
      h.unleashed -= dt;
      h.fury = h.unleashed > 0 ? max : 0;
      if (h.unleashed <= 0) h.unleashed = 0;
    } else if (h.fury >= max && this.character.has('unleash')) {
      h.unleashed = UNLEASH.seconds;
      this.events.push({ type: 'unleash', x: h.x, y: h.y });
    }
  }

  private addFissure(x: number, y: number): void {
    if (!this.character.has('fissures')) return;
    const p = { x, y };
    this.collide(p, 12);
    this.fissures.push({ ...p, t: FISSURE.seconds });
    if (this.fissures.length > FISSURE.max) this.fissures.shift();
    this.events.push({ type: 'fissure', ...p });
  }

  /** Fait éclater toutes les fissures, l'une après l'autre. */
  private detonate(): void {
    this.fissures.splice(0).forEach(({ x, y }, i) => {
      this.echoes.push({ t: i * 0.07, skill: 'fissure', run: () => this.burst(x, y, FISSURE.radius, FISSURE.damage, 160, 'fissure') });
    });
  }

  /** Part de vitesse qui reste à un ennemi, selon ce sur quoi il marche. */
  grip(e: Enemy): number {
    return this.footing(e) * tempo(e);
  }

  private footing(e: Enemy): number {
    const mire = this.storms.length > 0 && inPuddle(this, e.x, e.y) && this.skill('flaque');
    if (mire && mire.kind === 'storm') return mire.slow ?? 1;
    const night = this.storms.length > 0 && veiled(this, e.x, e.y) && this.skill('voile');
    if (night && night.kind === 'storm') return night.slow ?? 1;
    if (this.fissures.length === 0 || !this.character.has('fissureGrip')) return 1;
    return this.fissures.some((f) => exact.hypot(f.x - e.x, f.y - e.y) < FISSURE.radius) ? FISSURE.slow : 1;
  }

  onIce(e: Enemy): boolean {
    return this.ices.some((p) => exact.hypot(e.x - p.x, e.y - p.y) < ICE.radius + e.def.radius);
  }

  private dropFlower(x: number, y: number, spread: number): void {
    if (!this.character.has('bloom')) return;
    const a = this.rng.range(0, Math.PI * 2);
    const p = { x: x + exact.cos(a) * spread, y: y + exact.sin(a) * spread };
    this.collide(p, 14);
    this.flowers.push({ ...p, t: FLOWER.seconds });
    if (this.flowers.length > FLOWER.max) this.flowers.shift();
  }

  private stepMarks(dt: number): void {
    const h = this.hero;
    this.fissures = this.fissures.filter((f) => (f.t -= dt) > 0);
    this.iceBite -= dt;
    if (this.ices.length > 0 && this.iceBite <= 0) {
      this.iceBite = ICE.every;
      const seen = new Set<Enemy>();
      for (const p of this.ices) this.grid.query(p.x, p.y, ICE.radius + this.maxRadius, (e) => { if (e.alive && !untouchable(e) && e.state !== 'sleep' && exact.hypot(e.x - p.x, e.y - p.y) < ICE.radius + e.def.radius) seen.add(e); });
      for (const e of seen) {
        chill(this, e, e.def.life * AILMENT.cold.frost * (e.elite ? ICE.elite : ICE.cold) * (1 + this.stats.ailment));
        this.harm(e, ICE.damage * (1 + this.stats.increasedDamage) * this.stats.more, 'cold');
      }
    }
    this.ices = this.ices.filter((p) => (p.t -= dt) > 0);
    this.flowers = this.flowers.filter((f) => {
      if (h.dead || exact.hypot(f.x - h.x, f.y - h.y) > FLOWER.pickup) return (f.t -= dt) > 0;
      h.life = Math.min(this.stats.life, h.life + this.stats.life * FLOWER.life);
      this.hasten(FLOWER.haste);
      this.events.push({ type: 'flower', x: f.x, y: f.y });
      return false;
    });
  }

  /** Avance la recharge de toutes les compétences. */
  private hasten(seconds: number): void {
    const c = this.hero.cooldowns;
    for (const id in c) c[id] = Math.max(0, c[id]! - seconds);
  }

  /** Compétence telle qu'elle est jouée, gemmes de soutien comprises. */
  skill(id: string): SkillDef {
    return this.character.skill(id).def;
  }

  /** Effets des gemmes de la compétence qui touche, ou null pour un effet d'unique. */
  private get gemmed(): ActiveSkill | null {
    return this.data.skills[this.source] ? this.character.skill(this.source) : null;
  }

  get rollCooldown(): number {
    return this.character.hero.roll.cooldown * (this.character.has('pied_leger') ? 0.6 : 1) * (1 - this.stats.rollCooldown);
  }

  /** Raison pour laquelle une compétence ne peut pas partir, ou null. */
  private refuse(slot: number, notify = false): 'mana' | 'fury' | 'cooldown' | 'shade' | null {
    const h = this.hero;
    const id = this.character.loadout[slot]!;
    if (id === '') return 'cooldown';
    const skill = this.skill(id);
    const left = h.cooldowns[id] ?? 0;
    const reason = left > BUFFER ? 'cooldown' : h.mana < skill.mana && !this.canBleed(skill.mana) ? 'mana' : h.fury < skill.furyCost ? 'fury' : skill.kind === 'reap' && !ripe(this, skill.radius) ? 'shade' : null;
    if (reason && notify) this.events.push({ type: 'denied', slot, reason });
    return reason ?? (left > 0 ? 'cooldown' : null);
  }

  /** Cœur de Betterave : la mana manquante peut se payer en vie, sans jamais tuer. */
  private canBleed(mana: number): boolean {
    return this.character.has('bloodMagic') && this.hero.life > mana - this.hero.mana + 1;
  }

  /** Explosion déclenchée par un objet unique. Elle n'interrompt pas les attaques et ne donne pas de Fureur. */
  burst(x: number, y: number, radius: number, damage: number, knockback = 180, cause = 'unique', stagger = 0.25): void {
    const source = this.source;
    this.source = cause;
    this.events.push({ type: 'blast', skill: cause, x, y, radius });
    this.strike(x, y, radius, { damage, knockback, stagger, fury: 0, hitstopMs: stagger > 1 ? 1 : 0 }, new Set());
    this.source = source;
  }

  private stepAction(cmd: Commands, dt: number): void {
    const h = this.hero;
    if (!h.attack) {
      h.comboTimer -= dt;
      if (h.comboTimer <= 0) h.nextStep = 0;
      if (h.buffer && !this.refuse(h.buffer.slot)) this.startAction(h.buffer.slot, cmd);
      return;
    }
    const a = h.attack;
    const skill = this.skill(a.skill);
    this.source = a.skill;
    // La vitesse d'attaque accélère les gestes, pas les déplacements.
    const fast = dt * this.stats.attackSpeed * (h.unleashed > 0 ? UNLEASH.speed : 1);
    switch (skill.kind) {
      case 'combo': {
        const swing = skill.steps[a.step]!;
        if (this.stepSwing(a, swing, fast, swing.damage)) {
          h.nextStep = (a.step + 1) % skill.steps.length;
          h.comboTimer = skill.comboWindow;
          h.attack = null;
        }
        break;
      }
      case 'strike':
        if (this.stepSwing(a, skill.swing, fast, skill.swing.damage + a.spent * (skill.damagePerFury ?? 0))) h.attack = null;
        break;
      case 'dash': this.stepDash(a, skill, dt); break;
      case 'spin': this.stepSpin(a, skill, cmd, fast, dt); break;
      case 'leap': this.stepLeap(a, skill, dt); break;
      case 'shell': stepShell(this, a, skill, dt); break;
      case 'fade':
      case 'vault': this.stepVault(a, skill, dt); break;
      case 'wave':
      case 'shout':
      case 'shot':
      case 'trap':
      case 'storm':
      case 'rune':
      case 'summon':
      case 'blot':
      case 'scythe':
      case 'grasp':
      case 'reap':
      case 'orbit':
      case 'whistle':
        a.t += fast;
        if (a.phase === 'windup' && a.t >= skill.windup) {
          a.phase = 'recover'; a.t = 0;
          if (skill.kind === 'wave') {
            this.sendWave(a.skill, skill, a.angle);
          } else if (skill.kind === 'shout') this.shout(a, skill);
          else if (skill.kind === 'shot') this.shoot(a, skill);
          else if (skill.kind === 'trap') this.layTrap(a, skill);
          else if (skill.kind === 'rune') addRune(this, a.toX, a.toY);
          else if (skill.kind === 'summon') summon(this, a);
          else if (skill.kind === 'blot') flourish(this, a, skill);
          else if (skill.kind === 'scythe') throwScythe(this, a, skill);
          else if (skill.kind === 'grasp') grasp(this, a, skill);
          else if (skill.kind === 'reap') reap(this, a, skill);
          else if (skill.kind === 'whistle') blowWhistle(this, a, skill);
          else if (skill.kind === 'orbit') startDance(this, a, skill);
          else this.raiseStorm(a, skill);
        } else if (a.phase === 'recover' && a.t >= skill.recover) h.attack = null;
        break;
    }
  }

  private startAction(slot: number, cmd: Commands): void {
    const h = this.hero;
    if (this.data.mounts.dismount.attack) dismount(this, 'attack');
    const id = this.character.loadout[slot]!;
    const skill = this.skill(id);
    const spent = (skill.kind === 'strike' || skill.kind === 'storm' || skill.kind === 'blot') && skill.consumeAll ? h.fury : skill.furyCost;
    const full = h.fury >= this.character.hero.furyMax - 1;
    const missing = Math.max(0, skill.mana - h.mana);
    h.mana -= skill.mana - missing;
    h.life -= missing;
    h.fury -= spent;
    if (skill.cooldown > 0) h.cooldowns[id] = skill.cooldown;
    if (skill.cooldown + skill.mana + skill.furyCost > 0) tripSkill(this);
    // Les patins d'Odile : la salle en redemande.
    if (skill.cooldown > 0 && h.encore <= 0 && this.character.has('encore')) {
      h.cooldowns[id] = 0;
      h.encore = ENCORE;
      this.events.push({ type: 'encore', x: h.x, y: h.y });
    }
    if (skill.kind === 'leap' && this.leapWindow <= 0 && this.character.has('leapTwice')) {
      h.cooldowns[id] = 0;
      this.leapWindow = skill.cooldown;
    }
    h.buffer = null;
    const a: Action = {
      skill: id, slot, step: skill.kind === 'combo' ? h.nextStep : 0, phase: 'windup', t: 0, angle: h.aim, hit: new Set(),
      fromX: h.x, fromY: h.y, toX: h.x, toY: h.y, spent, full,
    };
    if (skill.kind === 'vault') {
      if (id === 'saut_page') addPuddle(this, h.x, h.y);
      if (this.character.has('pageCreature')) addMinion(this, h.x, h.y);
      if (this.character.has('vaultTrap')) this.setTrap(h.x, h.y, 'piege');
      // Dans le sens de la course ; à l'arrêt, en arrière.
      const len = exact.hypot(cmd.moveX, cmd.moveY);
      this.reach(a, len > 0 ? exact.atan2(cmd.moveY, cmd.moveX) : h.aim + Math.PI, skill.distance);
      h.invulnerable = Math.max(h.invulnerable, skill.duration);
      h.fury = Math.min(this.character.hero.furyMax, h.fury + skill.furyGain * this.stats.furyGain);
      this.fan(id, skill, h.aim, skill.count, skill.spread);
    }
    if (skill.kind === 'fade') {
      leaveDouble(this, h.x, h.y, skill);
      const len = exact.hypot(cmd.moveX, cmd.moveY);
      this.reach(a, len > 0 ? exact.atan2(cmd.moveY, cmd.moveX) : h.aim + Math.PI, skill.distance);
      h.invulnerable = Math.max(h.invulnerable, skill.duration);
      h.fury = Math.min(this.character.hero.furyMax, h.fury + skill.furyGain * this.stats.furyGain);
    }
    if (skill.kind === 'trap' || skill.kind === 'storm' || skill.kind === 'rune' || skill.kind === 'summon' || skill.kind === 'blot') this.reach(a, h.aim, skill.kind === 'storm' && !skill.aimed ? skill.distance : Math.min(skill.distance, exact.hypot(cmd.aimX - h.x, cmd.aimY - h.y)));
    if (skill.kind === 'leap') {
      // Le bond s'arrête devant un mur : il ne fait pas sauter une porte ou un coffre.
      this.reach(a, h.aim, Math.min(skill.distance, exact.hypot(cmd.aimX - h.x, cmd.aimY - h.y)), true);
    }
    if (skill.kind === 'dash' || skill.kind === 'leap' || skill.kind === 'spin' || skill.kind === 'vault' || skill.kind === 'fade' || skill.kind === 'shell') this.events.push({ type: 'cast', skill: id, x: h.x, y: h.y });
    h.attack = a;
    if (slot === 0) onAttack(this);
  }

  /** Vise le point libre le plus éloigné dans une direction. */
  private reach(a: Action, angle: number, distance: number, over = false): void {
    const h = this.hero;
    for (let k = 8; k <= distance; k += 8) {
      const x = h.x + exact.cos(angle) * k, y = h.y + exact.sin(angle) * k;
      if (this.zone && !this.zone.map.clear(h.x, h.y, x, y, this.character.hero.radius, over)) break;
      // Un bond passe au-dessus des murets, mais ne s'y pose pas.
      if (over && !this.isFree(x, y, this.character.hero.radius)) continue;
      a.toX = x; a.toY = y;
    }
  }

  // --- Tisse-Vent --------------------------------------------------------------------------

  /** Lâche des flèches réparties autour d'une direction. */
  private fan(id: string, s: { speed: number; ttl: number; radius: number; hit: HitDef; pierce?: number; chain?: number }, angle: number, count: number, spread: number, power = 1, rolled = false): void {
    const { x, y } = this.hero;
    const hit = power === 1 ? s.hit : weaken(s.hit, s.hit.damage * power);
    for (let i = 0; i < count; i++) {
      this.fireProjectile(x, y, angle + (i - (count - 1) / 2) * spread, s.speed, s.ttl, {
        owner: 'hero', radius: s.radius, hit, skill: id, bounces: this.character.skill(id).bounces, skips: this.character.has('palm') ? 1 : 0, pierce: s.pierce ?? 0, chain: s.chain ?? 0, rolled,
      });
    }
  }

  private shoot(a: Action, skill: Skill<'shot'>): void {
    const h = this.hero;
    let count = skill.count + this.character.skill(a.skill).multi - 1;
    if (h.moving && this.character.has('windrun')) count++;
    const basic = skill.cooldown + skill.mana + skill.furyCost === 0;
    if (basic && this.character.has('fifthVolley') && ++this.shots % 5 === 0) count += 4;
    if (a.skill === 'perce_vent' && a.full && this.character.has('fullTriple')) count += 2;
    if (a.skill === 'volee') this.volley = 0;
    this.fan(a.skill, skill, a.angle, count, skill.spread);
    this.events.push({ type: 'cast', skill: a.skill, x: h.x, y: h.y });
    this.echo(a.skill, (power) => this.fan(a.skill, skill, a.angle, count, skill.spread, power));
  }

  /** Une flèche qui vient de toucher saute vers un autre ennemi, traverse, ou s'arrête. */
  private afterHit(p: Projectile): void {
    if (p.chain > 0) {
      let next: Enemy | null = null;
      let best = CHAIN_REACH;
      this.grid.query(p.x, p.y, CHAIN_REACH, (e) => {
        const d = exact.hypot(e.x - p.x, e.y - p.y);
        if (!e.alive || untouchable(e) || p.seen.has(e.id) || d >= best || (this.zone && !this.zone.map.sees(p.x, p.y, e.x, e.y))) return;
        best = d; next = e;
      });
      if (next) {
        const { x, y } = next as Enemy, speed = exact.hypot(p.vx, p.vy), a = exact.atan2(y - p.y, x - p.x);
        Object.assign(p, { chain: p.chain - 1, vx: exact.cos(a) * speed, vy: exact.sin(a) * speed, ttl: best / speed + 0.1 });
        if (this.character.has('chainMore')) p.hit = { ...p.hit!, damage: p.hit!.damage * 1.2 };
        return;
      }
    }
    if (p.pierce-- <= 0) p.ttl = 0;
  }

  private stepVault(a: Action, skill: Skill<'vault' | 'fade'>, dt: number): void {
    const h = this.hero;
    a.t += dt;
    const k = Math.min(1, a.t / skill.duration);
    h.x = a.fromX + (a.toX - a.fromX) * k;
    h.y = a.fromY + (a.toY - a.fromY) * k;
    if (k >= 1) h.attack = null;
  }

  private layTrap(a: Action, skill: Skill<'trap'>): void {
    this.setTrap(a.toX, a.toY, a.skill, skill);
  }

  private setTrap(x: number, y: number, id: string, skill = this.skill(id)): void {
    if (skill.kind !== 'trap') return;
    const max = this.character.has('trapShot') ? SNARE.max : skill.max;
    this.traps.push({ x, y, t: skill.ttl, arm: skill.arm, skill: id, rearmed: false });
    if (this.traps.length > max) this.traps.shift();
    this.events.push({ type: 'trap', x, y });
  }

  private stepTraps(dt: number): void {
    if (this.traps.length === 0) return;
    const byArrow = this.character.has('trapShot');
    const live: Trap[] = [], chain: Trap[] = [];
    for (const t of this.traps.splice(0)) {
      const skill = this.skill(t.skill);
      t.t -= dt; t.arm -= dt;
      if (t.fuse !== undefined) t.fuse -= dt;
      if (skill.kind !== 'trap' || t.t <= 0) continue;
      const shot = byArrow && t.arm <= 0 && this.projectiles.some((p) => p.active && p.owner === 'hero' && exact.hypot(p.x - t.x, p.y - t.y) < p.radius + 26);
      const stepped = t.arm <= 0 && this.enemies.some((e) => e.alive && !untouchable(e) && e.state !== 'sleep' && exact.hypot(e.x - t.x, e.y - t.y) < skill.trigger + e.def.radius);
      if (!shot && !stepped && !(t.fuse !== undefined && t.fuse <= 0)) { live.push(t); continue; }
      if (byArrow) chain.push(t);
      this.source = t.skill;
      this.events.push({ type: 'blast', skill: t.skill, x: t.x, y: t.y, radius: skill.radius });
      this.strike(t.x, t.y, skill.radius, shot ? { ...skill.hit, damage: skill.hit.damage * SNARE.shot } : skill.hit, new Set());
      if (!t.rearmed && this.character.has('trapRearm')) live.push({ ...t, arm: 0.8, rearmed: true });
    }
    // Un ennemi mort pendant la boucle a pu laisser un piège : il compte dans la limite.
    this.traps.unshift(...live);
    for (const from of chain) for (const t of this.traps) if (t.arm <= 0 && exact.hypot(t.x - from.x, t.y - from.y) < SNARE.link) t.fuse ??= SNARE.fuse;
    if (this.traps.length > SNARE.max) this.traps.length = SNARE.max;
  }

  private raiseStorm(a: Action, skill: Skill<'storm'>): void {
    const { toX: x, toY: y } = a;
    this.storms.push({
      x, y, px: x, py: y, vx: exact.cos(a.angle) * skill.speed, vy: exact.sin(a.angle) * skill.speed, t: skill.ttl + a.spent * skill.ttlPerFury, next: 0, skill: a.skill, radius: skill.radius, since: this.time,
    });
    this.events.push({ type: 'cast', skill: a.skill, x, y });
  }

  private stepStorms(dt: number): void {
    const h = this.hero;
    for (const s of this.storms) {
      const skill = this.skill(s.skill);
      s.t -= dt; s.next -= dt;
      s.px = s.x; s.py = s.y;
      if (skill.kind !== 'storm') { s.t = 0; continue; }
      if (skill.aimed && this.character.has('rainAim')) {
        const dx = this.aimX - s.x, dy = this.aimY - s.y, d = exact.hypot(dx, dy);
        const go = Math.min(d, 300 * dt);
        if (d > 1) { s.x += (dx / d) * go; s.y += (dy / d) * go; }
      } else if (skill.speed > 0 && this.character.has('stormFollow')) {
        // Il traîne un peu derrière elle.
        const k = 1 - exact.exp(-4 * dt);
        s.x += (h.x - s.x) * k; s.y += (h.y - s.y) * k;
      } else {
        const next = { x: s.x + s.vx * dt, y: s.y + s.vy * dt };
        if (this.isFree(next.x, next.y, 12)) Object.assign(s, next);
      }
      if (s.skill === 'siphon') stepSiphon(this, s, dt);
      if (skill.pull > 0) {
        this.grid.query(s.x, s.y, s.radius * 1.4 + this.maxRadius, (e) => {
          const dx = s.x - e.x, dy = s.y - e.y, d = exact.hypot(dx, dy);
          if (!e.alive || e.boss || e.state === 'sleep' || d < 14 || d > s.radius * 1.4) return;
          const pull = (skill.pull * dt) / Math.sqrt(e.def.weight);
          e.x += (dx / d) * pull; e.y += (dy / d) * pull;
          this.collide(e, e.def.radius);
        });
      }
      if (s.next > 0) continue;
      s.next += skill.tick;
      this.source = s.skill;
      this.strike(s.x, s.y, s.radius, skill.hit, new Set());
      if (s.skill === 'voile') stepVeil(this, s);
    }
    if (this.character.has('siphonBurst')) for (const s of this.storms) if (s.t <= 0 && s.skill === 'siphon') this.burst(s.x, s.y, INK.siphon.radius, INK.siphon.damage, 200, 'encre');
    this.storms = this.storms.filter((s) => s.t > 0);
  }

  /** Fait avancer un coup d'épée. Renvoie vrai quand il est terminé. */
  private stepSwing(a: Action, s: SwingDef, dt: number, damage: number): boolean {
    const h = this.hero;
    a.t += dt;
    if (a.phase === 'windup' && a.t >= s.windup) {
      a.phase = 'active'; a.t = 0;
      h.x += exact.cos(a.angle) * s.lunge;
      h.y += exact.sin(a.angle) * s.lunge;
      this.events.push({ type: 'swing', skill: a.skill, power: a.spent / this.character.hero.furyMax, range: s.range, arcDeg: s.arcDeg, heavy: s.hitstopMs > 0, x: h.x, y: h.y, angle: a.angle });
      const skill = this.skill(a.skill);
      if (skill.kind === 'combo' && a.step === skill.steps.length - 1 && this.character.has('finisherBlast')) {
        this.burst(h.x + exact.cos(a.angle) * 70, h.y + exact.sin(a.angle) * 70, 95, 24);
      }
      const finisher = skill.kind === 'combo' && a.step === skill.steps.length - 1;
      if (skill.kind === 'strike' && skill.consumeAll) this.detonate();
      else if (skill.kind === 'strike' || finisher) this.addFissure(h.x + exact.cos(a.angle) * s.range * 0.65, h.y + exact.sin(a.angle) * s.range * 0.65);
      twinSwing(this, a, s.range, s.arcDeg, { ...s, damage });
      const { x, y } = h;
      this.echo(a.skill, (power) => {
        this.events.push({ type: 'swing', skill: a.skill, power: 0, range: s.range, arcDeg: s.arcDeg, heavy: false, x, y, angle: a.angle });
        this.strike(x, y, s.range, weaken(s, damage * power), new Set(), a.angle, (s.arcDeg * Math.PI) / 360);
      });
      const wave = skill.kind === 'strike' && !skill.consumeAll && this.character.has('splitWave') && this.skill('sillon');
      if (wave && wave.kind === 'wave') this.sendWave('sillon', wave, a.angle);
    }
    if (a.phase === 'active') {
      this.strike(h.x, h.y, s.range, { ...s, damage }, a.hit, a.angle, (s.arcDeg * Math.PI) / 360);
      if (a.t >= s.active && a.skill === 'derniere_heure') harvestHour(this, a.hit);
      if (a.t >= s.active) { a.phase = 'recover'; a.t = 0; }
    } else if (a.phase === 'recover' && a.t >= s.recover) return true;
    return false;
  }

  private stepDash(a: Action, skill: Skill<'dash'>, dt: number): void {
    const h = this.hero;
    a.phase = 'active';
    a.t += dt;
    h.x += exact.cos(a.angle) * skill.speed * dt;
    h.y += exact.sin(a.angle) * skill.speed * dt;
    if (this.character.has('dashGuard')) {
      h.invulnerable = Math.max(h.invulnerable, 0.05);
      for (const p of this.projectiles) if (p.active && p.owner === 'enemy' && exact.hypot(p.x - h.x, p.y - h.y) < skill.width) this.freeProjectile(p);
    }
    this.strike(h.x, h.y, skill.width / 2 + this.character.hero.radius, skill.hit, a.hit);
    if (a.t * skill.speed >= skill.distance) h.attack = null;
  }

  private stepSpin(a: Action, skill: Skill<'spin'>, cmd: Commands, fast: number, dt: number): void {
    const h = this.hero;
    a.phase = 'active';
    h.fury -= skill.furyPerSecond * dt;
    a.t += fast;
    if (a.t >= skill.tick) {
      a.t -= skill.tick;
      a.hit.clear();
      this.strike(h.x, h.y, skill.range, this.character.has('spinPull') ? { ...skill.hit, knockback: -110 } : skill.hit, a.hit);
      this.events.push({ type: 'swing', skill: a.skill, power: 0, range: skill.range, arcDeg: 360, heavy: false, x: h.x, y: h.y, angle: h.aim });
    }
    const down = a.slot === 0 ? cmd.attack : cmd.slots[a.slot - 1] === true;
    if (!down || h.fury <= 0) { h.fury = Math.max(0, h.fury); h.attack = null; }
  }

  private stepLeap(a: Action, skill: Skill<'leap'>, dt: number): void {
    const h = this.hero;
    a.t += dt;
    if (a.phase === 'windup') {
      const k = Math.min(1, a.t / skill.duration);
      h.x = a.fromX + (a.toX - a.fromX) * k;
      h.y = a.fromY + (a.toY - a.fromY) * k;
      if (k < 1) return;
      a.phase = 'recover'; a.t = 0;
      this.strike(h.x, h.y, skill.radius, skill.hit, a.hit);
      this.events.push({ type: 'blast', skill: a.skill, x: h.x, y: h.y, radius: skill.radius });
      this.echoBlast(a.skill, skill.radius, skill.hit);
      this.detonate();
    } else if (a.t >= skill.recover) h.attack = null;
  }

  private sendWave(id: string, skill: Skill<'wave'>, angle: number): void {
    const h = this.hero;
    const { multi, bounces } = this.character.skill(id);
    for (let i = 0; i < multi; i++) {
      this.fireProjectile(h.x, h.y, angle + (i - (multi - 1) / 2) * 0.32, skill.speed, skill.ttl, { owner: 'hero', radius: skill.radius, hit: skill.hit, skill: id, bounces });
    }
    this.events.push({ type: 'cast', skill: id, x: h.x, y: h.y });
  }

  private shout(a: Action, skill: Skill<'shout'>): void {
    const h = this.hero;
    h.buff = { more: skill.more, t: skill.duration };
    if (this.character.has('shoutReset')) for (const id in h.cooldowns) if (id !== a.skill) h.cooldowns[id] = 0;
    h.fury = Math.min(this.character.hero.furyMax, h.fury + skill.furyGain);
    this.events.push({ type: 'cast', skill: a.skill, x: h.x, y: h.y }, { type: 'blast', skill: a.skill, x: h.x, y: h.y, radius: skill.radius });
    this.strike(h.x, h.y, skill.radius, skill.hit, a.hit);
    this.echoBlast(a.skill, skill.radius, skill.hit);
    this.detonate();
  }

  /** Programme la répétition d'un coup si la compétence porte la gemme Écho. */
  echo(skill: string, run: (power: number) => void): void {
    const power = this.character.skill(skill).echo;
    if (power > 0) this.echoes.push({ t: ECHO_DELAY, skill, run: () => run(power) });
  }

  /** Programme un effet, attribué à une compétence. */
  delay(t: number, skill: string, run: () => void): void {
    this.echoes.push({ t, skill, run });
  }

  /** Joue des coups au nom d'un pouvoir, sans changer la compétence en cours. */
  as(source: string, run: () => void): void {
    const before = this.source;
    this.source = source;
    run();
    this.source = before;
  }

  /** Assez au calme pour changer de style. */
  get settled(): boolean {
    const h = this.hero;
    return !h.dead && !h.roll && !this.enemies.some((e) => e.alive && e.state !== 'sleep' && !e.hidden && exact.hypot(e.x - h.x, e.y - h.y) < 900);
  }

  /** Change de style, hors combat. La vie garde sa proportion, la ressource repart de zéro. */
  wear(style: string, now = false): boolean {
    const h = this.hero, life = h.life / this.stats.life, mana = h.mana / this.stats.mana;
    if ((!now && !this.settled) || !this.character.wear(style)) return false;
    Object.assign(h, { life: Math.max(1, this.stats.life * life), mana: this.stats.mana * mana, fury: 0, attack: null, buffer: null, buff: null, unleashed: 0, nextStep: 0, barrier: Math.min(h.barrier, this.stats.barrier) });
    this.fissures.length = this.traps.length = this.storms.length = this.runes.length = this.minions.length = 0;
    this.shadow = shadows();
    this.events.push({ type: 'style', style, x: h.x, y: h.y });
    return true;
  }

  newId(): number {
    return this.nextId++;
  }

  private echoBlast(skill: string, radius: number, hit: HitDef): void {
    const { x, y } = this.hero;
    this.echo(skill, (power) => {
      this.events.push({ type: 'blast', skill: 'unique', x, y, radius });
      this.strike(x, y, radius, weaken(hit, hit.damage * power), new Set());
    });
  }

  private stepEchoes(dt: number): void {
    if (this.echoes.length === 0) return;
    const ready = this.echoes.filter((e) => (e.t -= dt) <= 0);
    this.echoes = this.echoes.filter((e) => e.t > 0);
    if (this.hero.dead) return;
    for (const e of ready) { this.source = e.skill; e.run(); }
  }

  /** Touche une fois chaque ennemi du disque, ou du secteur si un demi-angle est donné. */
  strike(x: number, y: number, range: number, hit: HitDef, seen: Set<number>, angle = 0, half = Math.PI, limit = Infinity, from?: { x: number; y: number }): boolean {
    let landed = false;
    if (this.ball || this.race) shove(this, x, y, range, hit, seen, angle, half);
    if (this.bombs.length > 0) bat(this, x, y, range, hit, angle, half);
    if (this.hideout || this.riddle) tap(this, x, y, range, seen, angle, half);
    this.grid.query(x, y, range + this.maxRadius, (e) => {
      if (limit <= 0 || !e.alive || seen.has(e.id) || untouchable(e)) return;
      const dx = e.x - x, dy = e.y - y;
      const d = exact.hypot(dx, dy);
      if (d > range + e.def.radius) return;
      const turn = exact.atan2(dy, dx) - angle;
      if (half < Math.PI && d > e.def.radius && Math.abs(exact.atan2(exact.sin(turn), exact.cos(turn))) > half) return;
      if (this.zone && !this.zone.map.sees(x, y, e.x, e.y)) return;
      seen.add(e.id);
      landed = true;
      limit--;
      // Le recul part du centre du coup, sauf s'il vient d'ailleurs.
      const px = from ? e.x - from.x : dx, py = from ? e.y - from.y : dy, l = exact.hypot(px, py) || 1;
      const tip = atTip(this.source, d, range, half);
      this.tip = tip;
      this.hitEnemy(e, tip ? { ...hit, damage: hit.damage * (1 + SHADE.tip.damage) } : hit, px / l, py / l);
      this.tip = false;
      if (tip) tipped(this, e);
    });
    if (landed) this.reward(hit);
    return landed;
  }

  /** Fige brièvement la scène pour souligner un coup. */
  pause(seconds: number): void {
    const given = Math.min(seconds, this.breath);
    if (given <= this.hitstop) return;
    this.breath -= given - Math.max(0, this.hitstop);
    this.hitstop = given;
  }

  reward(hit: HitDef): void {
    const h = this.hero;
    h.fury = Math.min(this.character.hero.furyMax, h.fury + hit.fury * this.stats.furyGain);
    this.pause(hit.hitstopMs / 1000);
  }

  hitEnemy(e: Enemy, hit: HitDef, nx: number, ny: number): void {
    const h = this.hero;
    const def = this.character.hero;
    const s = this.stats;
    const heavy = hit.hitstopMs > 0;
    const crit = this.rng.next() < s.critChance || (e.life >= e.def.life && this.character.has('firstCrit') && !this.character.has('main_sure'));
    const raw = outgoingDamage({
      base: hit.damage * this.rng.range(0.9, 1.1),
      added: (s.addedDamage * hit.damage) / def.baseDamage,
      increased: [s.increasedDamage, (def.furyDamage * h.fury * (this.character.has('colere_noire') ? 3 : 1)) / def.furyMax,
        e.life < e.def.life * 0.35 ? s.execute : 0, e.life >= e.def.life ? s.opener : 0, e.elite ? s.eliteDamage : 0, h.momentum > 0 ? s.momentum : 0],
      more: [s.more - 1, h.buff?.more ?? 0, e.marked > 0 ? SNARE.marked : 0, this.onIce(e) ? ICE.more : 0, dread(this.source, e), covered(this, h) ? TRIP.brolly.more : 0, this.trip.stunned.has(e.id) ? WHISTLE.more : 0, e.boss && INK.boss.sources.includes(this.source) ? INK.boss.more : 0, this.pact ? this.data.events.altar.wagers.verre.dealt : 0, ...exposed(this, e, heavy), e.dazed ? this.data.scenes.ronde.dazed : 0],
      critMultiplier: crit ? s.critMultiplier : 1,
    });
    // Les éléments ignorent l'armure. Le poison ne blesse que plus tard.
    const gems = this.gemmed;
    const dealt = {} as Shares;
    for (const k of ELEMENTS) dealt[k] = raw * (s[k] + (gems?.elements[k] ?? 0));
    const shell = shielded(e, nx, ny) || guarded(e, nx, ny) || plated(this, e);
    const amount = Math.max(1, Math.round((physicalTaken(raw, e.def.armour) + dealt.cold + dealt.lightning) * (1 - shell) * (e.cheered ? 1 - this.data.scenes.tambour.guard : 1)));
    if (shell > 0) this.events.push({ type: 'shell', x: e.x - nx * e.def.radius, y: e.y - ny * e.def.radius });
    const before = Math.ceil(e.life / (e.def.life * FLOWER.share));
    e.life -= amount;
    if (this.character.has('trapMark') && this.data.skills[this.source]?.kind === 'trap') e.marked = SNARE.mark;
    // Un adversaire coriace fleurit tout au long du combat.
    if (e.elite && e.life > 0 && Math.ceil(e.life / (e.def.life * FLOWER.share)) < before) this.dropFlower(e.x, e.y, e.def.radius + 50);
    if (crit && this.character.has('critHaste')) this.hasten(0.3);
    const leech = s.leech + (gems?.leech ?? 0);
    if (leech > 0 && !h.dead) h.life = Math.min(s.life, h.life + amount * leech);
    if (this.source === 'moisson' || (crit && s.bleed > 0)) wound(e, raw * (s.bleed + (this.source === 'moisson' ? HARVEST.bleed : 0)));
    if (!e.elite && e.life < e.def.life * 0.2 && this.character.has('dernier_souffle')) e.life = 0;
    e.vx += (nx * hit.knockback * 4) / e.def.weight;
    e.vy += (ny * hit.knockback * 4) / e.def.weight;
    if (e.state === 'sleep') this.wake(e, true);
    if (e.boss && this.changePhase(e)) return;
    this.events.push({ type: 'hit', id: e.id, skill: this.source, nx, ny, x: e.x, y: e.y, amount, crit, heavy, elements: ELEMENTS.filter((k) => dealt[k] > 0), ...(this.tip ? { tip: true } : {}) });
    const bare = chip(this, e, heavy), breaks = heavy && e.ail.frozen > 0;
    this.season(e, crit, heavy);
    if (!e.alive) return;
    const frost = breaks || e.life <= 0 ? 0 : this.frostOf(heavy);
    if (frost > 0) chill(this, e, e.def.life * AILMENT.cold.frost * frost);
    if (e.life <= 0) {
      e.ail.charge += dealt.lightning * (1 + s.ailment);
      this.kill(e);
      if (breaks) shatter(this, e, amount);
      return;
    }
    if (breaks) shatter(this, e, amount);
    afflict(this, e, dealt);
    if (!e.alive || e.state === 'broken') return;
    if (e.elite) {
      // Un élite ne chancelle pas : il faut remplir sa jauge de rupture.
      // Un boss assommé contre un mur est plus facile à faire rompre.
      this.strain(e, bare ? e.elite.ruptureMax : amount * (heavy ? 1.5 : 1) * (gems?.rupture ?? 1) * (1 + s.rupture) * (this.source === 'fissure' && this.character.has('fissureGrip') ? 2 : 1) * (e.boss && e.state === 'stagger' ? 2 : 1));
      return;
    }
    // Seul un coup lourd interrompt une attaque annoncée ; un soin cède au moindre coup.
    const busy = e.state === 'active' || (e.state === 'windup' && e.def.attack.kind !== 'heal' && e.def.attack.kind !== 'summon' && e.def.attack.kind !== 'cheer');
    if (heavy || (!busy && !e.def.steadfast)) {
      // Un petit coup n'abrège pas un long étourdissement.
      e.t = e.state === 'stagger' ? Math.max(e.t, hit.stagger) : hit.stagger;
      e.state = 'stagger';
      e.healTarget = null;
    }
    jostled(this, e, heavy, nx, ny);
    fling(this, e, heavy);
  }

  /** Panoplies d'été et d'automne : un coup de compétence peut en appeler un plus gros. */
  private season(e: Enemy, crit: boolean, heavy: boolean): void {
    const h = this.hero;
    if (!this.data.skills[this.source]) return;
    tripHit(this, e, crit);
    if (h.sun >= ZENITH.seconds) {
      h.sun = 0;
      h.buff = { more: Math.max(h.buff?.more ?? 0, ZENITH.more), t: Math.max(h.buff?.t ?? 0, ZENITH.glow) };
      this.echoes.push({ t: 0, skill: 'zenith', run: () => this.burst(e.x, e.y, ZENITH.radius, ZENITH.damage, 260, 'zenith', ZENITH.stagger) });
    }
    if (this.character.has('sneeze') && h.tickled <= 0 && !h.dead) {
      h.tickled = SNEEZE.gap;
      if (++h.tickle >= SNEEZE.hits) {
        h.tickle = 0;
        h.relief = SNEEZE.relief;
        this.echoes.push({ t: 0, skill: 'rhume', run: () => this.burst(h.x, h.y, SNEEZE.radius, SNEEZE.damage, 240, 'rhume', 0.6) });
      }
    }
    if (crit && this.character.has('harvest') && (h.sheaves += heavy ? 2 : 1) >= HARVEST.crits) {
      h.sheaves = 0;
      if (!h.dead) h.life = Math.min(this.stats.life, h.life + this.stats.life * HARVEST.life);
      this.echoes.push({ t: 0, skill: 'moisson', run: () => this.burst(e.x, e.y, HARVEST.radius, HARVEST.damage, 90, 'moisson') });
    }
  }

  /** Part du gel qu'apporte le coup en cours, selon l'équipement. À 1, il gèle d'un coup. */
  private frostOf(heavy: boolean): number {
    const c = this.character, kind = this.data.skills[this.source]?.kind;
    if (this.source === 'rhume' || this.source === 'bouillotte') return 1.01;
    if (kind === 'trap' && c.has('trapFrost')) return 1.01;
    if (kind && heavy && c.has('heavyFrost')) return 1.01;
    return this.source === 'flaque' && c.has('puddleFrost') ? SNOW.puddle : 0;
  }

  /** Haut-de-forme du Bonhomme : un ennemi vaincu se défait en boules de neige qui filent vers ses voisins. */
  private snowballs(e: Enemy): void {
    const b = SNOW.balls, far = (o: Enemy) => exact.hypot(o.x - e.x, o.y - e.y);
    const near = this.enemies.filter((o) => o.alive && o.state !== 'sleep' && !untouchable(o) && far(o) < b.reach && (!this.zone || this.zone.map.sees(e.x, e.y, o.x, o.y))).sort((p, q) => far(p) - far(q));
    if (near.length === 0) return;
    for (let i = 0; i < b.count; i++) {
      const o = near[i % near.length]!;
      this.fireProjectile(e.x, e.y, exact.atan2(o.y - e.y, o.x - e.x) + (near.length < 2 ? (i - 0.5) * 0.16 : 0), b.speed, b.reach / b.speed + 0.1, { owner: 'hero', skill: 'boule_neige', radius: 14, pierce: 0, hit: { damage: b.damage, knockback: 90, stagger: 0.3, fury: 0, hitstopMs: 0 } });
    }
  }

  /** Dégâts d'un effet élémentaire : ni recul, ni critique, ni jauge de rupture. */
  harm(e: Enemy, amount: number, element: Element | 'bleed'): void {
    if (!e.alive || untouchable(e)) return;
    if (e.guest) this.wake(e, true);
    const n = Math.max(1, Math.round(amount));
    e.life -= n;
    this.events.push({ type: 'harm', id: e.id, element, x: e.x, y: e.y, amount: n, fatal: e.life <= 0 });
    if ((e.boss && this.changePhase(e)) || e.life > 0) return;
    const source = this.source;
    this.source = element;
    this.kill(e);
    this.source = source;
  }

  /** Passe à la phase suivante si le seuil est franchi. Le surplus de dégâts est perdu. */
  private changePhase(e: Enemy): boolean {
    const b = e.boss!;
    const h = this.hero;
    const floor = e.def.life * b.def.phases[b.phase]!.until;
    if (b.phase >= b.def.phases.length - 1 || e.life > floor) return false;
    e.life = floor;
    e.elite!.rupture = 0;
    e.state = 'recover';
    Object.assign(b, { phase: b.phase + 1, step: 0, attack: null, charges: 0, buoys: [], transition: b.def.transition });
    // Un moment pour souffler : le sol se vide et les fioles se remplissent.
    this.hazards.length = 0;
    for (const p of this.projectiles) if (p.active && p.owner === 'enemy') this.freeProjectile(p);
    h.lifeCharges = h.manaCharges = this.character.flaskMax;
    this.events.push({ type: 'phase', phase: b.phase + 1, x: e.x, y: e.y });
    return true;
  }

  /** Un niveau gagné remet le héros d'aplomb. */
  learn(xp: number): void {
    const c = this.character;
    if (c.gainXp(xp) <= 0 || this.hero.dead) return;
    this.hero.life = this.stats.life;
    this.hero.mana = this.stats.mana;
    this.events.push({ type: 'levelUp', level: c.level, renown: c.renown });
  }

  /** Expérience, graines et gemmes d'un ennemi vaincu. */
  private grow(e: Enemy): void {
    const c = this.character;
    const p = this.character.hero.progress;
    const rng = this.lootRng;
    const ordinary = !e.elite;
    this.learn(e.def.xp * (e.elite && !e.boss ? 4 : 1) * (1 + p.xpPerZoneLevel * (this.level - 1)) * (1 + this.stats.xpGain));
    kindle(this, e);
    if (e.pack === ADDS || e.pack === WAGERED || e.treasure) return;
    this.addSeeds(e.boss ? 6 : ordinary ? Number(rng.next() < 0.02) : 1);
    for (let i = e.boss ? 2 : Number(rng.next() < (ordinary ? 0.008 : 0.12)); i > 0; i--) this.addGem(e.x, e.y);
    const { ordinary: common, elite, boss } = this.data.crafting.drops;
    const found: Cost = e.boss ? boss : e.elite ? elite : rng.next() < common.chance ? { [common.material]: 1 } : {};
    if (Object.keys(found).length === 0) return;
    c.gain(found);
    this.events.push({ type: 'materials', found });
  }

  addSeeds(count: number): void {
    if (count === 0) return;
    this.character.seeds += count;
    this.events.push({ type: 'seeds', count });
  }

  addGem(x: number, y: number): void {
    this.events.push({ type: 'gem', gem: this.character.findGem(this.lootRng), x, y });
  }

  private kill(e: Enemy): void {
    const h = this.hero;
    const f = this.character.hero.flasks;
    e.alive = false;
    this.kills++;
    stoke(this);
    if (this.character.has('foulee')) h.rollCooldown = 0;
    const charge = f.chargePerKill * (this.character.has('gosier') ? 0.5 : 1);
    h.lifeCharges = Math.min(this.character.flaskMax, h.lifeCharges + charge);
    h.manaCharges = Math.min(this.character.flaskMax, h.manaCharges + charge);
    if (!h.dead) h.life = Math.min(this.stats.life, h.life + this.stats.lifeOnKill);
    h.mana = Math.min(this.stats.mana, h.mana + this.stats.manaOnKill);
    this.events.push({ type: 'kill', id: e.id, kind: e.kind, vx: e.vx, vy: e.vy, x: e.x, y: e.y });
    for (const id of e.elite?.mods ?? []) {
      const attack = this.data.elites.modifiers[id]!.explosion;
      if (!attack) continue;
      this.hazards.push({ x: e.x, y: e.y, t: attack.telegraph, telegraph: attack.telegraph, radius: attack.radius, inner: 0, damage: attack.damage, type: attack.type });
      this.events.push({ type: 'telegraph', x: e.x, y: e.y });
    }
    if (this.data.skills[this.source]?.kind === 'dash' && this.character.has('dashReset')) h.cooldowns[this.source] = 0;
    const word = this.data.skills[this.source];
    if (word?.kind === 'strike' && word.consumeAll && h.attack?.skill === this.source && this.refunded !== h.attack && this.character.has('wordRefund')) {
      this.refunded = h.attack;
      h.fury = Math.min(this.character.hero.furyMax, h.fury + h.attack.spent / 2);
    }
    if (h.unleashed > 0 && this.character.has('unleashKills')) h.unleashed = Math.min(UNLEASH.seconds, h.unleashed + UNLEASH.perKill);
    if (e.marked > 0 && this.character.has('trapMark') && this.traps.length < SNARE.max) this.setTrap(e.x, e.y, 'piege');
    if (this.source === 'trait_plume' && this.character.has('boltPuddle')) addPuddle(this, e.x, e.y);
    if (this.source === 'gribouillis' && this.character.has('killRune')) addRune(this, e.x, e.y);
    if (e.def.splits) this.split(e);
    this.leave(e);
    fallen(this, e);
    silence(this, e);
    if (this.source !== 'boule_neige' && this.character.has('snowKill')) this.snowballs(e);
    this.dropFlower(e.x, e.y, 30);
    lastBreath(this, e);
    mourn(this, e);
    const deathBlast = this.gemmed?.deathBlast ?? 0;
    if (deathBlast > 0) this.burst(e.x, e.y, 90, deathBlast, 120);
    if (this.character.has('corpseBlast') && this.rng.next() < 1 / 3) this.burst(e.x, e.y, 95, 26, 120);
    if (!this.zone) return;
    if (this.trial) { if (e.boss) this.bossDown(e); return; }
    this.grow(e);
    if (!e.mother) this.quest('kill', e.kind);
    if (e.elite && !e.boss) this.quest('elite');
    if (e.boss) { conquer(this, e.kind); rummage(this, 'boss', e.kind); this.bossDown(e); return; }
    if (e.treasure) { burstTreasure(this, e); return; }
    if (e.pack === ADDS || e.pack === WAGERED) return;
    if (e.elite) search(this, 'elite');
    rummage(this, e.elite ? 'elite' : 'enemy');
    if (e.golden) {
      const g = this.data.events.golden;
      this.dropRandom(e.x, e.y, g.bonus, g.unique, g.set);
      if (e.elite) { this.drop(this.loot('rare'), e.x, e.y); this.addGem(e.x, e.y); }
    }
    if (e.elite) for (let i = this.lootRng.int(2, 3) + (this.zone?.risk ? this.data.village.risk.eliteItems : e.elite.mods.length - 1); i > 0; i--) this.dropRandom(e.x, e.y, 0.25, 0.035);
    else if (!e.golden && this.lootRng.next() < e.def.loot) this.dropRandom(e.x, e.y);
  }

  /** Un bonhomme de neige vaincu se défait en boules, qui comptent dans sa meute. */
  private split(e: Enemy): void {
    const { kind, count } = e.def.splits!;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.6, p = { x: e.x + exact.cos(a) * 34, y: e.y + exact.sin(a) * 34 };
      this.collide(p, 18);
      const o = this.spawn(kind, p.x, p.y);
      Object.assign(o, { pack: e.pack, homeX: e.homeX, homeY: e.homeY, vx: exact.cos(a) * 260, vy: exact.sin(a) * 260, cooldown: 0.9 });
    }
    this.events.push({ type: 'split', x: e.x, y: e.y });
  }

  /** Ce que laisse un monstre de la Plage : un éclat annoncé, ou une flaque fraîche. */
  private leave(e: Enemy): void {
    const { bursts, melts } = e.def;
    if (bursts) {
      const damage = bursts.damage * scaling((this.zone && this.data.zones[this.zone.id]) || undefined, this.level).damage;
      this.hazards.push({ x: e.x, y: e.y, t: bursts.telegraph, telegraph: bursts.telegraph, radius: bursts.radius, inner: 0, damage, type: bursts.type });
      this.events.push({ type: 'telegraph', x: e.x, y: e.y });
    }
    if (melts) {
      this.slush.push({ x: e.x, y: e.y, r: melts.radius, t: melts.seconds });
      this.events.push({ type: 'melt', x: e.x, y: e.y });
    }
  }

  /** Un château de sable fait sortir ses crabes : ni butin, ni expérience. */
  private hatch(e: Enemy): void {
    const atk = e.def.attack;
    if (atk.kind !== 'summon') return;
    for (let i = 0; i < atk.count; i++) {
      const a = e.angle + (i - (atk.count - 1) / 2) * 1.1, p = { x: e.x + exact.cos(a) * (e.def.radius + 22), y: e.y + exact.sin(a) * (e.def.radius + 22) };
      this.collide(p, 18);
      const o = this.spawn(atk.monster, p.x, p.y);
      o.def = { ...o.def, xp: 0, loot: 0 };
      Object.assign(o, { mother: e.id, pack: e.pack, homeX: e.homeX, homeY: e.homeY, vx: exact.cos(a) * 200, vy: exact.sin(a) * 200, cooldown: 0.9 });
      e.brood = (e.brood ?? 0) + 1;
      this.events.push({ type: 'hatch', x: p.x, y: p.y });
    }
  }

  /** Vrai s'il peut encore faire naître des monstres maintenant. */
  private fertile(e: Enemy): boolean {
    const atk = e.def.attack;
    return atk.kind === 'summon' && (e.brood ?? 0) < atk.total && this.enemies.filter((o) => o.alive && o.mother === e.id).length + atk.count <= atk.limit;
  }

  /** Fin du boss : ses renforts tombent avec lui et il lâche un butin garanti. */
  private bossDown(e: Enemy): void {
    this.hazards.length = 0;
    for (const p of this.projectiles) if (p.active && p.owner === 'enemy') this.freeProjectile(p);
    for (const o of this.enemies) {
      if (!o.alive || o.pack !== ADDS) continue;
      o.alive = false;
      this.events.push({ type: 'kill', id: o.id, kind: o.kind, vx: 0, vy: 0, x: o.x, y: o.y });
    }
    this.events.push({ type: 'bossDown', x: e.x, y: e.y });
    if (this.trial) return;
    this.quest('boss', e.kind);
    for (const rarity of ['unique', 'set', 'rare', 'rare'] as const) this.drop(this.loot(rarity, e.kind), e.x, e.y);
  }

  private drink(kind: 'life' | 'mana'): void {
    const h = this.hero;
    const f = this.character.hero.flasks;
    const max = this.stats[kind];
    const charges = kind === 'life' ? h.lifeCharges : h.manaCharges;
    if (charges < f.cost || (h[kind] >= max && !(kind === 'life' && h.poison > 0) && !this.character.has('flaskFury'))) return;
    h[kind] = Math.min(max, h[kind] + max * (kind === 'life' ? f.lifeRatio : f.manaRatio) * (this.character.has('gosier') ? 2 : 1) * (1 + this.stats.flaskPower));
    if (kind === 'life') { h.lifeCharges -= f.cost; h.poison = h.poisoned = 0; }
    else h.manaCharges -= f.cost;
    if (this.character.has('flaskFury')) h.fury = this.character.hero.furyMax;
    this.events.push({ type: 'flask', kind });
    if (this.character.has('flaskFreeze')) this.burst(h.x, h.y, SNOW.flask.radius, SNOW.flask.damage, 120, 'bouillotte', 0.4);
  }

  // --- Butin et zone -----------------------------------------------------------------------

  dropRandom(x: number, y: number, bonus = 0, unique = 0.01, set = 0): void {
    const deal = this.data.events.altar.wagers.verre;
    const luck = (1 + this.stats.find) * scaling(this.zone ? this.data.zones[this.zone.id] : undefined, this.level).luck * (this.pact ? deal.luck : 1);
    this.drop(this.loot(rollRarity(this.lootRng, bonus + this.stats.find + (this.pact ? deal.find : 0), unique * luck, set * luck)), x, y);
  }

  /** Pose un objet au sol, un peu écarté pour ne pas empiler les étiquettes. */
  drop(item: Item, x: number, y: number, held = false): void {
    const a = this.lootRng.range(0, Math.PI * 2), d = held ? 0 : this.lootRng.range(10, 46);
    const p = { x: x + exact.cos(a) * d, y: y + exact.sin(a) * d };
    this.collide(p, 12);
    this.items.push({ id: this.nextId++, ...p, item, held });
    this.events.push({ type: 'drop', rarity: item.rarity, ...p });
  }

  /** Objet trouvé ici : certaines régions, et leur boss, ont leur propre butin. */
  loot(rarity: Rarity, boss?: string): Item {
    return this.character.createItem(this.lootRng, this.level, rarity, this.zone?.id, boss);
  }

  debugItem(rarity: Rarity): void {
    this.drop(this.loot(rarity), this.hero.x, this.hero.y);
  }

  shown(g: GroundItem): boolean {
    return RARITIES.indexOf(g.item.rarity) >= RARITIES.indexOf(this.lootFilter);
  }

  private stepZone(dt: number): void {
    const h = this.hero;
    this.bagWarning -= dt;
    this.items = this.items.filter((g) => {
      const d = exact.hypot(g.x - h.x, g.y - h.y);
      if (g.held) { if (d > PICKUP * 1.3) g.held = false; return true; }
      if (d > PICKUP || !this.shown(g)) return true;
      if (recycledOnPickup(this.data, this.character, g.item)) {
        const cost = salvageValue(this.data, g.item);
        this.character.gain(cost);
        this.events.push({ type: 'scrapped', cost });
        return false;
      }
      if (this.character.add(g.item)) { this.events.push({ type: 'pickup', item: g.item, better: compare(this.data, this.character, g.item).verdict === 'up' }); return false; }
      if (this.bagWarning <= 0) { this.events.push({ type: 'bagFull' }); this.bagWarning = 2; }
      return true;
    });
    const zone = this.zone;
    if (!zone) return;
    const room = zone.rooms.findIndex((r) => r.gx === Math.floor(h.x / zone.roomSize) && r.gy === Math.floor(h.y / zone.roomSize));
    if (room >= 0) this.visited.add(room);
    zone.chests.forEach((c, i) => {
      if (this.openedChests.has(i) || exact.hypot(c.x - h.x, c.y - h.y) > 70 || !this.packDefeated(c.pack)) return;
      this.openedChests.add(i);
      this.events.push({ type: 'chest', x: c.x, y: c.y });
      this.quest('chest');
      search(this, 'chest');
      rummage(this, 'chest');
      for (let k = this.data.zones[zone.id]!.chestItems + (zone.risk ? this.data.village.risk.chestItems : 0); k > 0; k--) this.dropRandom(c.x, c.y, 0.35, 0.14, 0.03);
      this.addSeeds(3);
      // Le premier coffre donne toujours une gemme : autant découvrir le système tôt.
      if (Object.keys(this.character.gems).length === 0 || this.lootRng.next() < 0.5) this.addGem(c.x, c.y);
    });
    for (let i = this.finds.length - 1; i >= 0; i--) {
      const f = this.finds[i]!;
      if (exact.hypot(f.x - h.x, f.y - h.y) > 52) continue;
      this.finds.splice(i, 1);
      this.events.push({ type: 'found', what: f.what, x: f.x, y: f.y });
      this.quest('find', f.what);
    }
    if (!this.finished && this.exitOpen && exact.hypot(zone.exit.x - h.x, zone.exit.y - h.y) < 40) {
      this.finished = true;
      if (!this.peaceful && this.falls === 0) this.quest('clean');
      this.events.push({ type: 'exit' });
    }
  }

  packDefeated(pack: number): boolean {
    return !this.enemies.some((e) => e.alive && e.pack === pack);
  }

  get exitOpen(): boolean {
    return this.zone !== null && this.packDefeated(this.zone.exitPack);
  }

  // --- Ennemis -----------------------------------------------------------------------------

  /** Réveille un monstre et toute sa meute. */
  private wake(e: Enemy, struck = false): void {
    if (e.guest) spoil(this);
    if (e.treasure) this.events.push({ type: 'treasure', what: 'spotted', x: e.x, y: e.y });
    if (e.boss) this.events.push({ type: 'roar', x: e.x, y: e.y });
    for (const o of this.enemies) {
      if (o !== e && (o.pack !== e.pack || o.pack === 0)) continue;
      if (o.state === 'sleep') o.state = 'approach';
    }
    rouse(this, e, struck);
  }

  private stepEnemy(e: Enemy, dt: number): void {
    if (!e.alive) return;
    const h = this.hero;
    const atk = e.def.attack;
    e.px = e.x; e.py = e.y;
    const dx = h.x - e.x, dy = h.y - e.y;
    const d = exact.hypot(dx, dy) || 1;
    if (e.state === 'sleep') {
      if (h.dead || !notices(this, e, d, e.boss ? BOSS_AGGRO : AGGRO)) return;
      this.wake(e);
    }
    if (e.def.rooted) { e.x = e.homeX; e.y = e.homeY; e.vx = e.vy = 0; }
    if (e.dazed && (e.dazed -= dt) <= 0) delete e.dazed;
    if (e.hidden && (e.state !== 'recover' || e.t <= this.data.scenes.embuscade.rise)) pop(this, e);
    if (e.cheered && (e.cheered -= dt) <= 0) delete e.cheered;
    // Recul amorti.
    e.x += e.vx * dt; e.y += e.vy * dt;
    const damp = exact.exp(-12 * dt);
    e.vx *= damp; e.vy *= damp;
    const pace = dt * tempo(e);
    e.cooldown = Math.max(0, e.cooldown - pace);
    e.marked = Math.max(0, e.marked - dt);
    if (e.moves) e.moves.wait -= pace;
    if (e.hop) e.hop = Math.max(0, e.hop - dt);
    if (stepAilments(this, e, dt)) { if (e.alive) this.collide(e, e.def.radius); return; }
    if (e.boss) { stepBoss(this, e, this.bossDamage, dt); return; }
    if (e.treasure) { if (!h.dead) stepTreasure(this, e, dt); this.collide(e, e.def.radius); return; }
    if (carried(this, e, dt)) return;
    if (e.elite && !h.dead && stepChampion(this, e, d, dt)) { this.collide(e, e.def.radius); return; }

    if (vaulting(this, e, dt)) return;
    switch (e.state) {
      case 'approach':
        if (!h.dead) this.approach(e, dx / d, dy / d, d, dt);
        break;
      case 'windup':
        e.t -= dt;
        if (atk.kind === 'heal' && !e.healTarget?.alive) { e.state = 'approach'; break; }
        if (e.t <= 0) this.release(e);
        break;
      case 'active':
        if (atk.kind === 'leap') this.stepLeapAt(e, dt);
        else if (atk.kind === 'shoot') { if (sweep(this, e, volley(e.angle, atk), dt)) { e.state = 'recover'; e.t = atk.recover; } }
        else this.stepCharge(e, dt);
        break;
      case 'recover':
      case 'stagger':
      case 'broken':
        e.t -= e.state === 'recover' ? pace : dt;
        if (e.t <= 0) {
          if (e.state === 'recover') e.cooldown = atk.cooldown;
          e.state = 'approach';
        }
        break;
    }
    this.collide(e, e.slim && e.state === 'approach' ? Math.min(e.def.radius, SLIM) : e.def.radius);
  }

  /** Remplit la jauge de rupture. Vrai si elle cède. */
  strain(e: Enemy, amount: number): boolean {
    const h = this.hero;
    if (!e.elite || e.state === 'broken') return false;
    e.elite.rupture += amount;
    if (e.elite.rupture < e.elite.ruptureMax) return false;
    e.elite.rupture = 0;
    e.state = 'broken';
    e.t = this.data.elites.ruptureSeconds;
    e.healTarget = null;
    h.lifeCharges = h.manaCharges = this.character.flaskMax;
    if (e.boss) { e.boss.attack = null; e.boss.charges = 0; this.hazards.length = 0; }
    if (this.character.has('ruptureReset')) { h.cooldowns = {}; h.fury = this.character.hero.furyMax; }
    this.events.push({ type: 'rupture', x: e.x, y: e.y });
    return true;
  }

  private approach(e: Enemy, nx: number, ny: number, d: number, dt: number): void {
    const h = this.hero;
    const map = this.zone?.map;
    const walk = !map || map.clear(e.x, e.y, h.x, h.y, e.def.radius * 0.7), main = e.def.attack.kind;
    // Par-dessus l'eau, on tire, mais on ne passe pas.
    e.slim = !walk;
    const direct = walk || ((main === 'shoot' || main === 'lob') && map.sees(e.x, e.y, h.x, h.y));
    const manege = manage(this, e, nx, ny, d, direct, dt);
    if (manege === 'held' || e.state !== 'approach') return;
    if (manege === 'own') e.again = 0;
    else if (e.moves) {
      // La seconde attaque passe en premier quand elle est prête et à bonne distance.
      const s = e.def.second!, ready = e.moves.wait <= 0 && e.cooldown <= 0 && direct && d >= s.near && d <= s.far;
      e.def.attack = ready ? e.moves.second : e.way?.main ?? e.moves.main;
      e.again = ready && 'repeat' in s.attack ? s.attack.repeat ?? 0 : 0;
      if (ready) {
        e.moves.wait = s.every * this.rng.range(0.8, 1.25);
        // Chacun son tour : jamais toute une bande d'un coup.
        for (const o of this.enemies) if (o !== e && o.moves && o.kind === e.kind) o.moves.wait = Math.max(o.moves.wait, 0.7);
      }
    }
    const shy = e.def.skittish;
    if (shy && direct && d < shy.within && !e.hop) {
      e.hop = shy.every;
      e.vx -= nx * shy.push; e.vy -= ny * shy.push;
      this.events.push({ type: 'hop', x: e.x, y: e.y, id: e.id });
    }
    const atk = e.def.attack;
    let healing: Enemy | null = null;
    if (atk.kind === 'heal' && e.cooldown <= 0) {
      let worst = 0.85;
      this.grid.query(e.x, e.y, atk.triggerRange, (o) => {
        const share = o.life / o.def.life;
        if (o === e || !o.alive || share >= worst || exact.hypot(o.x - e.x, o.y - e.y) > atk.triggerRange) return;
        worst = share; healing = o;
      });
    }
    if (healing || (atk.kind !== 'heal' && (atk.kind !== 'summon' || this.fertile(e)) && (atk.kind !== 'cheer' || this.enemies.some((o) => o !== e && o.alive && o.pack === e.pack)) && (direct || e.def.rooted) && d <= atk.triggerRange && e.cooldown <= 0)) {
      this.announce(e, nx, ny, healing);
      return;
    }
    if (e.def.rooted) return;
    let mx = nx, my = ny;
    const steer = e.way?.steer;
    if (steer) { mx = steer.x; my = steer.y; }
    else if (!direct || (!walk && 'keepDistance' in atk && d >= atk.keepDistance * 1.2)) {
      const over = e.way?.on || e.way?.stack ? null : vaults(this, e, nx, ny, d);
      if (over === 'jump') return;
      const next = over ? null : map!.next(e.x, e.y);
      if (next) {
        const l = exact.hypot(next.x - e.x, next.y - e.y) || 1;
        mx = (next.x - e.x) / l; my = (next.y - e.y) / l;
      }
    } else if (atk.kind === 'shoot' || atk.kind === 'lob' || atk.kind === 'heal' || atk.kind === 'summon') {
      // Garde ses distances. Une soigneuse sans allié ne fuit plus et vient au contact : la chercher pour ouvrir un coffre serait pénible.
      const alone = (atk.kind === 'heal' || atk.kind === 'summon') && !this.enemies.some((o) => o !== e && o.alive && o.state !== 'sleep' && o.kind !== e.kind);
      if (d < atk.keepDistance * 0.8 && !alone) { mx = -nx; my = -ny; }
      else if (alone ? d <= e.def.radius + this.character.hero.radius + 6 : d < atk.keepDistance * 1.2) return;
    } else if (d <= e.def.radius + this.character.hero.radius + 6) return;
    const speed = e.def.speed * (steer?.speed ?? 1) * (e.elite?.trail?.speed ?? 1) * this.grip(e) * (e.cheered ? this.data.scenes.tambour.speed : 1);
    e.x += mx * speed * dt;
    e.y += my * speed * dt;
  }

  /** Annonce l'attaque en cours. La cible est figée ici : sortir de la zone suffit à esquiver. */
  announce(e: Enemy, nx: number, ny: number, healing: Enemy | null = null): void {
    const atk = e.def.attack, h = this.hero;
    e.state = 'windup';
    e.t = atk.telegraph;
    e.angle = exact.atan2(ny, nx);
    e.healTarget = healing;
    const reach = atk.kind === 'slam' ? atk.offset : 0;
    e.targetX = atk.kind === 'lob' || atk.kind === 'leap' ? h.x : e.x + nx * reach;
    e.targetY = atk.kind === 'lob' || atk.kind === 'leap' ? h.y : e.y + ny * reach;
    if (!healing) this.events.push({ type: 'telegraph', x: e.targetX, y: e.targetY });
  }

  /** Fin de l'annonce : l'attaque part. */
  private release(e: Enemy): void {
    const atk = e.def.attack;
    e.state = 'recover';
    e.t = atk.recover;
    switch (atk.kind) {
      case 'slam':
      case 'lob':
        this.events.push({ type: 'slam', x: e.targetX, y: e.targetY, radius: atk.radius, element: atk.type });
        if (exact.hypot(this.hero.x - e.targetX, this.hero.y - e.targetY) <= atk.radius) this.hurt(atk.damage, atk.type);
        if (atk.kind === 'lob') this.pepper(e, atk);
        break;
      case 'leap':
        e.state = 'active';
        e.t = atk.time;
        this.events.push({ type: 'pounce', x: e.x, y: e.y, under: atk.under === true, id: e.id });
        break;
      case 'timber': {
        const x = this.hero.x - e.x, y = this.hero.y - e.y, along = exact.cos(e.angle) * x + exact.sin(e.angle) * y, side = Math.abs(-exact.sin(e.angle) * x + exact.cos(e.angle) * y);
        if (along > -20 && along <= atk.length && side <= atk.width / 2) this.hurt(atk.damage, atk.type);
        topple(this, e, true);
        break;
      }
      case 'summon': this.hatch(e); break;
      case 'cheer': cheer(this, e); break;
      case 'shoot':
        if (atk.sweep && e.way) { e.state = 'active'; e.t = atk.sweep; e.way.shots = 0; break; }
        for (const angle of volley(e.angle, atk)) this.fireProjectile(e.x, e.y, angle, atk.speed, atk.range / atk.speed, { owner: 'enemy', radius: atk.radius, damage: atk.damage, type: atk.type });
        this.events.push({ type: 'shoot', x: e.x, y: e.y });
        break;
      case 'charge':
        e.state = 'active';
        e.t = atk.length / atk.speed;
        e.struck = false;
        this.events.push({ type: 'rush', x: e.x, y: e.y });
        break;
      case 'heal': {
        const o = e.healTarget!;
        // Un élite ne reçoit qu'un soin de monstre ordinaire, sinon le combat s'éternise.
        const amount = Math.min(o.def.life - o.life, (o.def.life * atk.ratio) / (o.elite ? this.data.elites.life : 1));
        o.life += amount;
        e.healTarget = null;
        this.events.push({ type: 'heal', x: o.x, y: o.y, amount: Math.round(amount) });
        break;
      }
    }
  }

  private stepCharge(e: Enemy, dt: number): void {
    const atk = e.def.attack;
    if (atk.kind !== 'charge') return;
    const h = this.hero;
    e.t -= dt;
    e.x += exact.cos(e.angle) * atk.speed * dt;
    e.y += exact.sin(e.angle) * atk.speed * dt;
    // Le même couloir que celui dessiné à l'annonce.
    if (!e.struck && exact.hypot(h.x - e.x, h.y - e.y) <= atk.width / 2) {
      e.struck = true;
      this.hurt(atk.damage, atk.type);
    }
    plough(this, e);
    const before = { x: e.x, y: e.y };
    this.collide(e, e.def.radius);
    // Un vrai choc de face, pas un frôlement.
    if ((before.x - e.x) * exact.cos(e.angle) + (before.y - e.y) * exact.sin(e.angle) > atk.speed * dt * 0.6) {
      e.state = 'stagger';
      e.t = atk.crashStagger;
      this.events.push({ type: 'crash', x: e.x, y: e.y });
      landed(this, e, true);
    } else if (e.t <= 0 && !this.encore(e)) {
      e.state = 'recover';
      e.t = atk.recover;
      landed(this, e, false);
    }
  }

  /** Enchaîne sur un nouveau coup annoncé, s'il en reste. */
  private encore(e: Enemy): boolean {
    const h = this.hero, atk = e.def.attack;
    if (!e.again || h.dead) return false;
    e.again--;
    if (exact.hypot(h.x - e.x, h.y - e.y) > atk.triggerRange || (this.zone && !this.zone.map.clear(e.x, e.y, h.x, h.y, e.def.radius * 0.7))) return false;
    e.state = 'windup';
    e.t = atk.telegraph;
    e.angle = exact.atan2(h.y - e.y, h.x - e.x);
    e.targetX = h.x; e.targetY = h.y;
    this.events.push({ type: 'telegraph', x: h.x, y: h.y });
    return true;
  }

  /** Bond d'un monstre vers la zone annoncée. */
  private stepLeapAt(e: Enemy, dt: number): void {
    const atk = e.def.attack, h = this.hero;
    if (atk.kind !== 'leap') return;
    const k = Math.min(1, dt / Math.max(dt, e.t));
    e.x += (e.targetX - e.x) * k; e.y += (e.targetY - e.y) * k;
    e.t -= dt;
    if (e.t > 0) return;
    this.events.push({ type: 'slam', x: e.targetX, y: e.targetY, radius: atk.radius, element: atk.type });
    if (exact.hypot(h.x - e.targetX, h.y - e.targetY) <= atk.radius) this.hurt(atk.damage, atk.type);
    if (this.encore(e)) return;
    e.state = 'recover';
    e.t = atk.recover;
  }

  /** Suite d'un tir en cloche multiple : le reste tombe autour, chacun avec sa propre annonce. */
  private pepper(e: Enemy, atk: Extract<AttackDef, { kind: 'lob' }>): void {
    const turn = this.rng.range(0, Math.PI * 2), n = (atk.count ?? 1) - 1;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2, x = e.targetX + exact.cos(a) * (atk.spread ?? 0), y = e.targetY + exact.sin(a) * (atk.spread ?? 0);
      if (this.isFree(x, y, 10)) this.hazards.push({ x, y, t: atk.telegraph + i * 0.15, telegraph: atk.telegraph, radius: atk.radius * 0.8, inner: 0, damage: atk.damage, type: atk.type });
    }
  }

  hurt(damage: number, type: DamageType): void {
    const h = this.hero;
    if (h.dead || this.invincible) return;
    if (h.invulnerable > 0) {
      if (h.attack && this.skill(h.attack.skill).kind === 'shell') { h.attack.spent++; this.events.push({ type: 'blocked', n: h.attack.spent, x: h.x, y: h.y }); return; }
      if (h.roll && !this.graced) { this.graced = true; this.dodges++; }
      brushed(this);
      this.dodge();
      return;
    }
    if (this.stats.dodge > 0 && this.rng.next() < this.stats.dodge) { this.events.push({ type: 'evaded', x: h.x, y: h.y }); return; }
    if (this.data.mounts.dismount.hurt) dismount(this, 'hurt');
    const taken = type === 'physical' ? physicalTaken(damage, this.stats.armour) : elementalTaken(damage, this.stats[RESIST[type]]);
    const guard = this.character.has('creatureGuard') ? 1 - INK.guard * this.minions.length : 1;
    const shock = h.shocked > 0 ? 1 + AFFLICTION.more : 1;
    if (type !== 'lightning') h.shocked = 0;
    let amount = Math.max(1, Math.round(suffer(h, taken * guard * shock * (h.relief > 0 ? 1 - SNEEZE.guard : 1) * (covered(this, h) ? 1 - TRIP.brolly.guard : 1) * (this.character.has('veilGuard') && veiled(this, h.x, h.y) ? 1 - SHADE.guard : 1) * (this.pact ? 1 + this.data.events.altar.wagers.verre.taken : 1), type)));
    h.calm = 0;
    if (this.stats.thorns > 0) this.burst(h.x, h.y, THORNS, this.stats.thorns, 140, 'epines');
    if (h.barrier > 0) {
      const held = Math.min(h.barrier, amount);
      h.barrier -= held;
      amount -= held;
      this.events.push({ type: 'shielded', amount: Math.round(held), broken: h.barrier <= 0, x: h.x, y: h.y });
      if (amount < 1) return;
      amount = Math.round(amount);
    }
    h.sun = 0;
    if (this.character.has('esprit_avant')) {
      const paid = Math.min(h.mana, Math.round(amount * 0.4));
      h.mana -= paid;
      amount -= paid;
    }
    h.life = Math.max(0, h.life - amount);
    this.events.push({ type: 'hurt', element: type, amount, x: h.x, y: h.y });
    if (h.life > 0) {
      if (this.barkCooldown > 0 || !this.character.has('barkBlast')) return;
      this.barkCooldown = 3;
      this.burst(h.x, h.y, 130, 36, 320);
      return;
    }
    if (spare(this)) return;
    h.dead = true;
    h.riding = null;
    h.attack = null;
    h.roll = null;
    h.jump = null;
    this.events.push({ type: 'death' });
    forfeit(this); forfeitWinter(this); forfeitShore(this);
  }

  private dodge(): void {
    if (this.dodged) return;
    if (!this.character.has('dodgeFury') && !this.character.has('dodgeShade')) return;
    this.dodged = true;
    sidestep(this);
    if (!this.character.has('dodgeFury')) return;
    this.hero.fury = Math.min(this.character.hero.furyMax, this.hero.fury + 30);
    this.burst(this.hero.x, this.hero.y, 110, 14, 320);
  }

  private stepHazards(dt: number): void {
    this.hazards = this.hazards.filter((z) => {
      z.t -= dt;
      // Le projecteur attend la première morsure pour se promener.
      if (z.light && z.telegraph === z.light.every) stepLight(this, z, dt);
      if (z.pull && z.t <= z.telegraph) drag(this, z, this.character.hero.radius, dt);
      // La sanction appartient au boss : renversé, il ne surveille plus personne.
      if (z.still) return this.boss !== null && this.boss.state !== 'broken' && this.boss.state !== 'stagger' && this.boss.state !== 'recover' && z.t > -z.still.hold;
      if (z.arc) {
        // Sonnée, repoussée ou vaincue, une méduse lâche le fil.
        const a = z.arc;
        if (!a.from.alive || !a.to.alive || a.from.state === 'stagger' || a.to.state === 'stagger' || a.from.state === 'broken' || a.to.state === 'broken') return false;
        z.x = a.from.x; z.y = a.from.y; a.x = a.to.x; a.y = a.to.y;
        if (z.t > 0) return true;
        const dx = a.x - z.x, dy = a.y - z.y, l2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((this.hero.x - z.x) * dx + (this.hero.y - z.y) * dy) / l2));
        if (!a.bitten && exact.hypot(this.hero.x - z.x - dx * k, this.hero.y - z.y - dy * k) < a.width / 2 + this.character.hero.radius * 0.5) { a.bitten = true; this.hurt(z.damage, z.type); }
        return z.t > -a.left;
      }
      if (z.t > 0) return true;
      if (z.light) {
        this.events.push({ type: 'chillwave', x: z.x, y: z.y });
        if (exact.hypot(this.hero.x - z.x, this.hero.y - z.y) > z.inner) this.hurt(z.damage, z.type);
        z.t += z.telegraph = z.light.every;
        return z.light.left > z.light.every * 0.5;
      }
      if (z.blaze) {
        this.events.push({ type: 'blaze', x: z.x, y: z.y });
        if (!shaded(this, this.hero)) this.hurt(z.damage, z.type);
        else replant(this);
        return false;
      }
      if (z.gadget) { spring(this, z); return false; }
      if (!z.screened) this.events.push({ type: 'slam', x: z.x, y: z.y, radius: z.radius, element: z.type });
      const d = exact.hypot(this.hero.x - z.x, this.hero.y - z.y);
      if (z.screened && (sheltered(this.obstacles, z.x, z.y, this.hero) || (this.zone && !this.zone.map.sees(z.x, z.y, this.hero.x, this.hero.y)))) return false;
      if (d <= z.radius && d >= z.inner) this.hurt(z.damage, z.type);
      return false;
    });
  }

  darting(): boolean {
    const kind = this.hero.attack && this.skill(this.hero.attack.skill).kind;
    return kind === 'dash' || kind === 'leap' || kind === 'vault';
  }

  /** Écarte les ennemis superposés, et les écarte du héros (sauf pendant ses déplacements rapides). */
  private separate(): void {
    this.rebuildGrid();
    const h = this.hero;
    const solid = !h.roll && !h.jump?.over && !h.dead && !this.darting();
    for (const e of this.enemies) {
      if (!e.alive || e.state === 'sleep' || e.boss?.buried || e.vault || e.way?.on || e.way?.kick) continue;
      const beforeX = e.x, beforeY = e.y;
      this.grid.query(e.x, e.y, e.def.radius + this.maxRadius, (o) => {
        if (o.id <= e.id || !o.alive || o.state === 'sleep' || o.boss?.buried || o.vault || o.way?.on || o.way?.kick) return;
        const dx = o.x - e.x, dy = o.y - e.y;
        const min = e.def.radius + o.def.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) return;
        const d = Math.sqrt(d2) || 0.01;
        const push = (min - d) * 0.5;
        if (!e.boss && !e.def.rooted) { e.x -= (dx / d) * push; e.y -= (dy / d) * push; }
        if (!o.boss && !o.def.rooted) { o.x += (dx / d) * push; o.y += (dy / d) * push; }
        this.zone?.map.collide(o, o.def.radius);
      });
      if (solid && e.state !== 'active') {
        const dx = e.x - h.x, dy = e.y - h.y;
        const min = e.def.radius + this.character.hero.radius;
        const d = exact.hypot(dx, dy) || 0.01;
        // C'est le héros qui cède devant un boss.
        if (d < min && (e.boss || e.def.rooted)) { h.x -= (dx / d) * (min - d); h.y -= (dy / d) * (min - d); this.collide(h, this.character.hero.radius); }
        else if (d < min) { e.x += (dx / d) * (min - d); e.y += (dy / d) * (min - d); }
      }
      if (e.x !== beforeX || e.y !== beforeY) this.zone?.map.collide(e, e.def.radius);
    }
  }

  collide(body: { x: number; y: number }, radius: number): void {
    for (const o of this.obstacles) {
      const dx = body.x - o.x, dy = body.y - o.y;
      const min = o.r + radius;
      const d = exact.hypot(dx, dy) || 0.01;
      if (d >= min) continue;
      // Un rocher contre une haie : on ressort du côté libre le plus proche, jamais dans la haie.
      const angle = exact.atan2(dy, dx);
      for (let i = 0; i < 16; i++) {
        const a = angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
        body.x = o.x + exact.cos(a) * min; body.y = o.y + exact.sin(a) * min;
        if (!this.zone?.map.solidAt(body.x, body.y)) break;
      }
    }
    if (this.zone) {
      const { map } = this.zone;
      map.collide(body, radius);
      if (map.solidAt(body.x, body.y)) map.rescue(body, radius);
      return;
    }
    const limit = ARENA - radius;
    body.x = Math.max(-limit, Math.min(limit, body.x));
    body.y = Math.max(-limit, Math.min(limit, body.y));
  }

  private stepProjectiles(real: number): void {
    const h = this.hero, late = real * foeTime(this);
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const dt = p.owner === 'enemy' ? late : real;
      p.px = p.x; p.py = p.y;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.ttl -= dt;
      if (p.owner === 'decor') {
        // Projectiles sans effet du test de charge : ils rebondissent et cherchent leurs cibles.
        if (!this.zone && Math.abs(p.x) > ARENA) p.vx = -p.vx;
        if (!this.zone && Math.abs(p.y) > ARENA) p.vy = -p.vy;
        this.grid.query(p.x, p.y, 20, (e) => {
          if (exact.hypot(e.x - p.x, e.y - p.y) < e.def.radius) p.ttl -= dt;
        });
      } else if (this.blocked(p)) {
        // Une flèche fend la haie comme un coup d'épée.
        if (p.owner === 'hero' && this.hideout && exact.hypot(this.hideout.door.x - p.x, this.hideout.door.y - p.y) < 50) knockHedge(this, this.hideout);
        if (!this.bounce(p) && !skim(this, p)) {
          p.ttl = 0;
          if (p.owner === 'hero' && p.skill !== 'sillon' && p.skill !== 'rature' && p.skill !== 'boule_neige' && p.skill !== 'poulpe') this.events.push({ type: 'thud', x: p.px, y: p.py });
        }
      }
      else if (p.owner === 'hero') {
        this.source = p.skill;
        if (p.skill === 'rature') crossOut(this, p.x, p.y, p.radius, (p.combo ??= { n: 0 }));
        else if (p.skill === 'trait_plume' && !p.charged && inPuddle(this, p.x, p.y)) {
          const { damage, pierce, size } = INK.charged;
          Object.assign(p, { charged: true, pierce: p.pierce + pierce, radius: p.radius * size, hit: { ...p.hit!, damage: p.hit!.damage * damage } });
        }
        const arrow = p.pierce < 99 || p.chain > 0;
        const kills = this.kills, before = p.seen.size;
        if (this.strike(p.x, p.y, p.radius, p.hit!, p.seen, 0, Math.PI, arrow ? 1 : Infinity)) {
          if (p.rolled) h.rollCooldown = Math.max(0, h.rollCooldown - ROLL_REFUND);
          if (p.skill === 'volee' && ++this.volley === 4 && this.character.has('volleyReset')) h.cooldowns.volee = 0;
          if (p.skill === 'perce_vent' && this.character.has('pierceMore')) {
            const more = (n: number) => 1 + 0.2 * Math.min(5, n);
            p.hit = { ...p.hit!, damage: (p.hit!.damage * more(p.seen.size)) / more(before) };
          }
          if (arrow) {
            if (this.kills > kills && this.character.has('killChain')) p.chain++;
            this.afterHit(p);
          }
        }
        // Une flèche reste plantée dans la boule géante.
        if (arrow && p.seen.has(BALL)) p.ttl = 0;
      }
      else if (!h.dead && exact.hypot(h.x - p.x, h.y - p.y) < p.radius + this.character.hero.radius * 0.8) {
        // Un tir esquivé traverse le héros.
        if (h.invulnerable <= 0) p.ttl = 0;
        this.hurt(p.damage, p.type);
      }
      if (p.ttl <= 0 && p.skips > 0) skim(this, p);
      if (p.ttl <= 0 && p.owner === 'hero' && !p.back && this.character.has('waveReturn')) {
        const d = exact.hypot(h.x - p.x, h.y - p.y) || 1, speed = exact.hypot(p.vx, p.vy);
        Object.assign(p, { back: true, x: p.px, y: p.py, vx: ((h.x - p.x) / d) * speed, vy: ((h.y - p.y) / d) * speed, ttl: d / speed });
        p.seen.clear();
      }
      if (p.ttl <= 0) this.freeProjectile(p);
    }
  }

  /** Gemme Rebond : la vague repart du mur et peut toucher de nouveau. */
  private bounce(p: Projectile): boolean {
    if (p.bounces <= 0) return false;
    p.bounces--;
    const wall = (x: number, y: number) => (this.zone ? this.zone.map.tallAt(x, y) : Math.abs(x) > ARENA || Math.abs(y) > ARENA);
    const alongX = wall(p.x, p.py), alongY = wall(p.px, p.y);
    if (alongX || !alongY) p.vx = -p.vx;
    if (alongY || !alongX) p.vy = -p.vy;
    p.x = p.px; p.y = p.py;
    p.ttl = Math.max(p.ttl, 0.6);
    p.seen.clear();
    return true;
  }

  private blocked(p: Projectile): boolean {
    if (this.zone ? this.zone.map.tallAt(p.x, p.y) : Math.abs(p.x) > ARENA || Math.abs(p.y) > ARENA) return true;
    return p.owner === 'enemy' && this.obstacles.some((o) => exact.hypot(o.x - p.x, o.y - p.y) < o.r);
  }
}
