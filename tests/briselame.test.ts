import { describe, expect, it } from 'vitest';
import { Character, generatePiece, setCounts } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE, type Commands } from '../src/core/types';
import { FISSURE, STEP, UNLEASH, World } from '../src/core/world';
import { DATA } from '../src/data';
import { T } from '../src/i18n';

function hero(level = 15, voie: string | null = null): Character {
  const c = new Character(DATA);
  c.level = level;
  if (voie) expect(c.specialize(voie)).toBe(true);
  c.refresh();
  return c;
}
function arena(c: Character, ...skills: string[]): World {
  skills.forEach((s, i) => c.assign(i, s));
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
const press = (w: World, slot = 0) => { w.step({ ...IDLE, attack: slot === 0, slots: [slot === 1], aimX: 500 }); w.step({ ...IDLE, aimX: 500 }); };
function dummy(w: World, x: number, y = 0) {
  const e = w.spawn('epouvantail', x, y);
  e.def = { ...e.def, life: 1e6 }; e.life = 1e6; e.state = 'stagger'; e.t = 99;
  return e;
}
const count = (w: World, type: string) => w.events.filter((e) => e.type === type).length;
const blasts = (w: World) => w.events.filter((e) => e.type === 'blast' && e.skill === 'fissure').length;

describe('spécialisations', () => {
  it('sont deux, avec un texte par trait', () => {
    const texts = T.passives.specialization.list;
    expect(Object.keys(texts).sort()).toEqual(Object.keys(DATA.specializations).sort());
    expect(new Character(DATA).paths).toEqual(['ouragan', 'sismique']);
    for (const [id, s] of Object.entries(DATA.specializations)) expect(texts[id as keyof typeof texts].traits).toHaveLength(s.traits.length);
  });
  it('se choisit au niveau 15, gratuitement, puis se change contre des graines', () => {
    const c = hero(14);
    expect(c.specialize('ouragan')).toBe(false);
    c.gainXp(c.xpNext);
    expect(c.specialize('inconnue')).toBe(false);
    expect(c.specialize('ouragan')).toBe(true);
    expect([c.has('unleash'), c.has('unleashKills')]).toEqual([true, false]);
    expect(c.specialize('sismique')).toBe(false);
    c.seeds = 12;
    expect(c.specialize('sismique')).toBe(true);
    expect(c.seeds).toBe(2);
    expect([c.has('unleash'), c.has('fissures')]).toEqual([false, true]);
    while (c.level < 20) c.gainXp(c.xpNext);
    expect(c.has('fissureGrip')).toBe(true);
  });

  it('Ouragan : la Fureur pleine rend tout gratuit et plus rapide, puis retombe', () => {
    const w = arena(hero(15, 'ouragan'), 'sillon', 'taillade');
    w.hero.fury = 99.9;
    run(w, 0.1);
    expect(w.hero.unleashed).toBe(0);
    w.hero.fury = 100;
    let waves = 0;
    for (let t = 0; t < 5.5; t += 0.5) { run(w, 0.5, { attack: true }); waves = w.events.filter((e) => e.type === 'cast').length; }
    expect(count(w, 'unleash')).toBe(1);
    // Sans la voie, 100 de Fureur paient 4 Sillons.
    expect(waves).toBeGreaterThan(12);
    run(w, UNLEASH.seconds - 5);
    expect(w.hero.unleashed).toBe(0);
    expect(w.hero.fury).toBe(0);
    const plain = arena(hero(15), 'sillon');
    plain.hero.fury = 100;
    run(plain, 5.5, { attack: true });
    expect(count(plain, 'cast')).toBeLessThanOrEqual(4);
    expect(count(plain, 'unleash')).toBe(0);
  });
  it('Ouragan : la Fureur tient mieux, et les recharges vont deux fois plus vite pendant le Déchaînement', () => {
    const test = (voie: string | null, fury: number) => { const w = arena(hero(15, voie), 'taillade'); w.hero.fury = fury; w.hero.cooldowns.enclume = 6; run(w, 2); return [Math.round(w.hero.fury), Math.round(w.hero.cooldowns.enclume!)]; };
    expect(test(null, 90)).toEqual([78, 4]);
    expect(test('ouragan', 90)).toEqual([85, 4]);
    expect(test('ouragan', 100)).toEqual([100, 2]);
  });
  it('Ouragan, niveau 20 : un vaincu prolonge le Déchaînement, sans dépasser 6 s', () => {
    const left = (level: number) => {
      const w = arena(hero(level, 'ouragan'), 'dernier_mot');
      w.hero.fury = 100;
      run(w, 3);
      for (const y of [-15, 0, 15]) w.spawn('navet', 60, y).life = 1;
      press(w);
      run(w, 0.5);
      expect(w.kills).toBe(3);
      return w.hero.unleashed;
    };
    expect(left(20) - left(15)).toBeCloseTo(3 * UNLEASH.perKill, 5);
    expect(left(20)).toBeLessThanOrEqual(UNLEASH.seconds);
  });

  it('Casse-Montagne : Fend-la-Bûche et le troisième coup ouvrent, un gros coup fait éclater', () => {
    const w = arena(hero(15, 'sismique'), 'taillade', 'gueulante');
    run(w, 0.95, { attack: true });
    expect(w.fissures).toHaveLength(1);
    run(w, 8, { attack: true });
    expect(w.fissures).toHaveLength(FISSURE.max);
    press(w, 1);
    run(w, 1);
    expect(blasts(w)).toBe(FISSURE.max);
    run(w, 0.5);
    for (const trigger of ['enclume', 'dernier_mot']) {
      const v = arena(hero(15, 'sismique'), 'fendoir', trigger);
      v.hero.fury = 90;
      press(v); run(v, 0.7);
      expect(v.fissures).toHaveLength(1);
      press(v, 1); run(v, 1);
      expect([v.fissures.length, blasts(v)], trigger).toEqual([0, 1]);
    }
    const plain = arena(hero(15), 'fendoir');
    press(plain); run(plain, 0.7);
    expect(plain.fissures).toHaveLength(0);
  });
  it('une fissure oubliée se referme', () => {
    const w = arena(hero(15, 'sismique'), 'fendoir');
    press(w); run(w, 0.5);
    expect(w.fissures).toHaveLength(1);
    run(w, FISSURE.seconds);
    expect(w.fissures).toHaveLength(0);
  });
  it('Casse-Montagne, niveau 20 : ralentit, et remplit mieux la rupture', () => {
    const test = (level: number) => {
      const w = arena(hero(level, 'sismique'), 'fendoir', 'gueulante');
      const e = dummy(w, 80);
      const slow = () => w.grip(e);
      expect(slow()).toBe(1);
      press(w); run(w, 0.7);
      const grip = slow();
      e.elite = { mods: [], rupture: 0, ruptureMax: 1e9 };
      w.events.length = 0;
      press(w, 1); run(w, 0.6);
      const hits = w.events.flatMap((x) => (x.type === 'hit' ? [x] : []));
      const shout = hits.filter((x) => x.skill !== 'fissure').reduce((a, x) => a + x.amount, 0), crack = hits.filter((x) => x.skill === 'fissure').reduce((a, x) => a + x.amount, 0);
      return [grip, (e.elite.rupture - shout) / crack] as const;
    };
    expect(test(15)).toEqual([1, 1]);
    expect(test(20)).toEqual([FISSURE.slow, 2]);
  });
  it('se sauvegarde, et une sauvegarde plus ancienne reste lisible', () => {
    const a = hero(16, 'sismique');
    const save = toSave(a, { stage: 2, filter: 'normal' });
    const b = new Character(DATA);
    applySave(parseSave(JSON.stringify(save))!, b, DATA);
    expect(b.specialization).toBe('sismique');
    expect(b.has('fissures')).toBe(true);
    const old = JSON.parse(JSON.stringify(save));
    delete old.character.specialization;
    applySave(parseSave(JSON.stringify(old))!, b, DATA);
    expect(b.specialization).toBeNull();
    expect(b.has('fissures')).toBe(false);
  });
});

describe('panoplie du printemps', () => {
  const pieces = Object.keys(DATA.sets.eclosion!.pieces);
  const wear = (n: number) => {
    const c = new Character(DATA);
    for (const p of pieces.slice(0, n)) { c.add(generatePiece(DATA, new Rng(3), 1, p)); c.equip(0); }
    return c;
  };
  it('a quatre pièces nommées, d’emplacements différents', () => {
    expect(pieces).toHaveLength(4);
    expect(Object.keys(T.items.sets.eclosion.pieces).sort()).toEqual([...pieces].sort());
    expect(setCounts(DATA, wear(4).equipment).get('eclosion')).toBe(4);
  });
  it('donne son premier bonus à deux pièces', () => {
    const plain = (n: number) => Object.values(wear(n).equipment).flatMap((i) => i.affixes).reduce((a, m) => a + (m.stat === 'increasedDamage' ? m.value : 0), 0);
    expect(wear(1).stats.increasedDamage - plain(1)).toBeCloseTo(0);
    expect(wear(2).stats.increasedDamage - plain(2)).toBeCloseTo(0.15);
  });
  it('à quatre pièces, les vaincus laissent une fleur qui soigne et recharge', () => {
    const test = (n: number) => {
      const w = arena(wear(n), 'fendoir');
      w.hero.cooldowns.enclume = 5;
      w.spawn('navet', 115, 0).life = 1;
      press(w); run(w, 0.5);
      expect(w.kills).toBe(1);
      const flowers = w.flowers.length;
      for (const f of w.flowers) Object.assign(f, { x: 100, y: 0 });
      w.hero.life = 10;
      run(w, 0.6, { moveX: 1 });
      return [flowers, w.flowers.length, count(w, 'flower'), w.hero.life > 12, w.hero.cooldowns.enclume! < 3] as const;
    };
    expect(test(3)).toEqual([0, 0, 0, false, false]);
    expect(test(4)).toEqual([1, 0, 1, true, true]);
  });
  it('fait fleurir les élites pendant le combat', () => {
    const w = arena(wear(4), 'taillade');
    const e = w.spawn('epouvantail', 60, 0, ['vif']);
    e.def = { ...e.def, life: 1000 }; e.life = 1000; e.elite!.ruptureMax = 1e9; e.state = 'broken'; e.t = 99;
    run(w, 6, { attack: true, aimX: 60 });
    expect(e.alive).toBe(true);
    expect(w.flowers.length + count(w, 'flower')).toBeGreaterThan(0);
  });
  it('tombe pièce par pièce, sans doublon, et se sauvegarde', () => {
    const c = new Character(DATA);
    const rng = new Rng(8);
    const all = Object.values(DATA.sets).filter((s) => !s.from).flatMap((s) => Object.keys(s.pieces));
    const got = all.map(() => { const i = c.createItem(rng, 2, 'set'); if (pieces.includes(i.piece!)) c.add(i); return i.piece; });
    expect(new Set(got).size).toBe(all.length);
    for (let i = 0; i < 4; i++) c.equip(i);
    const b = new Character(DATA);
    applySave(parseSave(JSON.stringify(toSave(c, { stage: 0, filter: 'set' })))!, b, DATA);
    expect(b.has('bloom')).toBe(true);
    expect(b.found.size).toBe(all.length);
  });
});
