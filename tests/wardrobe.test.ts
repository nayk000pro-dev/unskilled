import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { accept, claim } from '../src/core/quests';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { cosmetic, cosmeticsOf, dress, merge, newWardrobe, packed, pledged, reclaim, rummage, undress } from '../src/core/wardrobe';
import { World } from '../src/core/world';
import { DATA } from '../src/data';
import { ARM_LOOKS } from '../src/game/arm-art';
import { readWardrobe, writeWardrobe } from '../src/game/closet';
import { OUTFITS } from '../src/game/outfit-art';
import { T } from '../src/i18n';

const hero = () => new Character(DATA, DATA.powers.hero.id);
const all = cosmeticsOf(DATA), { outfits, weapons } = DATA.cosmetics;
const drawer = (start: Record<string, string> = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('cosmétiques', () => {
  it('chaque tenue et chaque apparence est dessinée et racontée', () => {
    expect(Object.keys(OUTFITS).sort()).toEqual(Object.keys(outfits).sort());
    expect([...ARM_LOOKS].sort()).toEqual(Object.keys(weapons).sort());
    expect(Object.keys(T.looks.list).sort()).toEqual([...all].sort());
    for (const id of all) if (!cosmetic(DATA, id)!.from.start) expect(T.looks.list[id as keyof typeof T.looks.list]).toHaveProperty('hint');
  });
  it('trois apparences par type d\'arme, et des quêtes comme des trouvailles partout', () => {
    for (const group of [Object.values(outfits), ...['briselame', 'faucheuse', 'tisse_vent', 'encriere'].map((t) => Object.values(weapons).filter((x) => x.type === t))]) {
      expect(group.length).toBeGreaterThanOrEqual(3);
      expect(group.some((x) => x.from.quest)).toBe(true);
      expect(group.some((x) => x.from.chest || x.from.elite || x.from.enemy || x.from.boss)).toBe(true);
    }
  });
  it('ne change ni les statistiques, ni les pouvoirs', () => {
    const plain = hero(), smart = hero();
    for (const id of all) smart.wardrobe.owned.add(id);
    const before = JSON.stringify([plain.stats, plain.loadout]);
    for (const id of all) { expect(dress(DATA, smart.wardrobe, id)).toBe(true); expect(JSON.stringify([smart.stats, smart.loadout])).toBe(before); }
  });
  it('on ne porte que ce qu\'on possède, et l\'arme retrouve son dessin d\'origine', () => {
    const w = newWardrobe(DATA);
    expect(dress(DATA, w, 'carton')).toBe(false);
    expect(w.outfit).toBe('sweat');
    w.owned.add('tige');
    dress(DATA, w, 'tige');
    expect(w.weapons).toEqual({ briselame: 'tige' });
    undress(w, 'briselame');
    expect(w.weapons).toEqual({});
  });
  it('les trouvailles arrivent une à une, puis plus jamais', () => {
    const w = new World(DATA, 3, { character: hero() }), got: string[] = [];
    w.events.length = 0;
    for (let i = 0; i < 20000; i++) rummage(w, 'chest');
    for (let i = 0; i < 2000; i++) rummage(w, 'boss', 'odile');
    for (const e of w.events) if (e.type === 'cosmetic') got.push(e.id);
    expect([...got].sort()).toEqual(all.filter((id) => { const f = cosmetic(DATA, id)!.from; return f.chest || f.boss === 'odile'; }).sort());
  });
  it('une quête payée donne sa tenue, et une ancienne partie la retrouve', () => {
    const c = hero();
    expect(pledged(DATA, 'prune', 1)).toEqual(['cire']);
    expect(accept(DATA, c, 'prune')).toBe(true);
    c.village.quests[0]!.n = 99;
    expect(claim(DATA, c, 'prune', new Rng(1))?.looks).toEqual(['cire']);
    expect(c.wardrobe.owned.has('cire')).toBe(true);
    const old = hero();
    old.village.told.prune = 1;
    reclaim(DATA, old);
    expect(old.wardrobe.owned.has('cire')).toBe(true);
  });
  it('suit la sauvegarde, et une partie d\'avant garde sa tenue de départ', () => {
    const c = hero();
    c.wardrobe.owned.add('odile');
    dress(DATA, c.wardrobe, 'odile');
    const text = JSON.stringify(toSave(c, { stage: 0, filter: 'normal' })), back = hero();
    applySave(parseSave(text)!, back, DATA);
    expect(back.wardrobe.owned.has('odile')).toBe(true);
    const old = JSON.parse(text);
    delete old.character.wardrobe;
    const plain = hero();
    applySave(parseSave(JSON.stringify(old))!, plain, DATA);
    expect(packed(plain.wardrobe)).toEqual({ owned: ['sweat'], outfit: 'sweat', weapons: {} });
  });
  it('une seule garde-robe pour toutes les parties, qui résiste aux données abîmées', () => {
    const box = drawer(), w = newWardrobe(DATA), again = newWardrobe(DATA);
    for (const id of ['taupin', 'harpe']) { w.owned.add(id); dress(DATA, w, id); }
    writeWardrobe(box, w);
    readWardrobe(box, again);
    expect(packed(again)).toEqual(packed(w));
    for (const bad of ['{', 'null', '[]', '{"owned":3}', '{"owned":["inconnu",4],"outfit":"inconnu","weapons":{"briselame":"harpe"}}']) {
      const x = newWardrobe(DATA);
      readWardrobe(drawer({ 'unskilled.garde-robe': bad }), x);
      expect(packed(x)).toEqual({ owned: ['sweat'], outfit: 'sweat', weapons: {} });
    }
    merge(DATA, again, { owned: ['cintre'], outfit: 'sweat', weapons: { tisse_vent: 'cintre' } }, false);
    expect(again.outfit).toBe('taupin');
    expect(again.weapons.tisse_vent).toBe('harpe');
  });
});
