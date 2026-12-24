import { newWardrobe, type Wardrobe } from './wardrobe';
import type { GameData } from '../data';
import { type Cost, type HeroDef, type Keystone, type Material, type Minor, PERCENT, type ItemType, type Power, type SetPower, type StatId, type Trait } from '../data/schemas';
import { buildTree, connected, type PassiveNode, type PassiveTree } from './passives';
import { gifts } from './quests';
import { brewMod, newVillage, type VillageState } from './village';
import type { Rng } from './rng';
import { type ActiveSkill, applySupports } from './skills';

export type Rarity = 'normal' | 'magic' | 'rare' | 'set' | 'unique';
export const RARITIES: readonly Rarity[] = ['normal', 'magic', 'rare', 'set', 'unique'];
export interface Mod { stat: StatId; value: number }
export interface Item {
  base: string;
  type: ItemType;
  rarity: Rarity;
  level: number;
  implicit: Mod;
  affixes: (Mod & { id: string })[];
  /** Indices du nom des objets rares dans les textes. */
  nameSeed: number;
  /** Identifiant d'un objet unique. */
  unique?: string;
  /** Identifiant d'une pièce de panoplie. */
  piece?: string;
  /** Passé à l'établi, et nombre de bonus relancés. */
  crafted?: boolean;
  rerolls?: number;
  /** Protégé : ni jeté, ni recyclé. */
  locked?: boolean;
}

/** Règle changée par un objet, un nœud clé ou une spécialisation. */
export type Rule = Power | Keystone | SetPower | Trait | Minor;

export const EQUIP_SLOTS = ['arme', 'second', 'casque', 'torse', 'gants', 'bottes', 'ceinture', 'amulette', 'anneau1', 'anneau2'] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
export type Equipment = Partial<Record<EquipSlot, Item>>;

export function rollStat(rng: Rng, stat: StatId, min: number, max: number): number {
  return roundStat(stat, rng.range(min, max));
}

function roundStat(stat: StatId, v: number): number {
  if (stat === 'leech') return Math.round(v * 1000) / 1000;
  if (PERCENT.has(stat)) return Math.round(v * 100) / 100;
  // Les régénérations se comptent en dixièmes, le reste en entiers.
  return stat === 'lifeRegen' || stat === 'manaRegen' ? Math.round(v * 10) / 10 : Math.round(v);
}

export function rollRarity(rng: Rng, bonus = 0, unique = 0.01, set = 0): Rarity {
  const special = rng.next();
  if (special < unique) return 'unique';
  if (special < unique + set) return 'set';
  const r = rng.next();
  if (r < 0.08 + bonus * 0.3) return 'rare';
  return r < 0.42 + bonus ? 'magic' : 'normal';
}

/** Seuls les derniers paliers ouverts se tirent : un objet de haut niveau ne reçoit pas de bonus de débutant. */
const OPEN_TIERS = 3;

/** Au-delà de ce niveau d'objet, les bonus fixes (modèle, uniques, panoplies) grandissent comme les paliers des autres. */
const GROWTH = { from: 6, to: 40, flat: 0.06, share: 0.025 };
const FLAT = new Set<StatId>(['life', 'mana', 'armour', 'addedDamage', 'thorns', 'barrier', 'lifeOnKill', 'lifeRegen']);
const SHARE = new Set<StatId>(['increasedDamage', 'critMultiplier', 'bleed', 'cold', 'lightning', 'poison', 'execute', 'opener', 'eliteDamage', 'momentum', 'rupture']);

export function grown(stat: StatId, value: number, level: number): number {
  const rate = FLAT.has(stat) ? GROWTH.flat : SHARE.has(stat) ? GROWTH.share : 0;
  const levels = Math.min(level, GROWTH.to) - GROWTH.from;
  return rate > 0 && levels > 0 ? roundStat(stat, value * (1 + rate * levels)) : value;
}

type AffixDef = GameData['affixes'][string];
/** Bonus que l'objet peut encore recevoir à cette rareté, avec leurs paliers ouverts. `without` désigne un bonus à remplacer : par un autre si possible, sinon par le même avec une nouvelle valeur. */
export function affixOptions(data: GameData, item: Item, rarity: Rarity = item.rarity, without = -1): [string, AffixDef, AffixDef['tiers']][] {
  const perSide = rarity === 'magic' ? 1 : 3;
  const kept = item.affixes.filter((_, i) => i !== without);
  const list = Object.entries(data.affixes).flatMap(([id, a]) => {
    const tiers = a.tiers.filter((t) => t.level <= item.level).slice(-OPEN_TIERS);
    const free = kept.filter((x) => data.affixes[x.id]?.side === a.side).length < perSide;
    return a.slots.includes(item.type) && free && tiers.length > 0 && !kept.some((x) => x.id === id) ? [[id, a, tiers] as [string, AffixDef, AffixDef['tiers']]] : [];
  });
  const others = list.filter(([id]) => id !== item.affixes[without]?.id);
  return others.length > 0 ? others : list;
}

export function generateItem(data: GameData, rng: Rng, level: number, rarity: Rarity, cls = data.hero.id): Item {
  const types = [...new Set(Object.values(data.bases).map((b) => b.slot))];
  // Le type d'abord : aucun emplacement n'est favorisé par le nombre de ses modèles.
  const type = rng.pick(types);
  const [base, def] = rng.pick(Object.entries(data.bases).filter(([, b]) => b.slot === type && b.level <= level && (!b.class || b.class === cls)));
  const item: Item = {
    base, type, rarity, level, affixes: [], nameSeed: rng.int(0, 9999),
    implicit: { stat: def.implicit.stat, value: grown(def.implicit.stat, rollStat(rng, def.implicit.stat, def.implicit.min, def.implicit.max), level) },
  };
  const count = rarity === 'normal' ? 0 : rarity === 'magic' ? rng.int(1, 2) : rng.int(3, 6);
  while (item.affixes.length < count) {
    const options = affixOptions(data, item);
    if (options.length === 0) break;
    const [id, affix, tiers] = rng.pick(options);
    const tier = rng.pick(tiers);
    item.affixes.push({ id, stat: affix.stat, value: rollStat(rng, affix.stat, tier.min, tier.max) });
  }
  return item;
}

/** Région où cet objet se trouve, ou `undefined` s'il tombe partout. */
export const originOf = (data: GameData, item: Item): string | undefined => (item.unique ? data.uniques[item.unique]?.from : item.piece ? setOf(data, item.piece)?.set.from : undefined);

/** Panoplie d'une pièce, avec la fiche de la pièce. */
export function setOf(data: GameData, piece: string) {
  for (const [id, set] of Object.entries(data.sets)) if (set.pieces[piece]) return { id, set, def: set.pieces[piece] };
  return null;
}

export function generatePiece(data: GameData, rng: Rng, level: number, piece: string): Item {
  return { ...fixedItem(data, rng, level, setOf(data, piece)!.def), rarity: 'set', piece };
}

export function generateUnique(data: GameData, rng: Rng, level: number, id: string): Item {
  return { ...fixedItem(data, rng, level, data.uniques[id]!), rarity: 'unique', unique: id };
}

function fixedItem(data: GameData, rng: Rng, level: number, def: { base: string; mods: readonly { stat: StatId; min: number; max: number }[] }): Omit<Item, 'rarity'> {
  const base = data.bases[def.base]!;
  return {
    base: def.base, type: base.slot, level, nameSeed: 0,
    implicit: { stat: base.implicit.stat, value: grown(base.implicit.stat, rollStat(rng, base.implicit.stat, base.implicit.min, base.implicit.max), level) },
    affixes: def.mods.map((m) => ({ id: '', stat: m.stat, value: grown(m.stat, rollStat(rng, m.stat, m.min, m.max), level) })),
  };
}

export type Bonuses = Record<StatId, number>;

/** Nombre de pièces portées de chaque panoplie. */
export function setCounts(data: GameData, equipment: Equipment): Map<string, number> {
  const counts = new Map<string, number>();
  // Deux anneaux identiques ne comptent que pour une pièce.
  for (const piece of new Set(Object.values(equipment).map((i) => i.piece))) {
    const id = piece && setOf(data, piece)?.id;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** Statistiques finales du héros : valeurs de base de la classe et bonus d'équipement. */
export interface HeroStats {
  life: number; lifeRegen: number; lifeOnKill: number;
  mana: number; manaRegen: number;
  armour: number;
  fireResist: number; coldResist: number; lightningResist: number; poisonResist: number;
  /** Déjà réparti entre les quatre autres : reste à zéro une fois le calcul fini. */
  allResist: number;
  /** Part des coups ajoutée dans chaque élément, et force de leurs effets. */
  cold: number; lightning: number; poison: number; ailment: number;
  addedDamage: number; increasedDamage: number;
  attackSpeed: number; critChance: number; critMultiplier: number;
  furyGain: number; area: number; cooldown: number; moveSpeed: number;
  /** Part d'un coup critique qui revient en saignement, part des dégâts rendue en vie. */
  bleed: number; leech: number;
  /** Dégâts augmentés : ennemi presque vaincu, ennemi intact, élite ou boss, juste après une roulade. */
  execute: number; opener: number; eliteDamage: number; momentum: number;
  rupture: number; thorns: number;
  /** Chance d'éviter un coup, et bouclier qui encaisse avant la vie. */
  dodge: number; barrier: number;
  flaskPower: number; manaOnKill: number; manaCost: number; rollCooldown: number; xpGain: number; find: number;
  /** Produit des dégâts « davantage » permanents. */
  more: number;
}

/** Ce qui, hors équipement, fixe les statistiques : niveau et arbre passif. */
export interface Growth { hero?: HeroDef; level: number; mods: readonly Mod[]; keystones: ReadonlySet<Keystone> }
const NEWBORN: Growth = { level: 1, mods: [], keystones: new Set() };

export function computeStats(data: GameData, equipment: Equipment, growth: Growth = NEWBORN): HeroStats {
  const h = growth.hero ?? data.hero;
  const gained = growth.level - 1;
  const s: HeroStats = {
    life: h.life + gained * h.progress.life, lifeRegen: 0, lifeOnKill: 0, mana: h.mana + gained * h.progress.mana, manaRegen: h.manaRegen, armour: h.armour,
    fireResist: 0, coldResist: 0, lightningResist: 0, poisonResist: 0, allResist: 0, cold: 0, lightning: 0, poison: 0, ailment: 0,
    addedDamage: 0, increasedDamage: 0, attackSpeed: 1, critChance: h.critChance, critMultiplier: h.critMultiplier, furyGain: 1, area: 0, cooldown: 0, moveSpeed: 1, more: 1,
    bleed: 0, leech: 0, execute: 0, opener: 0, eliteDamage: 0, momentum: 0, rupture: 0, thorns: 0, dodge: 0, barrier: 0,
    flaskPower: 0, manaOnKill: 0, manaCost: 0, rollCooldown: 0, xpGain: 0, find: 0,
  };
  for (const item of Object.values(equipment)) {
    s[item.implicit.stat] += item.implicit.value;
    for (const a of item.affixes) s[a.stat] += a.value;
  }
  for (const m of growth.mods) s[m.stat] += m.value;
  for (const [id, n] of setCounts(data, equipment)) if (n >= 2) for (const m of data.sets[id]!.two) s[m.stat] += m.value;
  s.critChance = Math.min(1, s.critChance);
  // Plafonds : ni esquive sûre, ni compétences ou roulades gratuites.
  s.dodge = Math.min(DODGE_CAP, s.dodge);
  s.manaCost = Math.min(0.5, s.manaCost);
  s.rollCooldown = Math.min(0.5, s.rollCooldown);
  for (const r of ['fireResist', 'coldResist', 'lightningResist', 'poisonResist'] as const) s[r] += s.allResist;
  s.allResist = 0;
  // Nœuds clés : les autres effets, qui changent une règle, sont dans `world.ts`.
  const has = (k: Keystone) => growth.keystones.has(k);
  if (has('main_sure')) { s.more *= 1.3; s.critChance = 0; }
  if (has('coeur_nu')) { s.more *= 1.4; s.life *= 0.7; }
  if (has('dernier_souffle')) s.attackSpeed *= 0.85;
  if (has('pied_leger')) s.armour *= 0.5;
  if (has('racines')) { s.armour *= 2; s.moveSpeed *= 0.88; }
  if (has('esprit_avant')) s.manaRegen *= 0.5;
  s.life = Math.round(s.life);
  s.mana = Math.round(s.mana);
  return s;
}

export const BAG_SIZE = 40;
/** Part des uniques et des panoplies propres à la région, là où elle en a. */
const LOCAL_SHARE = 0.5;
export const DODGE_CAP = 0.35;

/** Ce qui change avec le style : compétences placées, talents, voie, arme et second objet. */
export interface Build { loadout: string[]; passives: string[]; specialization: string | null; hands: { arme?: Item; second?: Item } }

/** Progression de l'aventurier. Les anciennes parties n'en ont pas : tout leur est déjà acquis. */
export interface Adventure {
  /** Styles appris, dans l'ordre. */
  styles: string[];
  /** Compétences apprises, pouvoirs de boss compris. */
  skills: Set<string>;
  minors: Set<Minor>;
  sparks: number;
  /** Pouvoir que visent les étincelles, si le joueur l'a choisi. */
  aim: string | null;
  /** Styles rangés, prêts à être repris. */
  builds: Record<string, Build>;
}

/** Ce que les étincelles viennent d'apprendre. */
export type Lesson = { kind: 'minor' | 'skill'; id: string; slot: number };

/** Ce que le héros garde d'une zone à l'autre. */
export class Character {
  readonly bag: (Item | null)[] = Array<Item | null>(BAG_SIZE).fill(null);
  readonly equipment: Equipment = {};
  /** Objets ramassés que le joueur n'a pas encore regardés. */
  readonly fresh = new Set<Item>();
  /** Recyclage au ramassage : 0 jamais, 1 les objets normaux, 2 aussi les magiques. */
  recycle = 0;
  readonly loadout: string[];
  stats: HeroStats;
  /** Uniques et pièces de panoplie déjà tombés : les autres passent d'abord. */
  readonly found = new Set<string>();
  level = 1;
  xp = 0;
  /** Rangs gagnés une fois au niveau maximal, sans fin. */
  renown = 0;
  /** Graines : elles paient les nœuds rendus. */
  seeds = 0;
  /** Montures possédées, et celle que le joueur a choisie. */
  readonly mounts = new Set<string>();
  mount: string | null = null;
  /** Tenues et apparences d'armes. Le jeu y met la garde-robe commune à toutes les parties. */
  wardrobe: Wardrobe;
  /** Matériaux de l'établi. */
  readonly materials: Record<Material, number> = { epluchure: 0, seve: 0, noyau: 0 };
  readonly passives = new Set<string>();
  /** Gemmes possédées, posées ou non. */
  readonly gems: Record<string, number> = {};
  /** Gemmes posées sur chaque compétence. */
  readonly supports: Record<string, (string | null)[]> = {};
  readonly tree: PassiveTree;
  /** Spécialisation choisie, ou null. */
  specialization: string | null = null;
  /** Refuge du héros. */
  readonly village: VillageState = newVillage();
  private powers = new Set<Rule>();
  private growth: Growth = NEWBORN;
  private readonly active = new Map<string, ActiveSkill>();

  /** Fiche du style porté. */
  hero: HeroDef;
  readonly adventure: Adventure | null;

  constructor(private readonly data: GameData, /** Partie jouée : l'aventurier, ou l'un des quatre héros des anciennes parties. */ readonly cls = data.hero.id) {
    this.hero = data.forms[cls]!;
    this.wardrobe = newWardrobe(data);
    this.adventure = cls === data.powers.hero.id ? { styles: [], skills: new Set(), minors: new Set(), sparks: 0, aim: null, builds: {} } : null;
    this.loadout = [...this.hero.loadout];
    this.tree = buildTree(data.passives);
    const all = this.adventure ? [...this.hero.skills, ...Object.values(data.heroes).flatMap((h) => h.skills), ...this.gifts] : this.hero.skills;
    for (const id of all) this.supports[id] = Array<string | null>(this.hero.progress.sockets).fill(null);
    this.stats = computeStats(data, this.equipment);
    this.refresh();
  }

  /** Classe dont viennent l'arbre, les armes et le butin du moment. */
  get kin(): string {
    return this.hero === this.data.powers.hero ? this.data.powers.kin : this.hero.id;
  }

  /** Départ dans l'arbre des talents. */
  get start(): string {
    return `depart-${this.kin}`;
  }

  // --- Pouvoirs de l'aventurier --------------------------------------------------------------

  /** Pouvoirs de boss communs à tous les styles. */
  private get gifts(): string[] {
    return this.data.powers.majors.flatMap((m) => ('skill' in m ? [m.skill] : []));
  }

  /** Compétences utilisables avec le style porté. */
  get known(): string[] {
    const a = this.adventure;
    if (!a) return this.hero.skills;
    return [...this.hero.skills.filter((s) => this.hero === this.data.powers.hero || a.skills.has(s)), ...this.gifts.filter((s) => a.skills.has(s))];
  }

  /** Style auquel appartient une compétence, ou null. */
  styleOf(skill: string): string | null {
    return Object.values(this.data.heroes).find((h) => h.skills.includes(skill))?.id ?? null;
  }

  /** Étincelles demandées par un pouvoir. */
  cost(id: string): number {
    const minor = this.data.powers.minors.find((m) => m.id === id);
    if (minor) return minor.cost;
    const { first, step } = this.data.powers.skillCost, style = this.styleOf(id)!;
    const gift = this.data.powers.majors.flatMap((m) => ('style' in m && m.style === style ? [m.gift.length] : []))[0] ?? 0;
    return Math.round(first + step * Math.max(0, this.data.heroes[style]!.skills.filter((s) => this.adventure!.skills.has(s)).length - gift));
  }

  /** Vrai si les étincelles peuvent encore apprendre ce pouvoir. */
  canAim(id: string): boolean {
    const a = this.adventure;
    if (!a) return false;
    if (this.data.powers.minors.some((m) => m.id === id)) return !a.minors.has(id as Minor);
    const style = this.styleOf(id);
    return style !== null && a.styles.includes(style) && !a.skills.has(id);
  }

  /** Prochain pouvoir : celui que le joueur vise, sinon la suite du style porté, sinon un petit pouvoir. */
  get goal(): string | null {
    const a = this.adventure;
    if (!a) return null;
    if (a.aim && this.canAim(a.aim)) return a.aim;
    const rest = (style: string) => this.data.heroes[style]?.skills ?? [];
    return [...rest(this.hero.id), ...this.data.powers.minors.map((m) => m.id), ...a.styles.flatMap(rest)].find((id) => this.canAim(id)) ?? null;
  }

  /** Reçoit des étincelles. Renvoie ce qu'elles viennent d'apprendre. */
  gather(sparks: number): Lesson[] {
    const a = this.adventure, out: Lesson[] = [];
    if (!a || !this.goal) return out;
    a.sparks += sparks;
    for (let id = this.goal; id && a.sparks >= this.cost(id); id = this.goal) {
      a.sparks -= this.cost(id);
      out.push(this.data.powers.minors.some((m) => m.id === id) ? { kind: 'minor', id, slot: -1 } : { kind: 'skill', id, slot: this.master(id) });
      if (a.aim === id) a.aim = null;
      if (out.at(-1)!.kind === 'minor') { a.minors.add(id as Minor); this.refresh(); }
    }
    if (!this.goal) a.sparks = 0;
    return out;
  }

  /** Apprend une compétence et la pose sur la première touche libre de son style. Renvoie cette touche, ou -1. */
  private master(id: string): number {
    this.adventure!.skills.add(id);
    const style = this.styleOf(id), bar = style && style !== this.hero.id ? this.adventure!.builds[style]?.loadout : this.loadout;
    const slot = bar?.indexOf('') ?? -1;
    if (slot > 0) bar![slot] = id;
    return slot > 0 && bar === this.loadout ? slot : -1;
  }

  /** Un boss tombe pour la première fois : son pouvoir est acquis. Faux s'il l'était déjà. */
  claim(boss: string): boolean {
    const a = this.adventure, m = this.data.powers.majors.find((q) => q.boss === boss);
    if (!a || !m) return false;
    if ('skill' in m) {
      if (a.skills.has(m.skill)) return false;
      this.master(m.skill);
      return true;
    }
    if (a.styles.includes(m.style)) return false;
    a.styles.push(m.style);
    const bar = Array<string>(this.loadout.length).fill('');
    [...m.gift, ...this.gifts.filter((s) => a.skills.has(s))].slice(0, bar.length).forEach((s, i) => { bar[i] = s; });
    for (const s of m.gift) a.skills.add(s);
    a.builds[m.style] = { loadout: bar, passives: [], specialization: null, hands: {} };
    return true;
  }

  /** Une arme et un second objet simples pour un style jamais porté. */
  arm(style: string, rng: Rng, level: number): void {
    const b = this.adventure?.builds[style];
    if (!b) return;
    // Sans style, il se bat déjà à l'épée : la sienne suffit s'il en porte une.
    const hands = style === this.kin ? this.equipment : b.hands;
    for (const slot of ['arme', 'second'] as const) {
      if (hands[slot]) continue;
      const [base, def] = Object.entries(this.data.bases).filter(([, q]) => q.slot === slot && q.class === style && q.level <= level).at(-1) ?? [];
      if (base && def) hands[slot] = { base, type: slot, rarity: 'normal', level, implicit: { stat: def.implicit.stat, value: roundStat(def.implicit.stat, rng.range(def.implicit.min, def.implicit.max)) }, affixes: [], nameSeed: rng.int(0, 1e6) };
    }
  }

  /** Porte un style appris. Chaque style garde ses touches, ses talents, sa voie et ses armes. */
  wear(style: string): boolean {
    const a = this.adventure;
    if (!a || !a.styles.includes(style) || style === this.hero.id) return false;
    const next = a.builds[style]!, bare = this.hero === this.data.powers.hero, same = this.kin === style;
    const { arme, second } = this.equipment;
    if (!same) {
      // Sans style, il se bat à l'épée : elle attendra avec les talents du même style.
      const kept: Build = { loadout: [...this.loadout], passives: [...this.passives], specialization: this.specialization, hands: { ...(arme ? { arme } : {}), ...(second ? { second } : {}) } };
      if (!bare) a.builds[this.hero.id] = kept;
      else if (a.builds[this.kin]) a.builds[this.kin] = { ...kept, loadout: a.builds[this.kin]!.loadout };
      delete this.equipment.arme;
      delete this.equipment.second;
      Object.assign(this.equipment, next.hands);
      this.passives.clear();
      for (const id of next.passives) this.passives.add(id);
      this.specialization = next.specialization;
    }
    this.loadout.splice(0, this.loadout.length, ...next.loadout);
    delete a.builds[style];
    this.hero = this.data.heroes[style]!;
    this.refresh();
    return true;
  }

  /** Règle changée par l'équipement, l'arbre ou la spécialisation. */
  has(power: Rule): boolean {
    return this.powers.has(power);
  }

  /**
   * Nouvel objet. Un unique jamais vu a priorité sur ceux déjà trouvés.
   * Dans une région qui a son propre butin, la moitié des trouvailles en vient ; son boss le donne toujours, son trophée d'abord.
   */
  createItem(rng: Rng, level: number, rarity: Rarity, from?: string, boss?: string): Item {
    if (rarity !== 'unique' && rarity !== 'set') return generateItem(this.data, rng, level, rarity, this.kin);
    const all = rarity === 'unique' ? Object.entries(this.data.uniques).filter(([, u]) => this.mine(u.class)).map(([id, u]) => ({ id, from: u.from, boss: u.boss }))
      : Object.values(this.data.sets).flatMap((s) => Object.keys(s.pieces).map((id) => ({ id, from: s.from, boss: undefined as string | undefined })));
    const unseen = (l: typeof all) => l.filter((x) => !this.found.has(x.id));
    const common = all.filter((x) => !x.from), local = from ? all.filter((x) => x.from === from && (!x.boss || x.boss === boss)) : [];
    const trophy = boss ? unseen(local.filter((x) => x.boss === boss)) : [];
    let pool = local.length > 0 && (boss || rng.next() < LOCAL_SHARE) ? local : common;
    // Tout trouvé d'un côté : l'autre passe devant.
    if (unseen(pool).length === 0 && local.length > 0) { const other = pool === local ? common : local; if (unseen(other).length > 0) pool = other; }
    const fresh = (trophy.length > 0 ? trophy : unseen(pool)).map((x) => x.id);
    // Une panoplie commencée se complète plus souvent qu'une autre ne débute.
    const begun = rarity === 'set' ? fresh.filter((id) => Object.keys(setOf(this.data, id)!.set.pieces).some((p) => this.found.has(p))) : [];
    const id = rng.pick(begun.length > 0 && rng.next() < 0.7 ? begun : fresh.length > 0 ? fresh : pool.map((x) => x.id));
    this.found.add(id);
    return (rarity === 'unique' ? generateUnique : generatePiece)(this.data, rng, level, id);
  }

  /** Charges d'une fiole pleine. Le jardin du refuge en ajoute. */
  get flaskMax(): number {
    return this.hero.flasks.maxCharges + this.data.village.flaskCharges[this.village.levels.jardin]!;
  }

  gain(materials: Cost): void {
    for (const [m, n] of Object.entries(materials) as [Material, number][]) this.materials[m] += n;
  }

  private mine(cls: string | undefined): boolean {
    return !cls || cls === this.kin;
  }

  /** Spécialisations ouvertes à la classe. */
  get paths(): string[] {
    return Object.keys(this.data.specializations).filter((id) => this.mine(this.data.specializations[id]!.class));
  }

  add(item: Item): boolean {
    const i = this.bag.indexOf(null);
    if (i < 0) return false;
    this.bag[i] = item;
    this.fresh.add(item);
    return true;
  }

  /** Emplacement que prendrait un objet. Un second anneau remplit d'abord la main libre. */
  slotFor(item: Item, second = false): EquipSlot {
    if (item.type !== 'anneau') return item.type;
    return second || (this.equipment.anneau1 && !this.equipment.anneau2) ? 'anneau2' : 'anneau1';
  }

  equip(index: number, second = false): void {
    const item = this.bag[index];
    if (!item) return;
    // Une arme d'un autre style rejoint les affaires de ce style.
    const cls = this.data.bases[item.base]?.class, other = this.mine(cls) ? null : this.adventure?.builds[cls!];
    if (!this.mine(cls)) {
      if (!other || (item.type !== 'arme' && item.type !== 'second')) return;
      this.bag[index] = other.hands[item.type] ?? null;
      other.hands[item.type] = item;
      this.fresh.delete(item);
      return;
    }
    const slot = this.slotFor(item, second);
    this.bag[index] = this.equipment[slot] ?? null;
    this.equipment[slot] = item;
    this.fresh.delete(item);
    this.refresh();
  }

  unequip(slot: EquipSlot): boolean {
    const item = this.equipment[slot];
    if (!item || !this.add(item)) return false;
    this.fresh.delete(item);
    delete this.equipment[slot];
    this.refresh();
    return true;
  }

  /** Statistiques obtenues en portant cet objet, pour la comparaison au survol. */
  preview(item: Item, second = false): HeroStats {
    return computeStats(this.data, { ...this.equipment, [this.slotFor(item, second)]: item }, this.growth);
  }

  /** Place une compétence. Si elle occupait un autre emplacement, les deux s'échangent. */
  assign(slot: number, skill: string): void {
    const other = this.loadout.indexOf(skill);
    // La première touche garde toujours une attaque.
    if (other === 0 && this.loadout[slot] === '') return;
    if (other >= 0) this.loadout[other] = this.loadout[slot]!;
    this.loadout[slot] = skill;
  }

  // --- Niveaux et arbre passif ---------------------------------------------------------------

  /** Expérience à réunir pour quitter le niveau actuel. */
  get xpNext(): number {
    const p = this.hero.progress;
    return Math.round(p.xpBase * this.level ** p.xpPower * (1 + p.renown.xp * this.renown));
  }

  get maxed(): boolean {
    return this.level >= this.hero.progress.maxLevel;
  }

  /** Renvoie le nombre de niveaux ou de rangs de renommée gagnés. */
  gainXp(amount: number): number {
    const from = this.level + this.renown;
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      if (this.maxed) this.renown++;
      else this.level++;
    }
    const gained = this.level + this.renown - from;
    if (gained > 0) this.refresh();
    return gained;
  }

  /** Points restant à dépenser. */
  get points(): number {
    return this.level - 1 - this.passives.size;
  }

  get refundCost(): number {
    return 1 + Math.floor(this.level / 5);
  }

  canTake(id: string): boolean {
    const node = this.tree.get(id);
    return this.points > 0 && node !== undefined && node.kind !== 'start' && !this.passives.has(id)
      && node.links.some((l) => l === this.start || this.passives.has(l));
  }

  take(id: string): boolean {
    if (!this.canTake(id)) return false;
    this.passives.add(id);
    this.refresh();
    return true;
  }

  /** Plus court chemin jusqu'à un nœud, lui compris. Vide s'il est déjà pris ou hors d'atteinte. */
  pathTo(id: string): string[] {
    if (this.passives.has(id) || this.tree.get(id)?.kind === 'start') return [];
    const from = new Map<string, string | null>([[this.start, null], ...[...this.passives].map((p) => [p, null] as const)]);
    const queue = [...from.keys()];
    for (let i = 0; i < queue.length && !from.has(id); i++) {
      for (const l of this.tree.get(queue[i]!)!.links) {
        if (from.has(l) || this.tree.get(l)!.kind === 'start') continue;
        from.set(l, queue[i]!);
        queue.push(l);
      }
    }
    const path: string[] = [];
    for (let at: string | null | undefined = id; at && from.get(at); at = from.get(at)) path.unshift(at);
    return path;
  }

  /** Prend tout le chemin, ou rien s'il manque des points. */
  takePath(id: string): boolean {
    const path = this.pathTo(id);
    return path.length > 0 && path.length <= this.points && path.every((p) => this.take(p));
  }

  /** Statistiques avec ces nœuds en plus, ou en moins. */
  previewNodes(ids: readonly string[], remove = false): HeroStats {
    const taken = new Set(this.passives);
    for (const id of ids) if (remove) taken.delete(id); else taken.add(id);
    return computeStats(this.data, this.equipment, this.grow(taken));
  }

  /** Ce que donne la renommée. */
  fame(): { stat: StatId; value: number }[] {
    const p = this.hero.progress.renown;
    return this.renown > 0 ? [{ stat: 'increasedDamage', value: p.damage * this.renown }, { stat: 'life', value: p.life * this.renown }] : [];
  }

  private grow(taken: ReadonlySet<string>): Growth {
    const nodes = [...taken].map((id): PassiveNode => this.tree.get(id)!);
    return { hero: this.hero, level: this.level, mods: [...nodes.flatMap((n) => n.mods), ...this.fame()], keystones: new Set(nodes.flatMap((n) => (n.keystone ? [n.keystone] : []))) };
  }

  /** Un nœud ne se rend que si les autres restent reliés au départ. */
  canRefund(id: string): boolean {
    if (!this.passives.has(id) || this.seeds < this.refundCost) return false;
    const rest = new Set(this.passives);
    rest.delete(id);
    return connected(this.tree, this.start, rest);
  }

  refund(id: string): boolean {
    if (!this.canRefund(id)) return false;
    this.seeds -= this.refundCost;
    this.passives.delete(id);
    this.refresh();
    return true;
  }

  // --- Spécialisation ----------------------------------------------------------------------------

  /** Niveau du premier trait, celui où l'on choisit. */
  get specializationLevel(): number {
    return Math.min(...this.paths.map((id) => this.data.specializations[id]!.traits[0]!.level));
  }

  /** Le premier choix est gratuit, en changer se paie en graines. */
  get specializationCost(): number {
    return this.specialization ? 10 : 0;
  }

  canSpecialize(id: string): boolean {
    return this.paths.includes(id) && id !== this.specialization && this.level >= this.specializationLevel && this.seeds >= this.specializationCost;
  }

  specialize(id: string): boolean {
    if (!this.canSpecialize(id)) return false;
    this.seeds -= this.specializationCost;
    this.specialization = id;
    this.refresh();
    return true;
  }

  // --- Gemmes de soutien -----------------------------------------------------------------------

  /** Compétence telle qu'elle est jouée, gemmes et statistiques comprises. */
  skill(id: string): ActiveSkill {
    let s = this.active.get(id);
    if (!s) {
      s = this.skillWith(id, this.supports[id]!);
      this.active.set(id, s);
    }
    return s;
  }

  /** La même compétence avec d'autres gemmes, pour comparer avant de choisir. */
  skillWith(id: string, gems: readonly (string | null)[]): ActiveSkill {
    return applySupports(this.data.skills[id]!, gems.flatMap((g) => (g ? [this.data.supports[g]!] : [])), this.stats.area, this.stats.cooldown, this.stats.manaCost);
  }

  /** Vrai si une gemme libre irait dans un emplacement vide d'une compétence équipée. */
  get gemToPlace(): boolean {
    return this.loadout.some((s) => s !== '' && this.supports[s]!.includes(null) && Object.keys(this.gems).some((g) => this.freeGems(g) > 0 && this.fits(g, s) && !this.supports[s]!.includes(g)));
  }

  freeGems(id: string): number {
    const used = Object.values(this.supports).flat().filter((g) => g === id).length;
    return (this.gems[id] ?? 0) - used;
  }

  fits(gem: string, skill: string): boolean {
    return this.data.supports[gem]!.kinds.includes(this.data.skills[skill]!.kind);
  }

  /** Pose une gemme, ou vide l'emplacement avec null. Jamais deux fois la même sur une compétence. */
  socket(skill: string, slot: number, gem: string | null): boolean {
    const slots = this.supports[skill];
    if (!slots || slot < 0 || slot >= slots.length) return false;
    if (gem !== null && (this.freeGems(gem) < 1 || !this.fits(gem, skill) || slots.includes(gem))) return false;
    slots[slot] = gem;
    this.active.delete(skill);
    return true;
  }

  /** Nouvelle gemme : celles qu'on n'a pas encore d'abord. */
  findGem(rng: Rng): string {
    const all = Object.keys(this.data.supports).filter((g) => this.known.some((s) => this.fits(g, s)));
    const fresh = all.filter((id) => !this.gems[id]);
    const id = rng.pick(fresh.length > 0 ? fresh : all);
    this.gems[id] = (this.gems[id] ?? 0) + 1;
    return id;
  }

  /** À appeler après toute modification directe, par exemple un chargement. */
  refresh(): void {
    this.growth = this.grow(this.passives);
    this.growth = { ...this.growth, mods: [...this.growth.mods, ...this.village.brews.map((id) => brewMod(this.data, this, id)), ...gifts(this.data, this)] };
    this.stats = computeStats(this.data, this.equipment, this.growth);
    this.powers = new Set<Rule>([
      ...this.growth.keystones,
      ...(this.adventure?.minors ?? []),
      ...Object.values(this.equipment).flatMap((i) => (i.unique ? [this.data.uniques[i.unique]!.power] : [])),
      ...[...setCounts(this.data, this.equipment)].flatMap(([id, n]) => (n >= 4 ? [this.data.sets[id]!.four] : [])),
      ...(this.specialization ? this.data.specializations[this.specialization]!.traits.filter((t) => this.level >= t.level).map((t) => t.power) : []),
    ]);
    this.active.clear();
  }
}
