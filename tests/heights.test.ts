import { describe, expect, it } from 'vitest';
import { quote } from '../src/core/crafting';
import { INK } from '../src/core/ink';
import { affixOptions, Character, generateItem, generateUnique, grown } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateLair, generateZone, scaling } from '../src/core/zone';
import { DATA } from '../src/data';
import { playZone } from './bot';

const zone = DATA.zones.potager!;
const at = (level: number, seed = 4) => new World(DATA, seed, { zone: generateZone(DATA, 'potager', seed, level), level, character: new Character(DATA) });

describe('hauts niveaux', () => {
  it('laisse les cinq premiers niveaux tels quels, puis monte sans jamais redescendre', () => {
    for (let level = 1; level <= 5; level++) {
      const s = scaling(zone, level);
      expect(s.life).toBeCloseTo(1 + zone.levelLife * (level - 1));
      expect(s.damage).toBeCloseTo(1 + zone.levelDamage * (level - 1));
      expect([s.luck, s.speed, s.rest]).toEqual([1, 1, 1]);
    }
    for (let level = 6; level < 60; level++) {
      const a = scaling(zone, level - 1), b = scaling(zone, level);
      expect(b.life).toBeGreaterThan(a.life);
      expect(b.damage).toBeGreaterThan(a.damage);
      expect(b.rest).toBeGreaterThanOrEqual(1 - zone.heights.hasteMax);
      expect(b.speed).toBeLessThanOrEqual(1 + zone.heights.speedMax);
    }
  });

  it('passé le niveau 24, monstres et butin montent du même pas', () => {
    const far = zone.heights.far, a = scaling(zone, far.from), b = scaling(zone, far.from + 10);
    expect(b.life / a.life).toBeCloseTo(1 + 10 * far.life);
    expect(b.damage / a.damage).toBeCloseTo(1 + 10 * far.damage);
    // Un objet du niveau 40 dépasse nettement celui du niveau 24.
    const rng = new Rng(8), best = (level: number, stat: string) => Math.max(...Array.from({ length: 600 }, () => generateItem(DATA, rng, level, 'rare').affixes.filter((x) => x.stat === stat).map((x) => x.value)).flat());
    for (const stat of ['life', 'addedDamage', 'increasedDamage']) expect(best(40, stat)).toBeGreaterThan(best(24, stat) * 1.35);
  });

  it('au niveau 40, l’expérience donne de la renommée, gardée par la sauvegarde', () => {
    const c = new Character(DATA);
    while (!c.maxed) c.gainXp(c.xpNext - c.xp);
    expect([c.level, c.renown, c.points]).toEqual([40, 0, 39]);
    const before = { ...c.stats }, cost = c.xpNext;
    expect(c.gainXp(cost)).toBe(1);
    expect([c.level, c.renown, c.points]).toEqual([40, 1, 39]);
    expect(c.xpNext).toBeGreaterThan(cost);
    expect(c.stats.life).toBeGreaterThan(before.life);
    expect(c.stats.increasedDamage).toBeGreaterThan(before.increasedDamage);
    c.gainXp(500);
    const d = new Character(DATA), text = JSON.stringify(toSave(c, { stage: 1, filter: 'normal' }));
    applySave(parseSave(text)!, d, DATA);
    expect([d.level, d.renown, d.xp, d.stats.life]).toEqual([40, 1, 500, c.stats.life]);
    // Une sauvegarde d'avant n'en a pas.
    const old = JSON.parse(text); delete old.character.renown;
    applySave(parseSave(JSON.stringify(old))!, d, DATA);
    expect(d.renown).toBe(0);
  });

  it('presse les monstres sans jamais raccourcir une annonce', () => {
    const w = at(40);
    for (const kind of Object.keys(DATA.monsters)) {
      const e = w.spawn(kind, w.hero.x, w.hero.y), base = DATA.monsters[kind]!;
      expect(e.def.attack.telegraph).toBe(base.attack.telegraph);
      expect(e.def.attack.cooldown).toBeLessThan(base.attack.cooldown);
      expect(e.def.speed).toBeGreaterThan(base.speed);
    }
  });

  it('grossit les meutes et double les pouvoirs des élites', () => {
    const count = (level: number) => {
      const spawns = Array.from({ length: 12 }, (_, i) => generateZone(DATA, 'potager', i, level).spawns).flat();
      const elites = spawns.filter((s) => s.elite);
      for (const e of elites) expect(new Set(e.elite).size).toBe(e.elite!.length);
      return { all: spawns.length, elites: elites.length, pairs: elites.filter((s) => s.elite!.length > 1).length };
    };
    const low = count(5), high = count(24);
    expect(low.pairs).toBe(0);
    expect(high.pairs).toBeGreaterThan(high.elites * 0.35);
    expect(high.elites).toBeGreaterThan(low.elites);
    expect(high.all).toBeGreaterThan(low.all * 1.25);
  });

  it('fait progresser les objets bien après le niveau 7', () => {
    const c = new Character(DATA), rng = new Rng(3);
    const mean = (level: number) => {
      let sum = 0;
      for (let i = 0; i < 400; i++) for (const a of generateItem(DATA, rng, level, 'rare').affixes) sum += a.value / DATA.affixes[a.id]!.tiers.at(-1)!.max;
      return sum;
    };
    const steps = [6, 11, 16, 22].map(mean);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeGreaterThan(steps[i - 1]! * 1.08);
    const item = generateItem(DATA, rng, 24, 'normal', c.hero.id);
    for (const [, , tiers] of affixOptions(DATA, item, 'rare')) expect(tiers.length).toBeLessThanOrEqual(3);
  });

  it('fait grandir les uniques, et un ancien peut rattraper son retard à l’établi', () => {
    expect(grown('life', 20, 6)).toBe(20);
    expect(grown('life', 20, 16)).toBe(32);
    expect(grown('moveSpeed', 0.1, 30)).toBe(0.1);
    expect(grown('life', 20, 99)).toBe(grown('life', 20, 40));
    const id = 'marmite_chantante', def = DATA.uniques[id]!;
    const old = { ...generateUnique(DATA, new Rng(1), 6, id), level: 20 };
    const q = quote(DATA, old, { kind: 'hone', index: def.mods.findIndex((m) => m.stat === 'life') });
    expect(q.blocked).toBeUndefined();
    expect(q.outcomes[0]!.max).toBe(grown('life', 22, 20));
  });

  it('rend l’affûtage des hauts paliers plus cher', () => {
    const tiers = DATA.affixes.vigueur!.tiers;
    const price = (i: number) => quote(DATA, { ...generateItem(DATA, new Rng(2), 24, 'normal'), rarity: 'magic', affixes: [{ id: 'vigueur', stat: 'life', value: tiers[i]!.min }] }, { kind: 'hone', index: 0 }).cost.epluchure!;
    expect([0, 1, 2, 3, 4].map(price)).toEqual([4, 4, 8, 12, 16]);
  });

  it('laisse un boss résister à l’encre, pas les autres', () => {
    const test = (source: string) => {
      const w = new World(DATA, 5, { zone: generateLair(DATA, 'potager', 5), level: 3, character: new Character(DATA, 'encriere') });
      w.stats.critChance = 0;
      w.invincible = true;
      const b = w.boss!, life = b.life;
      b.state = 'approach';
      w.step({ ...IDLE });
      w.burst(b.x, b.y, 60, 100, 0, source);
      return life - b.life;
    };
    expect(test('encre') / test('autre')).toBeCloseTo(1 + INK.boss.more, 1);
  });

  it('reste jouable au niveau 24 pour un personnage équipé', () => {
    const c = new Character(DATA);
    const rng = new Rng(8);
    c.gainXp(60000);
    for (let i = 0; i < 40; i++) { c.add(generateItem(DATA, rng, 23, 'rare', c.hero.id)); c.bag.forEach((it, k) => { if (it && !c.equipment[c.slotFor(it, false)]) c.equip(k); }); c.bag.fill(null); }
    // Une mort renvoie à l'entrée : ce tirage demande un peu plus de six minutes au joueur automatique.
    const r = playZone(77, 24, c, 500);
    expect(r.finished).toBe(true);
    expect(r.deaths).toBeLessThanOrEqual(2);
  }, 30000);
});
