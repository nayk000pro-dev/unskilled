import { describe, expect, it } from 'vitest';
import { AFFLICTION, AILMENT } from '../src/core/elements';
import { Character } from '../src/core/items';
import { IDLE, type Commands, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateZone } from '../src/core/zone';
import { DATA } from '../src/data';
import { T } from '../src/i18n';

function arena(cls = 'briselame'): World {
  const w = new World(DATA, 1, { character: new Character(DATA, cls) });
  w.autoWaves = false;
  w.obstacles.length = 0;
  w.stats.critChance = 0;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
/** Cible immobile, avec beaucoup de vie si demandé. */
function dummy(w: World, x: number, y = 0, life = 9000, kind = 'epouvantail'): Enemy {
  const e = w.spawn(kind, x, y);
  e.def = { ...e.def, life };
  Object.assign(e, { life, state: 'stagger', t: 99 });
  return e;
}
const hit = { damage: 20, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 };
const strike = (w: World, heavy = false) => { w.step(IDLE); w.strike(60, 0, 20, { ...hit, hitstopMs: heavy ? 1 : 0 }, new Set()); };
const count = (w: World, type: string) => w.events.filter((e) => e.type === type).length;

describe('froid', () => {
  it('ralentit, gèle, puis laisse un répit', () => {
    const w = arena();
    const e = dummy(w, 60, 0, 300);
    w.stats.cold = 0.5;
    strike(w);
    expect(w.grip(e)).toBeCloseTo(1 - AILMENT.cold.slow);
    for (let i = 0; i < 3; i++) strike(w);
    expect(e.ail.frozen).toBeGreaterThan(0);
    run(w, AILMENT.cold.frozen + 0.1);
    expect(e.ail.frozen).toBeLessThanOrEqual(0);
    for (let i = 0; i < 4; i++) strike(w);
    expect(count(w, 'freeze')).toBe(1);
  });
  it('un ennemi gelé ne frappe pas, et un coup lourd le brise', () => {
    const w = arena();
    const e = dummy(w, 60);
    strike(w, true);
    const normal = 9000 - e.life;
    Object.assign(e, { state: 'windup', t: 0.2, targetX: 0, targetY: 0 });
    e.ail.frozen = 1;
    run(w, 0.6);
    expect(w.hero.life).toBe(w.stats.life);
    const before = e.life;
    strike(w, true);
    expect((before - e.life) / normal).toBeGreaterThan(1.2);
    expect([count(w, 'shatter'), e.ail.frozen]).toEqual([1, 0]);
  });
  it('les éclats de la glace blessent et refroidissent les voisins, même si le coup achève', () => {
    for (const life of [9000, 5]) {
      const w = arena();
      const e = dummy(w, 60, 0, life);
      const near = dummy(w, 150);
      const far = dummy(w, 400);
      e.ail.frozen = 1;
      strike(w, true);
      expect(count(w, 'shatter')).toBe(1);
      expect([near.life < 9000, near.ail.chill > 0, far.life]).toEqual([true, true, 9000]);
    }
  });
  it('ne gèle ni élite ni boss, mais entame leur jauge de rupture', () => {
    const w = arena();
    const e = w.spawn('epouvantail', 60, 0, ['vif']);
    const plain = w.spawn('epouvantail', 900, 0, ['vif']);
    w.stats.cold = 1;
    while (count(w, 'freeze') === 0) strike(w);
    expect(e.ail.frozen).toBe(0);
    expect(e.elite!.rupture).toBeGreaterThan(plain.elite!.ruptureMax * AILMENT.cold.rupture);
  });
});

describe('foudre', () => {
  it('fait encaisser plus et saute sur trois voisins au troisième coup', () => {
    const w = arena();
    w.stats.lightning = 0.3;
    dummy(w, 60);
    const near = [-80, -30, 30, 80].map((y) => dummy(w, 170, y));
    const far = dummy(w, 560);
    for (let i = 0; i < 2; i++) strike(w);
    expect(count(w, 'arc')).toBe(0);
    strike(w);
    expect(count(w, 'arc')).toBe(3);
    expect(near.filter((e) => e.life < 9000 && e.ail.shock > 0)).toHaveLength(3);
    expect(far.life).toBe(9000);
  });
  it('un ennemi foudroyé qui meurt se décharge sur ses voisins', () => {
    const w = arena();
    w.stats.lightning = 0.3;
    dummy(w, 60, 0, 5);
    const near = dummy(w, 170);
    strike(w);
    expect([count(w, 'arc'), near.life < 9000]).toEqual([1, true]);
  });
  it('la décharge ne coupe pas une attaque annoncée', () => {
    const w = arena();
    w.stats.lightning = 0.3;
    dummy(w, 60, 0, 5);
    const near = dummy(w, 170);
    Object.assign(near, { state: 'windup', t: 0.5 });
    strike(w);
    expect(near.state).toBe('windup');
  });
});

describe('poison', () => {
  it('inflige une fois et demie sa part, et se cumule', () => {
    const w = arena();
    const e = dummy(w, 60);
    w.stats.poison = 0.5;
    strike(w);
    const stock = e.ail.poison, before = e.life;
    strike(w);
    expect(e.ail.poison).toBeGreaterThan(stock * 1.5);
    const all = e.ail.poison, left = e.life;
    run(w, AILMENT.poison.seconds + 0.6);
    expect(e.ail.poison).toBe(0);
    expect(Math.abs(left - e.life - all)).toBeLessThan(6);
    expect(before).toBeGreaterThan(left);
  });
  it('peut achever, et compte comme une victoire', () => {
    const w = arena();
    const e = dummy(w, 60, 0, 40, 'navet');
    Object.assign(e.ail, { poison: 200, poisoned: 4, next: 0.1 });
    run(w, 2);
    expect(w.kills).toBe(1);
  });
});

describe('sur le héros', () => {
  it('chaque élément a sa résistance', () => {
    for (const [type, stat] of [['cold', 'coldResist'], ['lightning', 'lightningResist'], ['fire', 'fireResist']] as const) {
      const w = arena();
      w.hurt(40, type);
      const bare = w.stats.life - w.hero.life;
      const v = arena();
      v.stats[stat] = 0.5;
      v.hurt(40, type);
      expect(v.stats.life - v.hero.life).toBeCloseTo(bare / 2, 0);
    }
  });
  it('le froid ralentit, la foudre renforce le coup suivant', () => {
    const w = arena();
    w.hurt(5, 'cold');
    run(w, 0.5, { moveX: 1 });
    const v = arena();
    run(v, 0.5, { moveX: 1 });
    expect(w.hero.x / v.hero.x).toBeCloseTo(1 - AFFLICTION.slow, 1);
    const s = arena();
    s.hurt(5, 'lightning');
    const before = s.hero.life;
    s.hurt(50, 'fire'); s.hero.invulnerable = 0;
    expect(before - s.hero.life).toBe(60);
    s.hurt(10, 'fire');
    expect(before - s.hero.life).toBe(70);
  });
  it('le poison ne tue pas, et une fiole de vie le soigne', () => {
    const w = arena();
    w.hero.life = 10;
    Object.assign(w.hero, { poison: 500, poisoned: 3 });
    run(w, 3.2);
    expect([w.hero.dead, w.hero.poison, Math.round(w.hero.life)]).toEqual([false, 0, 1]);
    Object.assign(w.hero, { poison: 50, poisoned: 3 });
    w.step({ ...IDLE, lifeFlask: true });
    expect(w.hero.poison).toBe(0);
  });
  it('toutes les résistances se répartissent', () => {
    const c = new Character(DATA);
    c.add({ base: 'anneau_jade', type: 'anneau', rarity: 'magic', level: 2, nameSeed: 0, implicit: { stat: 'poisonResist', value: 0.1 }, affixes: [{ id: 'harmonie', stat: 'allResist', value: 0.05 }] });
    c.equip(0);
    expect([c.stats.fireResist, c.stats.coldResist, c.stats.poisonResist, c.stats.allResist].map((v) => Math.round(v * 100))).toEqual([5, 5, 15, 0]);
  });
});

describe('monstres', () => {
  it('les éléments arrivent à partir du niveau 2', () => {
    const kinds = (level: number) => new Set(Array.from({ length: 12 }, (_, i) => generateZone(DATA, 'potager', i, level).spawns).flat().flatMap((s) => [s.kind, ...(s.elite ?? [])]));
    const news = ['vesse', 'congere', 'pissenlit', 'givrant', 'orageux', 'toxique'];
    expect(news.filter((k) => kinds(1).has(k))).toEqual([]);
    expect(news.filter((k) => !kinds(5).has(k))).toEqual([]);
    for (const k of Object.keys(DATA.monsters)) expect(T.monsters[k as keyof typeof T.monsters]).toBeTruthy();
    for (const k of Object.keys(DATA.elites.modifiers)) expect(T.elites[k as keyof typeof T.elites]).toBeTruthy();
  });
  it.each(['givrant', 'orageux', 'toxique'])('une élite %s sème des zones annoncées', (mod) => {
    const w = arena();
    const e = w.spawn('epouvantail', 260, 0, [mod]);
    for (let i = 0; i < 300 && w.hazards.length === 0; i++) w.step(IDLE);
    expect(w.hazards.length).toBeGreaterThan(0);
    for (const z of w.hazards) { expect(z.t).toBeGreaterThan(0.6); expect(z.type).toBe(DATA.elites.modifiers[mod]!.element); }
    expect('type' in e.def.attack && e.def.attack.type).toBe(DATA.elites.modifiers[mod]!.element);
  });
});
