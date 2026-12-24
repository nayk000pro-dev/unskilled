import { describe, expect, it } from 'vitest';
import { craft, type Craft, quote, salvage } from '../src/core/crafting';
import { leftovers } from '../src/core/gear';
import { Character, EQUIP_SLOTS, generateItem, generatePiece, generateUnique, type Item } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { DATA } from '../src/data';
import { playZone } from './bot';

function rich(): Character {
  const c = new Character(DATA);
  c.gain({ epluchure: 9999, seve: 9999, noyau: 9999 });
  return c;
}
const sides = (item: Item) => ['prefix', 'suffix'].map((s) => item.affixes.filter((a) => DATA.affixes[a.id]!.side === s).length);
const legal = (item: Item) => {
  const per = item.rarity === 'magic' ? 1 : 3;
  expect(Math.max(...sides(item))).toBeLessThanOrEqual(per);
  expect(new Set(item.affixes.map((a) => a.id)).size).toBe(item.affixes.length);
  for (const a of item.affixes) {
    const def = DATA.affixes[a.id]!;
    expect(def.slots).toContain(item.type);
    expect(def.tiers.some((t) => t.level <= item.level && a.value >= t.min - 1e-9 && a.value <= t.max + 1e-9), `${a.id} ${a.value} niveau ${item.level}`).toBe(true);
  }
};

describe('établi', () => {
  it('chaque action donne un résultat annoncé et un objet permis', () => {
    const rng = new Rng(3), c = rich();
    for (let i = 0; i < 400; i++) {
      c.gain({ epluchure: 999, seve: 999, noyau: 99 });
      const item = generateItem(DATA, rng, rng.int(1, 9), 'normal');
      for (let k = 0; k < 14; k++) {
        const kind = rng.pick(['ennoble', 'add', 'reroll', 'hone'] as const);
        const action = (kind === 'reroll' || kind === 'hone' ? { kind, index: rng.int(0, Math.max(0, item.affixes.length - 1)) } : { kind }) as Craft;
        const q = quote(DATA, item, action), before = structuredClone(item);
        const done = craft(DATA, c, item, action, rng);
        expect(done).toBe(!q.blocked);
        if (!done) { expect(item).toEqual(before); continue; }
        legal(item);
        const changed = 'index' in action ? [item.affixes[action.index]!] : item.affixes.slice(before.affixes.length);
        expect(changed.length).toBeGreaterThan(0);
        for (const a of changed) expect(q.outcomes.some((o) => o.stat === a.stat && a.value >= o.min - 1e-9 && a.value <= o.max + 1e-9)).toBe(true);
        if (kind === 'hone') expect(changed[0]!.value).toBeGreaterThan(before.affixes['index' in action ? action.index : 0]!.value);
        if (kind === 'reroll' && new Set(q.outcomes.map((o) => o.stat)).size > 1) expect(changed[0]!.id).not.toBe(before.affixes['index' in action ? action.index : 0]!.id);
        if (kind === 'ennoble' || kind === 'add') expect(item.affixes.slice(0, before.affixes.length)).toEqual(before.affixes);
      }
    }
  });
  it('un objet devient magique, puis rare avec au moins trois bonus', () => {
    const rng = new Rng(1), c = rich(), item = generateItem(DATA, rng, 5, 'normal');
    craft(DATA, c, item, { kind: 'ennoble' }, rng);
    expect(item.rarity).toBe('magic');
    craft(DATA, c, item, { kind: 'ennoble' }, rng);
    expect(item.rarity).toBe('rare');
    expect(item.affixes.length).toBeGreaterThanOrEqual(3);
    expect(quote(DATA, item, { kind: 'ennoble' }).blocked).toBe('best');
  });
  it('ne fait rien sans matériaux, et prend le prix annoncé sinon', () => {
    const rng = new Rng(2), c = new Character(DATA), item = generateItem(DATA, rng, 5, 'normal');
    expect(craft(DATA, c, item, { kind: 'ennoble' }, rng)).toBe(false);
    c.gain({ epluchure: 5 });
    expect(craft(DATA, c, item, { kind: 'ennoble' }, rng)).toBe(true);
    expect(c.materials.epluchure).toBe(1);
  });
  it('relancer coûte de plus en plus cher', () => {
    const rng = new Rng(4), c = rich(), item = generateItem(DATA, rng, 5, 'rare');
    const price = () => quote(DATA, item, { kind: 'reroll', index: 0 }).cost;
    const first = price();
    for (let i = 0; i < 4; i++) craft(DATA, c, item, { kind: 'reroll', index: 0 }, rng);
    expect(first).toEqual({ epluchure: 3, seve: 1 });
    expect(price()).toEqual({ epluchure: 9, seve: 3 });
  });
  it('affûter respecte le niveau de l’objet', () => {
    const c = rich(), rng = new Rng(1);
    const item: Item = { ...generateItem(DATA, rng, 1, 'normal'), type: 'casque', base: 'chapeau_paille', rarity: 'magic', affixes: [{ id: 'vigueur', stat: 'life', value: 8 }] };
    expect(craft(DATA, c, item, { kind: 'hone', index: 0 }, rng)).toBe(true);
    expect(item.affixes[0]!.value).toBe(11);
    expect(quote(DATA, item, { kind: 'hone', index: 0 })).toMatchObject({ blocked: 'level', needs: 3 });
    item.level = 3;
    expect(craft(DATA, c, item, { kind: 'hone', index: 0 }, rng)).toBe(true);
    expect(item.affixes[0]!.value).toBeGreaterThanOrEqual(12);
  });
  it('un unique et une pièce de panoplie ne peuvent qu’être affûtés, jusqu’à leur maximum', () => {
    const rng = new Rng(6), c = rich();
    const piece = Object.keys(Object.values(DATA.sets)[0]!.pieces)[0]!;
    for (const item of [...Object.keys(DATA.uniques).map((id) => generateUnique(DATA, rng, 5, id)), generatePiece(DATA, rng, 5, piece)]) {
      for (const action of [{ kind: 'ennoble' }, { kind: 'add' }, { kind: 'reroll', index: 0 }] as Craft[]) expect(quote(DATA, item, action).blocked).toBe('fixed');
      item.affixes.forEach((a, index) => {
        craft(DATA, c, item, { kind: 'hone', index }, rng);
        if (item.unique) expect(a.value).toBe(DATA.uniques[item.unique]!.mods[index]!.max);
        expect(quote(DATA, item, { kind: 'hone', index }).blocked).toBe('best');
      });
    }
  });
  it('recycler vide la case et rend des matériaux ; le tri rapide épargne ce qui a été travaillé', () => {
    const rng = new Rng(7), c = rich(), before = { ...c.materials };
    const worked = generateItem(DATA, rng, 5, 'normal');
    craft(DATA, c, worked, { kind: 'ennoble' }, rng);
    // Tout porté, et bien mieux que ce qui traîne dans le sac.
    for (const slot of EQUIP_SLOTS) c.equipment[slot] = { ...generateItem(DATA, rng, 5, 'rare'), type: slot.replace(/\d$/, '') as Item['type'], affixes: [{ id: 'x', stat: 'life', value: 200 }, { id: 'x', stat: 'increasedDamage', value: 2 }] };
    c.refresh();
    for (const item of [worked, generateItem(DATA, rng, 5, 'normal'), generateItem(DATA, rng, 5, 'magic'), generateItem(DATA, rng, 5, 'rare')]) c.add(item);
    expect(leftovers(DATA, c)).toEqual([1, 2]);
    expect(salvage(DATA, c, leftovers(DATA, c))).toEqual({ epluchure: 3 });
    expect(c.bag.slice(0, 4).map(Boolean)).toEqual([true, false, false, true]);
    expect(c.materials.epluchure).toBe(before.epluchure - 4 + 3);
  });
  it('recycler puis refaire un objet n’est jamais rentable', () => {
    const { ennoble, salvage: back } = DATA.crafting;
    expect(ennoble.normal.epluchure!).toBeGreaterThan(back.magic.epluchure! - back.normal.epluchure!);
    expect(ennoble.magic.seve!).toBeGreaterThan(back.rare.seve!);
  });
  it('les stats du héros suivent un objet porté travaillé', () => {
    const rng = new Rng(1), c = rich();
    c.add({ ...generateItem(DATA, rng, 5, 'normal'), type: 'casque', base: 'chapeau_paille', rarity: 'magic', affixes: [{ id: 'vigueur', stat: 'life', value: 8 }] });
    c.equip(0);
    const life = c.stats.life;
    craft(DATA, c, c.equipment.casque!, { kind: 'hone', index: 0 }, rng);
    expect(c.stats.life).toBeGreaterThan(life);
  });
  it('les matériaux et le travail fait passent par la sauvegarde ; une ancienne se lit toujours', () => {
    const rng = new Rng(8), c = rich(), item = generateItem(DATA, rng, 5, 'rare');
    craft(DATA, c, item, { kind: 'reroll', index: 0 }, rng);
    c.add(item);
    const save = parseSave(JSON.stringify(toSave(c, { stage: 1, filter: 'normal' })))!;
    const d = new Character(DATA);
    applySave(save, d, DATA);
    expect(d.materials).toEqual(c.materials);
    expect(d.bag[0]).toEqual(item);
    delete save.character.materials;
    applySave(parseSave(JSON.stringify(save))!, d, DATA);
    expect(d.materials).toEqual({ epluchure: 0, seve: 0, noyau: 0 });
  });
  it('une zone jouée rapporte des épluchures et de la sève', () => {
    const c = new Character(DATA);
    expect(playZone(5, 2, c).finished).toBe(true);
    expect(c.materials.epluchure).toBeGreaterThan(0);
    expect(c.materials.seve).toBeGreaterThan(0);
  });
});
