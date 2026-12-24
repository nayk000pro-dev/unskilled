import { describe, expect, it } from 'vitest';
import { WAGERED } from '../src/core/events';
import { Character } from '../src/core/items';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateZone, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';

const EV = DATA.events, WINTER = EV.winter;
const zones = (level: number, n = 90) => Array.from({ length: n }, (_, seed) => generateZone(DATA, 'neiges', seed, level));
const run = (w: World, seconds: number, attack = false, move = {}) => { for (let i = 0; i < seconds * 60; i++) w.step({ ...IDLE, attack, ...move }); };
const take = (w: World) => { run(w, 0.1); run(w, EV.altar.hold + 0.05, true); run(w, 0.05); };
const found = (w: World) => w.items.length + w.character.bag.filter(Boolean).length;
function make(kind: 'ball' | 'camp' | 'race', hero = 'briselame'): World {
  const w = new World(DATA, 3, { zone: zones(8).find((z) => z[kind])!, level: 8, character: new Character(DATA, hero) });
  w.clearEnemies();
  const at = w[kind]!;
  Object.assign(w.hero, { x: at.x + 40, y: at.y });
  return w;
}

describe('placement', () => {
  it('les événements d\'hiver restent dans les Neiges, dans une salle ordinaire et accessible', () => {
    const list = zones(8);
    for (const k of ['altar', 'golden', 'treasure'] as const) expect(list.filter((z) => z[k] !== undefined).length).toBeGreaterThan(3);
    for (const k of ['ball', 'camp', 'race'] as const) {
      const with_ = list.filter((z) => z[k]);
      expect(with_.length).toBeGreaterThan(12);
      for (const z of with_) {
        const at = k === 'race' ? z.race![0]! : z[k]!;
        z.map.flowTo(z.start.x, z.start.y);
        expect(z.map.reachable(at.x, at.y)).toBe(true);
        expect(z.rooms.find((r) => r.gx === Math.floor(at.x / z.roomSize) && r.gy === Math.floor(at.y / z.roomSize))!.kind).toBe('normal');
      }
    }
    const garden = Array.from({ length: 40 }, (_, s) => generateZone(DATA, 'potager', s, 6));
    expect(garden.some((z) => z.ball || z.camp || z.race)).toBe(false);
  });
  it('un ou deux événements par zone enneigée', () => {
    const n = (z: Zone) => [z.altar, z.golden, z.treasure, z.ball, z.camp, z.race].filter((v) => v !== undefined).length;
    const counts = zones(8).map(n);
    expect(Math.max(...counts)).toBe(2);
    expect(counts.filter((c) => c === 0).length).toBeLessThan(4);
  });
  it('le tracé de la course ne traverse aucun mur', () => {
    for (const z of zones(8)) for (let i = 1; i < (z.race?.length ?? 0); i++) expect(z.map.clear(z.race![i - 1]!.x, z.race![i - 1]!.y, z.race![i]!.x, z.race![i]!.y)).toBe(true);
  });
});

describe('boule géante', () => {
  it('part à l\'opposé du héros, grossit et écrase ce qu\'elle croise', () => {
    const w = make('ball'), b = w.ball!;
    // Un couloir dégagé, choisi parmi les directions possibles.
    const a = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).find((d) => w.zone!.map.clear(b.x, b.y, b.x + Math.cos(d) * 260, b.y + Math.sin(d) * 260, 60))!;
    Object.assign(w.hero, { x: b.x - Math.cos(a) * 66, y: b.y - Math.sin(a) * 66 });
    const e = w.spawn('boule', b.x + Math.cos(a) * 170, b.y + Math.sin(a) * 170);
    const r = b.r, x = b.x, y = b.y;
    run(w, 0.6, true, { aimX: b.x, aimY: b.y });
    expect((b.x - x) * Math.cos(a) + (b.y - y) * Math.sin(a)).toBeGreaterThan(60);
    expect(b.r).toBeGreaterThan(r);
    expect(e.life).toBeLessThan(e.def.life);
  });
  it('se laisse pousser en marchant, sans blesser : elle ne bouche pas un passage', () => {
    const w = make('ball'), b = w.ball!;
    const a = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).find((d) => w.zone!.map.clear(b.x - Math.cos(d) * 80, b.y - Math.sin(d) * 80, b.x + Math.cos(d) * 260, b.y + Math.sin(d) * 260, 60))!;
    Object.assign(w.hero, { x: b.x - Math.cos(a) * 66, y: b.y - Math.sin(a) * 66 });
    const e = w.spawn('boule', b.x + Math.cos(a) * 110, b.y + Math.sin(a) * 110), x = b.x, y = b.y;
    Object.assign(e, { state: 'stagger', t: 99 });
    run(w, 1, false, { moveX: Math.cos(a), moveY: Math.sin(a) });
    expect((b.x - x) * Math.cos(a) + (b.y - y) * Math.sin(a)).toBeGreaterThan(30);
    expect(e.life).toBe(e.def.life);
  });
  it('cède au troisième mur et rend son butin, plus gros si elle a mangé', () => {
    const w = make('ball');
    w.ball!.eaten = 4;
    w.invincible = true;
    for (let n = 0; n < 40 && w.ball; n++) { w.ball.vx = 520; w.ball.vy = 90; w.hero.x = w.zone!.start.x; w.hero.y = w.zone!.start.y; run(w, 0.4); }
    expect(w.ball).toBeNull();
    expect(found(w)).toBe(WINTER.ball.prize.rare + WINTER.ball.prize.items + 2);
  });
  it.each(['briselame', 'tisse_vent', 'encriere', 'faucheuse'])('%s la fait bouger d\'un coup simple', (hero) => {
    const w = make('ball', hero), b = w.ball!, x = b.x, y = b.y;
    run(w, 1, true, { aimX: b.x, aimY: b.y });
    expect(Math.hypot(b.x - x, b.y - y)).toBeGreaterThan(40);
  });
});

describe('feu de camp', () => {
  it('s\'éteint si personne ne le ravive', () => {
    const w = make('camp');
    take(w);
    expect(w.camp!.state).toBe('running');
    w.invincible = true;
    run(w, WINTER.camp.burn + 1);
    expect(w.camp!.state).toBe('lost');
    expect(found(w)).toBe(0);
  });
  it('chaque monstre vaincu le ravive ; tenu jusqu\'au bout, il récompense et remplit les fioles', () => {
    const w = make('camp');
    w.hero.lifeCharges = 0;
    take(w);
    w.invincible = true;
    for (let t = 0; t < WINTER.camp.seconds + 1 && w.camp!.state === 'running'; t++) { run(w, 1); for (const e of w.enemies) w.harm(e, 1e9, 'cold'); }
    expect(w.camp!.state).toBe('won');
    expect(w.hero.lifeCharges).toBe(w.character.flaskMax);
    expect(found(w)).toBe(WINTER.camp.prize.items + WINTER.camp.prize.rare);
  });
  it('le blizzard ralentit hors du cercle de chaleur, pas dedans', () => {
    const w = make('camp');
    take(w); run(w, 0.2);
    expect(w.hero.chilled).toBe(0);
    w.hero.x = w.camp!.x + WINTER.camp.large + 30;
    run(w, 0.1);
    expect(w.hero.chilled).toBeGreaterThan(0);
  });
  it('mourir l\'éteint et renvoie ses monstres', () => {
    const w = make('camp');
    take(w); run(w, 2);
    expect(w.enemies.length).toBeGreaterThan(0);
    w.hurt(99999, 'cold');
    expect(w.camp!.state).toBe('lost');
    w.respawn();
    expect(w.enemies.some((e) => e.pack === WAGERED)).toBe(false);
  });
});

describe('course', () => {
  it('le pingouin arrive au bout, puis propose une revanche, trois fois au plus', () => {
    const w = make('race'), r = w.race!;
    for (let n = 1; n <= WINTER.race.tries; n++) {
      Object.assign(w.hero, { x: r.x + 30, y: r.y });
      take(w);
      expect(r.state).toBe('running');
      run(w, WINTER.race.count + 14);
      expect(r.state).toBe(n < WINTER.race.tries ? 'open' : 'lost');
    }
    expect(found(w)).toBe(0);
  });
  it('se gagne en touchant le drapeau avant lui', () => {
    const w = make('race'), r = w.race!;
    take(w); run(w, WINTER.race.count + 1);
    Object.assign(w.hero, r.end);
    run(w, 0.05);
    expect(r.state).toBe('won');
    expect(found(w)).toBe(WINTER.race.prize.items + WINTER.race.prize.rare);
  });
  it('un coup le fait tournoyer un instant, puis il se méfie', () => {
    const w = make('race'), r = w.race!;
    take(w); run(w, WINTER.race.count + 0.3);
    const hit = () => w.burst(r.runner.x, r.runner.y, 40, 1);
    hit(); expect(r.dizzy).toBe(WINTER.race.dizzy);
    run(w, 1.5); hit(); expect(r.dizzy).toBeLessThanOrEqual(0);
  });
});
