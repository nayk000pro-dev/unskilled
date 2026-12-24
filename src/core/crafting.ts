import type { GameData } from '../data';
import type { Cost, Material, StatId } from '../data/schemas';
import { affixOptions, grown, type Character, type Item, rollStat, setOf } from './items';
import type { Rng } from './rng';

/** `index` désigne le bonus visé dans `item.affixes`. */
export type Craft = { kind: 'ennoble' } | { kind: 'add' } | { kind: 'reroll'; index: number } | { kind: 'hone'; index: number };
/** `full` : plus rien à y faire. `fixed` : objet unique ou de panoplie. `level` : palier suivant hors de portée de l'objet. */
export type Blocked = 'full' | 'fixed' | 'level' | 'best' | 'plain';
export interface Outcome { stat: StatId; min: number; max: number }
export interface Quote { cost: Cost; outcomes: Outcome[]; blocked?: Blocked; /** Niveau d'objet qu'il faudrait. */ needs?: number }

const entries = (cost: Cost) => Object.entries(cost) as [Material, number][];
const no = (blocked: Blocked, needs?: number): Quote => ({ cost: {}, outcomes: [], blocked, needs });
/** Les paliers des hauts niveaux coûtent de plus en plus cher. */
const times = (cost: Cost, n: number): Cost => Object.fromEntries(entries(cost).map(([m, v]) => [m, v * n]));
const isFixed = (item: Item): boolean => item.rarity === 'unique' || item.rarity === 'set';
const LIMIT = { normal: 0, magic: 2, rare: 6 };

/** Prix et résultats possibles d'une action, sans rien changer. */
export function quote(data: GameData, item: Item, craft: Craft): Quote {
  const costs = data.crafting;
  const range = (without = -1, rarity = item.rarity): Outcome[] => affixOptions(data, item, rarity, without).map(([, a, tiers]) => ({ stat: a.stat, min: tiers[0]!.min, max: tiers.at(-1)!.max }));
  switch (craft.kind) {
    case 'ennoble': {
      if (item.rarity !== 'normal' && item.rarity !== 'magic') return no(isFixed(item) ? 'fixed' : 'best');
      return { cost: costs.ennoble[item.rarity], outcomes: range(-1, item.rarity === 'normal' ? 'magic' : 'rare') };
    }
    case 'add': {
      if (isFixed(item)) return no('fixed');
      if (item.rarity === 'normal') return no('plain');
      const outcomes = range();
      if (item.affixes.length >= LIMIT[item.rarity as keyof typeof LIMIT] || outcomes.length === 0) return no('full');
      return { cost: costs.add[item.rarity as 'magic' | 'rare'], outcomes };
    }
    case 'reroll': {
      if (isFixed(item)) return no('fixed');
      const outcomes = range(craft.index);
      if (!item.affixes[craft.index] || outcomes.length === 0) return no('full');
      const more = 1 + (item.rerolls ?? 0) * costs.rerollGrowth;
      return { cost: Object.fromEntries(entries(costs.reroll).map(([m, n]) => [m, Math.floor(n * more)])), outcomes };
    }
    case 'hone': {
      const affix = item.affixes[craft.index];
      if (!affix) return no('full');
      const perfect = (max: number): Quote => (affix.value < max ? { cost: costs.hone.perfect, outcomes: [{ stat: affix.stat, min: max, max }] } : no('best'));
      if (isFixed(item)) {
        const mod = (item.unique ? data.uniques[item.unique]! : setOf(data, item.piece!)!.def).mods[craft.index];
        return perfect(mod ? grown(mod.stat, mod.max, item.level) : affix.value);
      }
      const { tiers } = data.affixes[affix.id]!;
      const next = tiers.find((t) => t.min > affix.value);
      if (next && next.level <= item.level) return { cost: times(costs.hone.tier, Math.max(1, tiers.indexOf(next) - 1)), outcomes: [{ stat: affix.stat, min: next.min, max: next.max }] };
      const top = tiers.filter((t) => t.min <= affix.value).at(-1);
      const q = perfect(top?.max ?? affix.value);
      return q.blocked && next ? no('level', next.level) : q;
    }
  }
}

export function canPay(c: Character, cost: Cost): boolean {
  return entries(cost).every(([m, n]) => c.materials[m] >= n);
}

/** Paie et transforme l'objet sur place. Ne fait rien si l'action est impossible ou trop chère. */
export function craft(data: GameData, c: Character, item: Item, action: Craft, rng: Rng): boolean {
  const q = quote(data, item, action);
  if (q.blocked || !canPay(c, q.cost)) return false;
  for (const [m, n] of entries(q.cost)) c.materials[m] -= n;
  const draw = (without = -1) => {
    const options = affixOptions(data, item, item.rarity, without);
    if (options.length === 0) return null;
    const [id, a, tiers] = rng.pick(options);
    const tier = rng.pick(tiers);
    return { id, stat: a.stat, value: rollStat(rng, a.stat, tier.min, tier.max) };
  };
  if (action.kind === 'ennoble') {
    // Les bonus déjà là sont gardés. Un magique en a un ou deux, un rare au moins trois.
    const goal = item.rarity === 'normal' ? rng.int(1, 2) : Math.max(3, item.affixes.length + 1);
    item.rarity = item.rarity === 'normal' ? 'magic' : 'rare';
    for (let a = draw(); a && item.affixes.length < goal; a = draw()) item.affixes.push(a);
  } else if (action.kind === 'add') item.affixes.push(draw()!);
  else if (action.kind === 'reroll') {
    item.affixes[action.index] = draw(action.index)!;
    item.rerolls = (item.rerolls ?? 0) + 1;
  } else {
    const a = item.affixes[action.index]!, o = q.outcomes[0]!;
    a.value = o.min === o.max ? o.max : rollStat(rng, a.stat, o.min, o.max);
  }
  item.crafted = true;
  c.refresh();
  return true;
}

/** Matériaux rendus par un objet recyclé. */
export function salvageValue(data: GameData, item: Item): Cost {
  return data.crafting.salvage[item.rarity];
}

/** Ce que rendraient ces objets du sac. */
export function salvageTotal(data: GameData, c: Character, indices: readonly number[]): Cost {
  const total: Cost = {};
  for (const i of indices) {
    const item = c.bag[i];
    if (item && !item.locked) for (const [m, n] of entries(salvageValue(data, item))) total[m] = (total[m] ?? 0) + n;
  }
  return total;
}

/** Recycle des objets du sac et renvoie ce qu'ils ont rendu. */
export function salvage(data: GameData, c: Character, indices: readonly number[]): Cost {
  const total = salvageTotal(data, c, indices);
  for (const i of indices) {
    const item = c.bag[i];
    if (!item || item.locked) continue;
    c.bag[i] = null;
    c.fresh.delete(item);
  }
  c.gain(total);
  return total;
}
