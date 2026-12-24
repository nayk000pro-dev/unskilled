import { describe, expect, it } from 'vitest';
import { ADDS } from '../src/core/boss';
import { Character } from '../src/core/items';
import { IDLE, type Commands, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateLair, stageAt, stageFor } from '../src/core/zone';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';
import { playCampaign, playZone } from './bot';

function lair(level = 3): { w: World; b: Enemy } {
  const w = new World(DATA, 5, { zone: generateLair(DATA, 'potager', 5), level });
  return { w, b: w.boss! };
}
const step = (w: World, seconds: number, cmd: Partial<Commands> = {}) => { for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, ...cmd }); };
/** Réveille le boss et l'amène au début d'une phase. */
function wakeAt(phase: number) {
  const { w, b } = lair();
  w.hero.x = b.x; w.hero.y = b.y + 200;
  w.step(IDLE);
  b.boss!.phase = phase;
  b.life = b.def.life * (phase === 0 ? 1 : b.boss!.def.phases[phase - 1]!.until);
  return { w, b };
}
/** Fait lancer une attaque précise tout de suite. */
function force(b: Enemy, name: string) {
  const pattern = b.boss!.def.phases[b.boss!.phase]!.pattern;
  expect(pattern).toContain(name);
  Object.assign(b.boss!, { step: pattern.indexOf(name), pause: 0, attack: null });
  b.state = 'approach';
}
/** Frappe directe, pour ne pas dépendre du combat. */
function blow(w: World, b: Enemy, life: number) {
  b.life = life;
  Object.assign(w.hero, { x: b.x, y: b.y + 60, px: b.x, py: b.y + 60, attack: null, roll: null });
  w.hero.cooldowns = {};
  w.invincible = true;
  step(w, 0.4, { attack: true, aimX: b.x, aimY: b.y });
}

describe('étapes', () => {
  it('un boss toutes les trois zones, et les niveaux montent sans trou', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => stageAt(n, 3))).toEqual([
      { level: 1, boss: false }, { level: 2, boss: false }, { level: 3, boss: false }, { level: 3, boss: true },
      { level: 4, boss: false }, { level: 5, boss: false }, { level: 6, boss: false }, { level: 6, boss: true }, { level: 7, boss: false },
    ]);
    for (let level = 1; level < 20; level++) {
      expect(stageAt(stageFor(level, 3), 3)).toEqual({ level, boss: false });
      expect(stageAt(stageFor(level, 3, true), 3).boss).toBe(true);
    }
  });
});

describe('boss du printemps', () => {
  it('dort jusqu’à ce que le héros avance', () => {
    const { w, b } = lair();
    step(w, 3);
    expect(b.state).toBe('sleep');
    step(w, 1, { moveX: -1, moveY: -1 });
    expect(b.state).not.toBe('sleep');
    expect(w.exitOpen).toBe(false);
  });
  it('annonce chaque coup au sol au moins 0,6 s, à tous les niveaux', () => {
    for (const phase of [0, 1, 2]) {
      const { w, b } = wakeAt(phase);
      for (const name of new Set(b.boss!.def.phases[phase]!.pattern)) {
        w.hazards.length = 0;
        w.hero.x = b.x; w.hero.y = b.y + 150;
        force(b, name);
        w.step(IDLE);
        expect(b.boss!.attack, name).toBe(name);
        expect(b.t).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph - STEP * 1.5);
        for (const z of w.hazards) expect(z.telegraph).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
      }
    }
  });
  it('ne tue jamais d’un seul coup un héros du niveau attendu', () => {
    for (const level of [3, 6, 9]) {
      const c = new Character(DATA);
      c.level = level * 2; c.refresh();
      for (const a of Object.values(DATA.bosses.rhubarbe!.attacks)) {
        if (a.kind === 'summon') continue;
        expect((a.damage * (1 + DATA.zones.potager!.levelDamage * (level - 1))) / c.stats.life, `niveau ${level}`).toBeLessThan(0.5);
      }
    }
  });
  it('change de phase deux fois : intouchable, sol vidé, fioles pleines', () => {
    const { w, b } = wakeAt(0);
    for (const next of [1, 2]) {
      w.hero.lifeCharges = 0;
      const floor = b.def.life * b.boss!.def.phases[b.boss!.phase]!.until;
      blow(w, b, floor + 1);
      expect(b.boss!.phase).toBe(next);
      expect(b.life).toBeCloseTo(floor);
      expect(b.boss!.transition).toBeGreaterThan(0);
      expect(w.hero.lifeCharges).toBe(DATA.hero.flasks.maxCharges);
      step(w, 1, { attack: true, aimX: b.x, aimY: b.y });
      expect(b.life).toBeCloseTo(floor);
      step(w, 1.5);
      expect(b.boss!.transition).toBe(0);
    }
  });
  it('la couronne épargne d’abord le centre, puis l’extérieur', () => {
    const trial = (first: number, second: number) => {
      const { w, b } = wakeAt(2);
      force(b, 'couronne');
      w.hero.x = b.x; w.hero.y = b.y + first;
      w.step(IDLE);
      const a = b.boss!.def.attacks.couronne!;
      if (a.kind !== 'crown') throw new Error();
      step(w, a.telegraph + 0.05);
      w.hero.y = b.y + second;
      step(w, a.gap);
      return w.stats.life - w.hero.life;
    };
    expect(trial(100, 250)).toBe(0);
    expect(trial(250, 250)).toBeGreaterThan(0);
    expect(trial(100, 100)).toBeGreaterThan(0);
  });
  it('une charge dans un rocher l’assomme et arrête la série', () => {
    const { w, b } = wakeAt(1);
    w.invincible = true;
    const rock = w.obstacles[0]!;
    w.hero.x = rock.x + (rock.x - b.x) * 0.4; w.hero.y = rock.y + (rock.y - b.y) * 0.4;
    force(b, 'ruee');
    let crashed = false;
    for (let i = 0; i < 240 && !crashed; i++) { w.step(IDLE); crashed = w.events.splice(0).some((e) => e.type === 'crash'); }
    expect(crashed).toBe(true);
    expect(b.state).toBe('stagger');
    expect(b.t).toBeGreaterThan(1.5);
    step(w, 1);
    expect(b.state).toBe('stagger');
  });
  it('appelle des renforts en nombre limité, qui tombent avec elle', () => {
    const { w, b } = wakeAt(1);
    w.invincible = true;
    const adds = () => w.enemies.filter((e) => e.pack === ADDS).length;
    for (let i = 0; i < 4; i++) { force(b, 'appel'); step(w, 1.5); }
    expect(adds()).toBeGreaterThan(0);
    expect(adds()).toBeLessThanOrEqual(5);
    b.boss!.phase = 2;
    blow(w, b, 1);
    expect(b.alive).toBe(false);
    expect(w.enemies).toHaveLength(0);
    expect(w.exitOpen).toBe(true);
    const c = w.character;
    expect([...w.items.map((g) => g.item), ...c.bag].filter((i) => i?.rarity === 'unique').length).toBeGreaterThan(0);
    expect(c.seeds).toBeGreaterThanOrEqual(6);
    expect(Object.values(c.gems).reduce((a, n) => a + n, 0)).toBe(2);
    expect(c.level).toBeGreaterThan(1);
  });
  it('repart de zéro après une mort', () => {
    const { w, b } = wakeAt(1);
    force(b, 'appel');
    step(w, 1.5);
    w.hurt(9999, 'fire');
    expect(w.hero.dead).toBe(true);
    w.respawn();
    expect([b.life, b.boss!.phase, b.state]).toEqual([b.def.life, 0, 'sleep']);
    expect(w.enemies).toHaveLength(1);
    expect(w.hazards).toHaveLength(0);
  });
  it('une partie neuve enchaîne six zones et deux boss sans blocage', () => {
    const c = new Character(DATA);
    const stages = playCampaign(3, c, 8);
    expect(stages.every((s) => s.finished)).toBe(true);
    expect(stages.filter((s) => s.boss)).toHaveLength(2);
    expect(c.level).toBeGreaterThanOrEqual(8);
    expect(c.passives.size).toBe(c.level - 1);
  }, 20000);
  it('se bat jusqu’au bout avec un joueur automatique', () => {
    const c = new Character(DATA);
    c.level = 7; c.refresh();
    const r = playZone(11, 3, c, 900, true);
    expect(r.finished).toBe(true);
  });
});
