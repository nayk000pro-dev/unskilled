import { EQUIP_SLOTS, type HeroStats, type Item, type Mod, setOf } from '../core/items';
import { DATA } from '../data';
import { type Cost, MATERIALS, PERCENT, STATS, type StatId } from '../data/schemas';
import { T } from './index';

const number = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export function statValue(stat: StatId, value: number): string {
  return PERCENT.has(stat) ? `${number(value * 100)} %` : number(value);
}

export function modText(m: Mod): string {
  return `${m.value < 0 ? '−' : '+'}${statValue(m.stat, Math.abs(m.value))} ${T.stats[m.stat]}`;
}

/** Fourchette d'un résultat possible à l'établi. */
export function outcomeText(o: { stat: StatId; min: number; max: number }): string {
  const low = statValue(o.stat, o.min).replace(' %', ''), high = statValue(o.stat, o.max);
  return `+${o.min === o.max ? high : `${low} à ${high}`} ${T.stats[o.stat]}`;
}

/** « 2 sèves, 1 noyau » */
export function materialsText(cost: Cost): string {
  return MATERIALS.flatMap((m) => (cost[m] ? [`${cost[m]} ${T.craft.materials[m][cost[m]! > 1 ? 1 : 0]}`] : [])).join(', ');
}

export function itemName(item: Item): string {
  const t = T.items;
  if (item.unique) return uniqueText(item.unique).name;
  if (item.piece) return pieceText(item.piece).name;
  if (item.rarity === 'rare') {
    const n = t.rareFirst.length;
    return `${t.rareFirst[item.nameSeed % n]} ${t.rareSecond[Math.floor(item.nameSeed / n) % t.rareSecond.length]}`;
  }
  const suffix = item.affixes.map((a) => t.affixes[a.id as keyof typeof t.affixes]).join(' et ');
  return `${baseName(item)} ${suffix}`.trim();
}

export function uniqueText(id: string): { name: string; power: string; flavour: string } {
  return T.items.uniques[id as keyof typeof T.items.uniques];
}

/** Textes d'une pièce de panoplie et de l'ensemble dont elle fait partie. */
export function pieceText(piece: string): { name: string; flavour: string; set: string; four: string } {
  const { id } = setOf(DATA, piece)!;
  const set = T.items.sets[id as keyof typeof T.items.sets];
  const [name, flavour] = set.pieces[piece as keyof typeof set.pieces] as [string, string];
  return { name, flavour, set: set.name, four: set.four };
}

export function baseName(item: Item): string {
  return T.items.bases[item.base as keyof typeof T.items.bases];
}

/** Écarts entre deux jeux de statistiques, pour la comparaison d'objets. */
export function statChanges(from: HeroStats, to: HeroStats): { text: string; better: boolean }[] {
  return STATS.flatMap((s) => {
    const d = to[s] - from[s];
    if (Math.abs(d) < 0.001) return [];
    return [{ text: `${d > 0 ? '+' : '−'}${statValue(s, Math.abs(d))} ${T.stats[s]}`, better: d > 0 }];
  });
}

export const slotName = (slot: (typeof EQUIP_SLOTS)[number]) => T.items.slots[slot];
