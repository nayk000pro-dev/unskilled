import { describe, expect, it } from 'vitest';
import ART from '../src/dragon/tableaux.json';
import { DATA } from '../src/data';
import { armOf } from '../src/dragon/heros';
import HEROS from '../src/dragon/heros.json';
import SHEET from '../src/dragon/images/tableaux.png?inline';
import VILLAGE from '../src/dragon/village.json';
import STORIES from '../src/ui/story-art?raw';
import TITLE from '../src/ui/title-art?raw';

describe('dessins de l’écran titre et des récits', () => {
  it('chaque dessin tient dans sa planche', () => {
    const png = atob(SHEET.split(',')[1]!), size = (i: number) => (png.charCodeAt(i + 2) << 8) | png.charCodeAt(i + 3), w = size(16), h = size(20);
    expect(w).toBeGreaterThan(0);
    for (const a of Object.values(ART)) for (let i = 0; i < a.at.length; i += 2) { expect(a.at[i]! + a.w).toBeLessThanOrEqual(w); expect(a.at[i + 1]! + a.h).toBeLessThanOrEqual(h); }
  });
  it('chaque dessin posé dans un tableau existe', () => {
    const code = STORIES + TITLE;
    const named = [...code.matchAll(/'((?:heros|coeur)_\w+|gardienne|tour|arbre|couronne)'/g)].map((m) => m[1]!);
    expect(named.length).toBeGreaterThan(8);
    for (const k of named) expect(ART).toHaveProperty(k);
    for (const who of ['margote', 'basile', 'josephine', 'barnabe', 'celeste', 'marcel']) expect(VILLAGE.art).toHaveProperty(`folk_${who}`);
  });
});

describe('héros, armes et montures dessinés', () => {
  const { heros, armes, montures } = HEROS as unknown as Record<string, Record<string, number[]>>, types = { briselame: 'lame', faucheuse: 'faux', tisse_vent: 'arc', encriere: 'plume' };
  it('chaque tenue a ses pas pour chaque arme, et de quoi monter en selle', () => {
    for (const id of Object.keys(DATA.cosmetics.outfits)) { for (const f of Object.values(types)) expect(heros![`${id}_${f}`]).toHaveLength(60 * 6); expect(heros![`${id}_selle`]).toHaveLength(8 * 6); }
    for (const [id, f] of Object.entries(types)) { expect(heros![`${id}_${f}`]).toHaveLength(60 * 6); expect(heros![`${id}_selle`]).toHaveLength(8 * 6); }
  });
  it('chaque apparence d’arme se tient et se montre dans le menu', () => {
    for (const [id, { type }] of [...Object.entries(DATA.cosmetics.weapons), ...Object.keys(types).map((type) => ['origine', { type }] as const), ['parapluie', { type: 'briselame' }] as const]) {
      const key = `${id}_${types[type as keyof typeof types]}`;
      expect(armes![key]).toHaveLength(60 * 6); expect(armes![`${key}_vignette`]).toHaveLength(6);
      if (id !== 'origine' && id !== 'parapluie') expect(armOf(`arme_${id}`).id).toBe(id);
    }
    expect(armOf('bow_tendu')).toEqual({ id: 'origine', family: 'arc' }); expect(armOf('arme_givre_tendu').id).toBe('givre');
  });
  it('chaque monture a ses deux couches et la place du cavalier', () => {
    for (const id of Object.keys(DATA.mounts.list)) { expect(montures![id]).toHaveLength(80 * 6); expect(montures![`${id}_place`]).toHaveLength(80); }
  });
});
