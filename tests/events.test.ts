import { describe, expect, it } from 'vitest';
import { altarMood, TREASURE, type Wager, WAGERED } from '../src/core/events';
import { Character } from '../src/core/items';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateLair, generateZone, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';
import { playZone } from './bot';

const EV = DATA.events;
const zones = (level: number, n = 60) => Array.from({ length: n }, (_, seed) => generateZone(DATA, 'potager', seed, level));
/** Monde où le héros se tient devant l'autel, sans personne autour. */
function atAltar(wager: Wager, level = 6): World {
  const zone = zones(level).find((z) => z.altar)!;
  zone.altar!.wager = wager;
  const w = new World(DATA, 3, { zone, level });
  w.clearEnemies();
  w.hero.x = w.altar!.x + 30; w.hero.y = w.altar!.y;
  return w;
}
const run = (w: World, seconds: number, attack = false) => { for (let i = 0; i < seconds * 60; i++) w.step({ ...IDLE, attack }); };
const take = (w: World) => { run(w, 0.1); run(w, EV.altar.hold + 0.05, true); };
const slay = (w: World) => { for (const e of w.enemies) w.harm(e, 1e9, 'cold'); };

describe('placement', () => {
  it('rien au premier niveau ni chez un boss, un ou deux événements ensuite', () => {
    const n = (z: Zone) => Number(!!z.altar) + Number(z.golden !== undefined) + Number(!!z.treasure);
    for (const z of zones(1)) expect(n(z)).toBe(0);
    expect(n(generateLair(DATA, 'potager', 1, 3))).toBe(0);
    for (const z of zones(3)) expect(n(z)).toBe(1);
    const high = zones(8).map(n);
    expect(Math.min(...high)).toBe(1);
    expect(Math.max(...high)).toBe(2);
  });
  it('chacun apparaît, dans une salle ordinaire et accessible', () => {
    const list = zones(4);
    for (const k of ['altar', 'golden', 'treasure'] as const) expect(list.filter((z) => z[k] !== undefined).length).toBeGreaterThan(8);
    expect(new Set(list.flatMap((z) => z.altar?.wager ?? [])).size).toBe(4);
    for (const z of list) {
      const at = z.altar ?? z.treasure ?? z.spawns.find((s) => s.pack === z.golden)!;
      z.map.flowTo(z.start.x, z.start.y);
      expect(z.map.reachable(at.x, at.y)).toBe(true);
      expect(z.rooms.find((r) => r.gx === Math.floor(at.x / z.roomSize) && r.gy === Math.floor(at.y / z.roomSize))!.kind).toBe('normal');
      if (z.golden !== undefined) expect(z.golden).not.toBe(z.exitPack);
    }
  });
});

describe('autel à pari', () => {
  it('demande un appui maintenu, et détourne l\'attaque', () => {
    const w = atAltar('verre');
    run(w, 0.3, true);
    // Appui commencé avant d'être prêt : il ne compte pas.
    run(w, 2, true);
    expect(w.altar!.state).toBe('open');
    w.hero.x = w.altar!.x + 30; w.hero.y = w.altar!.y;
    run(w, 0.1); run(w, 0.4, true); run(w, 0.1); run(w, 0.4, true);
    expect(w.altar!.state).toBe('open');
    run(w, 0.5); expect(w.hero.attack).toBeNull();
    w.hero.x = w.altar!.x + 30; w.hero.y = w.altar!.y;
    take(w);
    expect(w.pact).toBe(true);
    // Le même appui ne donne pas en plus un coup d'épée.
    run(w, 0.5, true); expect(w.hero.attack).toBeNull();
    run(w, 0.05); run(w, 0.05, true); expect(w.hero.attack).not.toBeNull();
  });
  it('se tait tant qu\'un monstre est près de lui', () => {
    const w = atAltar('verre');
    const e = w.spawn('navet', w.altar!.x + 200, w.altar!.y);
    expect(altarMood(w)).toBe('busy');
    e.alive = false;
    expect(altarMood(w)).toBe('ready');
  });
  it('horde : trois vagues, une élite à la fin, puis la récompense', () => {
    const w = atAltar('horde');
    take(w);
    for (let wave = 1; wave <= EV.altar.wagers.horde.waves; wave++) {
      run(w, 1.7);
      expect(w.altar!.wave).toBe(wave);
      expect(w.enemies.length).toBeGreaterThan(1);
      expect(w.enemies.some((e) => e.elite)).toBe(wave === 3);
      expect(w.items.length + w.character.bag.filter(Boolean).length).toBe(0);
      w.invincible = true;
      slay(w);
    }
    run(w, 0.1);
    expect(w.altar!.state).toBe('won');
    expect(w.items.length + w.character.bag.filter(Boolean).length).toBe(4);
  });
  it('duel : fioles vides et un champion seul', () => {
    const w = atAltar('duel');
    take(w);
    expect(w.hero.lifeCharges).toBe(0);
    run(w, 1);
    expect(w.enemies).toHaveLength(1);
    expect(w.enemies[0]!.elite!.mods).toHaveLength(2);
    slay(w); run(w, 0.1);
    expect(w.items.length + w.character.bag.filter(Boolean).length).toBe(2);
  });
  it('verre : coups plus forts des deux côtés, jusqu\'à la mort', () => {
    const w = atAltar('verre'), life = () => w.hero.life;
    const lost = () => { w.hero.life = w.stats.life; w.hurt(20, 'fire'); return w.stats.life - life(); };
    const before = lost();
    take(w);
    expect(lost() / before).toBeCloseTo(1.35, 1);
    w.hurt(9999, 'fire');
    expect(w.pact).toBe(false);
  });
  it('épluchures : le prix, trois essais au plus, rien sans le sou', () => {
    const w = atAltar('epluchures'), g = EV.altar.wagers.epluchures;
    expect(altarMood(w)).toBe('poor');
    take(w); expect(w.altar!.tries).toBe(0);
    w.character.gain({ epluchure: 100 });
    for (let i = 0; i < 5; i++) take(w);
    expect(w.character.materials.epluchure).toBe(100 - g.tries * g.price.epluchure!);
    expect(w.altar!.state).toBe('won');
  });
  it('mourir perd le pari et renvoie ses monstres', () => {
    const w = atAltar('horde');
    take(w); run(w, 1);
    w.hurt(9999, 'fire');
    expect(w.altar!.state).toBe('lost');
    w.respawn();
    expect(w.enemies.some((e) => e.pack === WAGERED)).toBe(false);
  });
});

describe('meute dorée et navet cousu d\'or', () => {
  it('chaque monstre doré lâche un objet, le meneur bien plus', () => {
    const zone = zones(4).find((z) => z.golden !== undefined)!;
    const w = new World(DATA, 1, { zone, level: 4 });
    const pack = w.enemies.filter((e) => e.golden);
    expect(pack.length).toBeGreaterThan(1);
    expect(pack[0]!.elite).not.toBeNull();
    for (const e of pack.slice(1)) { const n = w.items.length; w.harm(e, 1e9, 'cold'); expect(w.items.length).toBe(n + 1); }
    const n = w.items.length;
    w.harm(pack[0]!, 1e9, 'cold');
    expect(w.items.length).toBeGreaterThanOrEqual(n + 4);
  });
  const chase = () => {
    const zone = zones(4).find((z) => z.treasure)!;
    const w = new World(DATA, 1, { zone, level: 4 });
    w.enemies = w.enemies.filter((e) => e.kind === TREASURE);
    const e = w.enemies[0]!;
    w.hero.x = e.x + 90; w.hero.y = e.y;
    return { w, e };
  };
  it('s\'enfuit dès qu\'il voit le héros, puis disparaît', () => {
    const { w, e } = chase();
    run(w, 3);
    expect(Math.hypot(e.x - w.hero.x, e.y - w.hero.y)).toBeGreaterThan(300);
    expect(w.zone!.map.solidAt(e.x, e.y)).toBe(false);
    run(w, EV.treasure.seconds);
    expect(w.enemies).toHaveLength(0);
    expect(w.items).toHaveLength(0);
  });
  it('sème son or sous les coups, et tout le reste en tombant', () => {
    const { w, e } = chase();
    run(w, 0.5);
    w.harm(e, e.def.life / 2, 'cold'); run(w, 0.05);
    expect(w.character.materials.epluchure).toBe(4);
    w.harm(e, 1e9, 'cold');
    expect(w.character.materials.epluchure).toBe(10);
    expect(w.items.length).toBeGreaterThanOrEqual(3);
    expect(w.character.seeds).toBeGreaterThanOrEqual(EV.treasure.seeds);
  });
});

it.each([0, 1, 2, 3, 4, 5])('un joueur automatique qui tente tout finit sa zone (graine %i)', (seed) => {
  expect(playZone(seed, 2, new Character(DATA), 900, false, false, 0, true).finished).toBe(true);
});
