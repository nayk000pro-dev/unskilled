import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { conquered, gifted } from '../src/core/powers';
import { DATA } from '../src/data';
import { BOSS_MARKS } from '../src/ui/globes';

describe('cercle de mana', () => {
  it('dort sans pouvoir, puis s\'éveille au premier pouvoir, même mineur', () => {
    const c = new Character(DATA, DATA.powers.hero.id);
    expect(gifted(c, DATA)).toBe(false);
    expect(conquered(c, DATA)).toEqual([]);
    c.gather(DATA.powers.minors[0]!.cost);
    expect(gifted(c, DATA)).toBe(true);
    expect(conquered(c, DATA)).toEqual([]);
  });

  it('gagne un détail par souverain vaincu, dans n\'importe quel ordre', () => {
    const c = new Character(DATA, DATA.powers.hero.id);
    for (const [i, boss] of ['maurice', 'rhubarbe', 'odile', 'taupin', 'bernard', 'atchoum'].entries()) {
      c.claim(boss);
      expect(conquered(c, DATA)).toHaveLength(i + 1);
      expect(conquered(c, DATA)).toContain(boss);
      expect(gifted(c, DATA)).toBe(true);
    }
  });

  it('compte, dans une ancienne partie, les boss déjà dépassés', () => {
    const c = new Character(DATA, 'briselame'), per = Object.values(DATA.zones)[0]!.zonesPerBoss + 1;
    expect(gifted(c, DATA)).toBe(true);
    c.village.best = per - 1; expect(conquered(c, DATA)).toEqual([]);
    c.village.best = per; expect(conquered(c, DATA)).toEqual(['rhubarbe']);
    c.village.best = per * 40; expect(conquered(c, DATA)).toHaveLength(6);
  });

  it('connaît tous les souverains qui donnent un pouvoir', () => {
    expect([...BOSS_MARKS].sort()).toEqual(DATA.powers.majors.map((m) => m.boss).sort());
  });
});
