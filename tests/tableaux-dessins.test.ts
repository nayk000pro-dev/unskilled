import { describe, expect, it } from 'vitest';
import ART from '../src/dragon/tableaux.json';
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
