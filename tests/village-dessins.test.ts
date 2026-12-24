import { describe, expect, it } from 'vitest';
import { DATA } from '../src/data';
import VILLAGE from '../src/dragon/village.json';

const art = VILLAGE.art as Record<string, { at: number[] }>;
describe('dessins du refuge', () => {
  it('chaque villageois a sa marche et son portrait', () => {
    for (const who of Object.keys(DATA.quests.folk)) { expect(art[`folk_${who}`]?.at.length, who).toBe(20); expect(VILLAGE.faces).toContain(`folk_${who}`); }
  });
  it('chaque bâtiment a un dessin par niveau', () => {
    for (const id of Object.keys(DATA.village.costs)) { expect(VILLAGE.faces).toContain(`npc_${id}`); for (let l = 0; l <= 3; l++) expect(art).toHaveProperty(`${id}_${l}`); }
  });
});
