import { describe, expect, it } from 'vitest';
import { salvage } from '../src/core/crafting';
import { compare, judge, leftovers, secondHand, sortBag } from '../src/core/gear';
import { Character, generateItem, type Item } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import type { ItemType, StatId } from '../src/data/schemas';
import { Settings } from '../src/game/settings';

const make = (type: ItemType, stat: StatId, value: number, more: Partial<Item> = {}): Item => {
  const base = Object.keys(DATA.bases).find((id) => DATA.bases[id]!.slot === type && !DATA.bases[id]!.class)
    ?? Object.keys(DATA.bases).find((id) => DATA.bases[id]!.slot === type)!;
  return { base, type, rarity: 'normal', level: 1, implicit: { stat, value }, affixes: [], nameSeed: 0, ...more };
};
const wear = (c: Character, item: Item, second = false) => { c.add(item); c.equip(c.bag.indexOf(item), second); };

describe('comparer deux objets', () => {
  it('dit si l’on gagne, si l’on perd ou s’il faut choisir', () => {
    const c = new Character(DATA);
    wear(c, make('torse', 'life', 40));
    expect(compare(DATA, c, make('torse', 'life', 60)).verdict).toBe('up');
    expect(compare(DATA, c, make('torse', 'life', 10)).verdict).toBe('down');
    expect(compare(DATA, c, make('torse', 'increasedDamage', 0.3)).verdict).toBe('mixed');
    expect(compare(DATA, c, make('torse', 'life', 40)).verdict).toBe('same');
    expect(compare(DATA, c, make('casque', 'life', 1)).replaced).toBeNull();
    expect(judge(0.4, -0.02)).toBe('up');
    expect(judge(0.02, -0.4)).toBe('down');
  });
  it('l’écart annoncé est celui que donne la vie ou les dégâts', () => {
    const c = new Character(DATA);
    expect(compare(DATA, c, make('torse', 'life', c.stats.life / 2)).toughness).toBeCloseTo(0.5);
    expect(compare(DATA, c, make('gants', 'attackSpeed', 0.2)).offence).toBeCloseTo(0.2);
    // Une résistance au-delà du plafond ne compte plus.
    wear(c, make('torse', 'fireResist', 0.75));
    expect(compare(DATA, c, make('casque', 'fireResist', 0.3)).verdict).toBe('same');
  });
  it('un anneau vise la main la moins bien servie, Maj vise l’autre', () => {
    const c = new Character(DATA);
    expect(secondHand(DATA, c, make('anneau', 'life', 5))).toBe(false);
    wear(c, make('anneau', 'life', 50));
    expect(secondHand(DATA, c, make('anneau', 'life', 5))).toBe(true);
    wear(c, make('anneau', 'life', 10), true);
    const ring = make('anneau', 'life', 30);
    expect(compare(DATA, c, ring)).toMatchObject({ slot: 'anneau2', verdict: 'up' });
    expect(compare(DATA, c, ring, true)).toMatchObject({ slot: 'anneau1', verdict: 'down' });
  });
});

describe('sac', () => {
  it('se range sans rien perdre, trous à la fin', () => {
    const c = new Character(DATA), rng = new Rng(4);
    for (let i = 0; i < 20; i++) c.bag[i * 2] = generateItem(DATA, rng, 5, rng.pick(['normal', 'magic', 'rare'] as const));
    const before = new Set(c.bag.filter(Boolean));
    sortBag(c);
    expect(new Set(c.bag.slice(0, 20))).toEqual(before);
    expect(c.bag.slice(20).every((i) => i === null)).toBe(true);
    const once = [...c.bag];
    sortBag(c);
    expect(c.bag).toEqual(once);
  });
  it('un objet protégé ou meilleur n’est jamais recyclé, et la protection est sauvegardée', () => {
    const c = new Character(DATA);
    wear(c, make('torse', 'life', 40));
    c.add(make('torse', 'life', 5)); c.add(make('torse', 'life', 5, { locked: true })); c.add(make('torse', 'life', 90));
    expect(leftovers(DATA, c)).toEqual([0]);
    expect(salvage(DATA, c, [1])).toEqual({});
    expect(c.bag[1]).not.toBeNull();
    c.recycle = 2;
    const copy = new Character(DATA);
    applySave(parseSave(JSON.stringify(toSave(c, { stage: 0, filter: 'normal' })))!, copy, DATA);
    expect(copy.bag[1]?.locked).toBe(true);
    expect(copy.recycle).toBe(2);
    const old = toSave(c, { stage: 0, filter: 'normal' });
    delete old.character.recycle;
    applySave(parseSave(JSON.stringify(old))!, copy, DATA);
    expect(copy.recycle).toBe(0);
  });
  it('au ramassage, ne recycle que les objets inutiles de la rareté choisie, même sac plein', () => {
    const c = new Character(DATA);
    wear(c, make('torse', 'life', 40));
    c.recycle = 1;
    for (let i = 0; i < c.bag.length - 2; i++) c.bag[i] = make('casque', 'life', 1);
    const w = new World(DATA, 1, { character: c });
    w.autoWaves = false;
    const walk = (item: Item) => { w.drop(item, w.hero.x, w.hero.y); for (let i = 0; i < 6; i++) w.step(IDLE, STEP); return c.bag.includes(item); };
    expect(walk(make('torse', 'life', 90))).toBe(true);
    expect(walk(make('torse', 'life', 5, { rarity: 'magic' }))).toBe(true);
    const before = c.materials.epluchure;
    expect(walk(make('torse', 'life', 5))).toBe(false);
    expect(w.items).toHaveLength(0);
    expect(c.materials.epluchure).toBe(before + DATA.crafting.salvage.normal.epluchure!);
  });
});

describe('réglages d’affichage', () => {
  it('se relisent, et un réglage inconnu garde la valeur par défaut', () => {
    let text = '';
    const store = { getItem: () => text, setItem: (_: string, v: string) => { text = v; } };
    const s = new Settings(store);
    s.scale = 1.3; s.numbers = 'big'; s.infos = false;
    s.save();
    expect(new Settings(store)).toMatchObject({ scale: 1.3, numbers: 'big', infos: false });
    text = '{"scale":9,"numbers":"x","infos":3}';
    expect(new Settings(store)).toMatchObject({ scale: 1, numbers: 'all', infos: false });
  });
});
