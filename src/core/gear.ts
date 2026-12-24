import type { GameData } from '../data';
import type { HeroDef } from '../data/schemas';
import { RESIST_CAP, elementalTaken, outgoingDamage, physicalTaken } from './damage';
import { type Character, EQUIP_SLOTS, type EquipSlot, type HeroStats, type Item, RARITIES } from './items';
import { ELEMENTS } from './elements';
import { scaling } from './zone';

/** Dégâts par seconde estimés, hors compétences et pouvoirs. Un bonus soumis à condition compte pour la part du temps où il sert. Ne sert qu'à comparer deux équipements. */
export function offence(s: HeroStats, hero: HeroDef): number {
  const hit = outgoingDamage({ base: hero.baseDamage, added: s.addedDamage, increased: [s.increasedDamage, s.execute * 0.35, s.opener * 0.15, s.eliteDamage * 0.35, s.momentum * 0.3], more: [s.more - 1] });
  return hit * s.attackSpeed * (1 + s.critChance * (s.critMultiplier - 1)) * (1 + ELEMENTS.reduce((a, k) => a + s[k], 0) + s.critChance * s.bleed);
}

/** Dégâts bruts à recevoir avant de tomber : six coups physiques pour un de chaque élément, à la force des monstres du niveau. */
export function toughness(data: GameData, s: HeroStats, level: number): number {
  const hit = 22 * scaling(data.zones.potager, level).damage;
  const elements = [s.fireResist, s.coldResist, s.lightningResist, s.poisonResist];
  const taken = physicalTaken(hit, s.armour) * 0.6 + elements.reduce((a, r) => a + elementalTaken(hit, Math.min(r, RESIST_CAP)) * 0.1, 0);
  return ((s.life + s.barrier) * hit) / taken / (1 - s.dodge);
}

/** `up` : à porter ; `down` : moins bon ; `mixed` : on gagne d'un côté et on perd de l'autre ; `same` : ni dégâts ni solidité ne changent. */
export type Verdict = 'up' | 'down' | 'mixed' | 'same';
export interface Comparison {
  /** Écarts en part : 0,12 = 12 % de plus. */
  offence: number;
  toughness: number;
  verdict: Verdict;
  /** Emplacement visé et objet qui le quitterait. */
  slot: EquipSlot;
  replaced: Item | null;
  /** Un pouvoir ou une panoplie est en jeu : les chiffres ne disent pas tout. */
  special: boolean;
}

const EPS = 0.004;

export function judge(offenceGain: number, toughnessGain: number): Verdict {
  const best = Math.max(offenceGain, toughnessGain), worst = Math.min(offenceGain, toughnessGain);
  if (best < EPS && worst > -EPS) return 'same';
  // Une petite perte face à un grand gain ne mérite pas d'hésiter.
  if (best >= EPS && worst > Math.min(-EPS, -best / 4)) return 'up';
  if (worst <= -EPS && best < Math.max(EPS, -worst / 4)) return 'down';
  return 'mixed';
}

function compareAt(data: GameData, c: Character, item: Item, second: boolean): Comparison {
  const next = c.preview(item, second), slot = c.slotFor(item, second), replaced = c.equipment[slot] ?? null;
  const gain = offence(next, c.hero) / offence(c.stats, c.hero) - 1;
  const guard = toughness(data, next, c.level) / toughness(data, c.stats, c.level) - 1;
  return { offence: gain, toughness: guard, verdict: judge(gain, guard), slot, replaced, special: [item, replaced].some((i) => i?.unique || i?.piece) };
}

/** Main où un anneau ira : celle qui rend le plus. `other` demande l'autre. */
export function secondHand(data: GameData, c: Character, item: Item, other = false): boolean {
  if (item.type !== 'anneau') return false;
  if (!c.equipment.anneau1 || !c.equipment.anneau2) return other ? c.equipment.anneau1 === undefined : c.equipment.anneau1 !== undefined;
  const score = (x: Comparison) => (1 + x.offence) * (1 + x.toughness);
  return (score(compareAt(data, c, item, true)) > score(compareAt(data, c, item, false))) !== other;
}

export function compare(data: GameData, c: Character, item: Item, other = false): Comparison {
  return compareAt(data, c, item, secondHand(data, c, item, other));
}

/** Normal ou magique, jamais travaillé, non protégé et pas meilleur que l'objet porté. */
export function useless(data: GameData, c: Character, item: Item): boolean {
  return (item.rarity === 'normal' || item.rarity === 'magic') && !item.crafted && !item.locked && compare(data, c, item).verdict !== 'up';
}

/** Objets du sac à recycler sans regret. */
export function leftovers(data: GameData, c: Character): number[] {
  return c.bag.flatMap((item, i) => (item && useless(data, c, item) ? [i] : []));
}

/** L'objet part-il en matériaux dès le ramassage ? */
export function recycledOnPickup(data: GameData, c: Character, item: Item): boolean {
  return RARITIES.indexOf(item.rarity) < c.recycle && useless(data, c, item);
}

/** Range le sac : par emplacement, puis du plus rare au plus commun, puis par niveau. Les trous vont à la fin. */
export function sortBag(c: Character): void {
  const place = (i: Item) => EQUIP_SLOTS.findIndex((s) => s === i.type || s === `${i.type}1`);
  const items = c.bag.filter((i): i is Item => i !== null)
    .sort((a, b) => place(a) - place(b) || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.level - a.level || a.base.localeCompare(b.base));
  for (let i = 0; i < c.bag.length; i++) c.bag[i] = items[i] ?? null;
}
