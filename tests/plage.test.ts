import { describe, expect, it } from 'vitest';
import { shielded } from '../src/core/boss';
import { covered, TRIP } from '../src/core/holiday';
import { Character, generatePiece, generateUnique, originOf } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { HEAT, shaded } from '../src/core/summer';
import { IDLE, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateLair, generateZone, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';

const SUN = DATA.zones.plage!.sun!, DEF = DATA.bosses.bernard!;
const run = (w: World, seconds: number) => { for (let i = 0; i < Math.round(seconds / STEP); i++) w.step(IDLE); };

/** Une plage sans monstres. */
function beach(seed = 3): World {
  const zone = generateZone(DATA, 'plage', seed, 13);
  zone.spawns.length = 0;
  return new World(DATA, seed, { zone, level: 13, character: new Character(DATA) });
}
/** Bernard, à l'instant de lancer cette attaque. */
function casting(name: string, phase = DEF.phases.findIndex((p) => p.pattern.includes(name)), at?: { x: number; y: number }, seed = 5) {
  const w = new World(DATA, seed, { zone: generateLair(DATA, 'plage', seed, 15), level: 15, character: new Character(DATA) });
  const b = w.boss!, place = () => Object.assign(w.hero, at ?? { x: b.x, y: b.y + 150 });
  w.invincible = true;
  place(); w.step(IDLE); place();
  b.life = b.def.life * (phase === 0 ? 1 : DEF.phases[phase - 1]!.until);
  Object.assign(b.boss!, { phase, step: DEF.phases[phase]!.pattern.indexOf(name), pause: 0, attack: null });
  b.state = 'approach';
  w.step(IDLE);
  expect(b.boss!.attack).toBe(name);
  return { w, b };
}

describe('Plage Caniculaire', () => {
  it('vient après les Neiges, puis les trois régions se relaient', () => {
    expect([12, 13, 15, 16, 19, 22, 25, 28, 31].map((l) => stretchAt(DATA, l).zone)).toEqual(['neiges', 'plage', 'plage', 'plage', 'potager', 'neiges', 'plage', 'potager', 'neiges']);
    expect(generateLair(DATA, 'plage', 1, 15).boss!.id).toBe('bernard');
  });

  it('plante ses parasols sur du sable libre, dans presque chaque salle', () => {
    let rooms = 0, shades = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const z = generateZone(DATA, 'plage', seed, 13);
      rooms += z.rooms.length; shades += z.shade!.length;
      for (const s of z.shade!) { expect(z.map.solidAt(s.x, s.y)).toBe(false); expect(z.obstacles.every((o) => Math.hypot(o.x - s.x, o.y - s.y) > 75)).toBe(true); }
    }
    expect(shades / rooms).toBeGreaterThan(0.75);
    expect(generateZone(DATA, 'neiges', 1, 10).shade).toBeUndefined();
  });

  it('chauffe au soleil, refroidit à l’ombre et récompense le passage au frais', () => {
    const w = beach(), h = w.hero, s = w.zone!.shade![0]!;
    run(w, SUN.fill * 0.6);
    expect(h.heat).toBeCloseTo(0.6, 1);
    expect(h.life).toBe(w.stats.life);
    Object.assign(h, { x: s.x, y: s.y });
    run(w, SUN.cool + 0.2);
    expect(h.heat).toBe(0);
    expect(h.buff!.more).toBe(HEAT.fresh.more);
    expect(w.events.filter((e) => e.type === 'fresh')).toHaveLength(1);
    h.buff = null;
    run(w, 1);
    expect(h.buff).toBeNull();
  });

  it('le coup de chaud ronge la vie, jamais sous sa limite, même longtemps', () => {
    const w = beach(), h = w.hero;
    run(w, SUN.fill + 5);
    expect(h.life).toBeLessThan(w.stats.life);
    run(w, 60);
    expect(h.dead).toBe(false);
    expect(h.life / w.stats.life).toBeGreaterThanOrEqual(SUN.floor - 0.01);
    h.life = 5; run(w, 1);
    expect(h.life).toBeGreaterThanOrEqual(5);
  });

  it('un cornet vaincu laisse une flaque fraîche, une bouée éclate après une annonce', () => {
    const w = beach(), h = w.hero;
    const c = w.spawn('cornet', h.x, h.y);
    w.harm(c, 9999, 'poison');
    expect(shaded(w, h)).toBe(true);
    run(w, DATA.monsters.cornet!.melts!.seconds + 0.1);
    expect(w.slush).toHaveLength(0);
    const b = w.spawn('bouee', h.x + 40, h.y);
    w.harm(b, 9999, 'poison');
    expect(w.hazards).toHaveLength(1);
    expect(w.hazards[0]!.t).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
    const before = h.life; run(w, 1.2);
    expect(h.life).toBeLessThan(before);
  });

  it('un château fait naître des crabes sans butin, en nombre limité', () => {
    const w = beach(), h = w.hero, atk = DATA.monsters.chateau!.attack;
    if (atk.kind !== 'summon') throw new Error('invocateur attendu');
    w.invincible = true;
    const c = w.spawn('chateau', h.x + 150, h.y); c.pack = 7;
    let most = 0;
    for (let i = 0; i < 60 / STEP; i++) {
      w.step(IDLE);
      const kids = w.enemies.filter((e) => e.mother === c.id);
      most = Math.max(most, kids.length);
      for (const k of kids) { expect(k.def.xp + k.def.loot).toBe(0); expect(k.pack).toBe(7); }
      if (i % 300 === 0) for (const k of kids) w.harm(k, 9999, 'poison');
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(atk.limit);
    expect(c.brood).toBe(atk.total);
    expect(w.items).toHaveLength(0);
  });
});

describe('Bernard', () => {
  it('annonce chaque danger au moins 0,6 s', () => {
    for (const name of Object.keys(DEF.attacks)) {
      const { w, b } = casting(name);
      expect(b.boss!.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
      for (let i = 0; i < 7 / STEP; i++) { for (const z of w.hazards) expect(z.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph); w.step(IDLE); }
    }
  });

  it('sa coquille protège son dos, pas son visage, ni quand il est sonné', () => {
    const { b } = casting('pince', 0);
    const face = b.boss!.face, c = Math.cos(face), s = Math.sin(face);
    expect(shielded(b, c, s)).toBe(DEF.phases[0]!.shell);
    expect(shielded(b, -c, -s)).toBe(0);
    expect(shielded({ ...b, state: 'stagger' } as Enemy, c, s)).toBe(0);
    expect(shielded({ ...b, boss: { ...b.boss!, phase: 2 } } as Enemy, c, s)).toBe(0);
    expect(shielded({ ...b, boss: null } as Enemy, c, s)).toBe(0);
  });

  it('roule sur le trajet tracé, rebondit sans entrer dans un mur, et se renverse sur un rocher', () => {
    let tripped = 0, bounced = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = new Rng(seed), z = generateLair(DATA, 'plage', seed, 15), at = { x: 0, y: 0 };
      do { at.x = rng.range(150, 900); at.y = rng.range(150, 900); } while (z.map.collide({ ...at }, 30) || Math.hypot(at.x - 527, at.y - 527) < 90);
      const { w, b } = casting(seed % 2 ? 'roulade' : 'billard', undefined, at, seed);
      const last = { ...b.boss!.path[b.boss!.path.length - 1]! }, trip = b.boss!.trip;
      if (b.boss!.path.length > 1) bounced++;
      let fell = false;
      for (let i = 0; i < 9 / STEP && ['windup', 'active'].includes(b.state); i++) {
        w.step(IDLE);
        expect(w.zone!.map.solidAt(b.x, b.y)).toBe(false);
        fell ||= w.events.splice(0).some((e) => e.type === 'crash');
      }
      expect(Math.hypot(b.x - last.x, b.y - last.y)).toBeLessThan(40);
      expect(fell).toBe(trip);
      if (trip) tripped++;
    }
    expect(tripped).toBeGreaterThan(5);
    expect(bounced).toBeGreaterThan(20);
  });

  it('la canicule épargne l’ombre, emporte le parasol et l’éblouit', () => {
    for (const inside of [true, false]) {
      const { w, b } = casting('canicule', 0);
      w.invincible = false;
      w.stats.life = w.hero.life = 5000;
      const s = w.zone!.shade![0]!, from = { ...s };
      Object.assign(w.hero, inside ? { x: s.x, y: s.y } : { x: b.x, y: b.y + 90 });
      for (let i = 0; i < 4 / STEP && w.hazards.length; i++) w.step(IDLE);
      if (inside) expect(w.hero.life).toBe(5000); else expect(w.hero.life).toBeLessThan(4960);
      expect(Math.hypot(s.x - from.x, s.y - from.y) > 100).toBe(inside);
      expect(w.zone!.map.solidAt(s.x, s.y)).toBe(false);
      run(w, 0.1);
      expect(b.state).toBe('stagger');
    }
  });

  it('laisse toujours un parasol à portée de course', () => {
    const w = casting('canicule', 0).w, reach = DATA.hero.speed * (DEF.attacks.canicule!.telegraph - 0.3);
    for (let x = 0; x < w.zone!.roomSize; x += 40) for (let y = 0; y < w.zone!.roomSize; y += 40) {
      if (!w.isFree(x, y, 16)) continue;
      expect(Math.min(...w.zone!.shade!.map((s) => Math.hypot(s.x - x, s.y - y) - s.r)), `${x}, ${y}`).toBeLessThan(reach);
    }
  });

  it('laisse le Cœur de l’Été à la première victoire', () => {
    expect(new Character(DATA).createItem(new Rng(2), 15, 'unique', 'plage', 'bernard').unique).toBe('coeur_ete');
  });
});

describe('butin de la Plage', () => {
  const draw = (n: number, rarity: 'unique' | 'set', from?: string) => { const rng = new Rng(9), c = new Character(DATA); return Array.from({ length: n }, () => c.createItem(rng, 9, rarity, from)); };
  const local = (i: ReturnType<typeof draw>[number]) => originOf(DATA, i) !== null && (DATA.uniques[i.unique ?? '']?.from === 'plage' || i.piece?.endsWith('_vacances') === true);
  it('ne tombe que là-bas, pour environ la moitié des trouvailles', () => {
    for (const r of ['unique', 'set'] as const) {
      for (const from of [undefined, 'potager', 'neiges']) expect(draw(120, r, from).some(local)).toBe(false);
      const share = draw(300, r, 'plage').filter(local).length / 300;
      expect(share).toBeGreaterThan(0.35); expect(share).toBeLessThan(0.65);
    }
  });

  it('Le Bob Parasol protège du soleil, blesse plus et encaisse mieux', () => {
    const w = beach(), h = w.hero;
    w.character.equipment.casque = generateUnique(DATA, new Rng(1), 1, 'bob_parasol'); w.character.refresh();
    w.stats.dodge = w.stats.armour = 0; w.stats.barrier = h.barrier = 0;
    const loss = () => { h.invulnerable = 0; h.life = w.stats.life; w.hurt(40, 'physical'); return w.stats.life - h.life; };
    const before = loss();
    w.step({ ...IDLE, roll: true, moveX: 1 }); run(w, 0.5);
    expect(covered(w, h)).toBe(true); expect(shaded(w, h)).toBe(true);
    expect(loss() / before).toBeCloseTo(1 - TRIP.brolly.guard, 1);
    run(w, TRIP.brolly.seconds);
    expect(w.trip.brolly).toBeNull();
  });

  /** Lance n compétences avec `pieces` pièces des Grandes Vacances. */
  const holiday = (pieces: number, casts: number, skill = 'fendoir') => {
    const c = new Character(DATA);
    for (const p of Object.keys(DATA.sets.vacances!.pieces).slice(0, pieces)) { const i = generatePiece(DATA, new Rng(3), 1, p); c.equipment[i.type as 'casque'] = i; }
    c.refresh(); c.assign(0, skill);
    const w = new World(DATA, 1, { character: c });
    w.autoWaves = false; w.obstacles.length = 0;
    const far = w.spawn('epouvantail', 330, 0), side = w.spawn('epouvantail', 330, 260), xs: number[] = [];
    for (const o of [far, side]) { o.def = { ...o.def, life: 90000 }; Object.assign(o, { life: 90000, state: 'stagger', t: 999 }); }
    for (let i = 0; i < casts; i++) { w.hero.cooldowns = {}; w.hero.mana = 99; w.hero.fury = 100; w.step({ ...IDLE, attack: true, aimX: 500 }); for (let k = 0; k < 50; k++) { w.step({ ...IDLE, aimX: 500 }); xs.push(far.x); } }
    for (let k = 0; k < 90; k++) { w.step({ ...IDLE, aimX: 500 }); xs.push(far.x); }
    return { hits: w.events.filter((e) => e.type === 'hit' && e.skill === 'maree').length, side: side.life < 90000, push: Math.max(...xs), end: far.x };
  };
  it('Les Grandes Vacances : la troisième compétence lève une marée, qui repousse puis ramène', () => {
    expect(holiday(3, 3).hits).toBe(0);
    expect(holiday(4, 2).hits).toBe(0);
    expect(holiday(4, 4, 'taillade').hits).toBe(0);
    const w = holiday(4, 3);
    expect(w.hits).toBe(2); expect(w.side).toBe(false);
    expect(w.push).toBeGreaterThan(345); expect(w.end).toBeLessThan(w.push - 10);
  });
});
