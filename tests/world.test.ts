import { describe, expect, it } from 'vitest';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { SpatialHash } from '../src/core/spatial';
import { DATA } from '../src/data';

function world(seed = 1): World {
  const w = new World(DATA, seed);
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, ...cmd });
}

describe('héros', () => {
  it('se déplace indépendamment de la visée', () => {
    const w = world();
    run(w, 1, { moveY: 1, aimX: 500, aimY: 0 });
    expect(w.hero.y).toBeCloseTo(DATA.hero.speed, 0);
    expect(w.hero.x).toBeCloseTo(0);
  });
  it("roule en annulant l'attaque, avec une invulnérabilité brève", () => {
    const w = world();
    w.step({ ...IDLE, attack: true });
    expect(w.hero.attack).not.toBeNull();
    w.step({ ...IDLE, roll: true });
    expect(w.hero.attack).toBeNull();
    expect(w.hero.invulnerable).toBeGreaterThan(0);
    run(w, 0.3);
    expect(w.hero.invulnerable).toBe(0);
  });
  it('mémorise un appui fait pendant la fin du coup précédent', () => {
    const w = world();
    w.step({ ...IDLE, attack: true });
    run(w, 0.2);
    w.step({ ...IDLE, attack: true });
    run(w, 0.15);
    expect(w.hero.attack?.step).toBe(1);
  });
  it('enchaîne les trois coups en moins d’une seconde, en gardant la moitié de sa vitesse', () => {
    const w = world();
    let steps = 0;
    const swings: number[] = [];
    // Du premier coup au retour du premier coup : un enchaînement complet.
    while (swings.length < 4 && steps++ < 200) {
      w.step({ ...IDLE, attack: true, moveY: 1, aimX: 1e6 });
      for (const e of w.events.splice(0)) if (e.type === 'swing') swings.push(steps);
    }
    expect((swings[3]! - swings[0]!) * STEP).toBeLessThan(1);
    expect(w.hero.y).toBeGreaterThan(DATA.hero.speed * steps * STEP * 0.5);
  });
  it('touche devant lui, pas derrière, une seule fois par coup', () => {
    const w = world();
    const front = w.spawn('navet', 60, 0);
    const back = w.spawn('navet', -60, 0);
    w.step({ ...IDLE, attack: true, aimX: 100 });
    run(w, 0.3, { aimX: 100 });
    expect(front.life).toBeLessThan(front.def.life);
    expect(back.life).toBe(back.def.life);
    expect(w.events.filter((e) => e.type === 'hit')).toHaveLength(1);
    expect(w.hero.fury).toBeGreaterThan(0);
  });
});

describe('navet belliqueux', () => {
  it('annonce son coup au moins 0,6 s avant de blesser', () => {
    const w = world();
    w.spawn('navet', 50, 0);
    let announced = -1, hurt = -1;
    for (let i = 0; i < 300 && hurt < 0; i++) {
      w.step(IDLE);
      for (const e of w.events.splice(0)) {
        if (e.type === 'telegraph') announced = i;
        if (e.type === 'hurt') hurt = i;
      }
    }
    expect(announced).toBeGreaterThanOrEqual(0);
    expect((hurt - announced) * STEP).toBeGreaterThanOrEqual(0.6);
  });
  it('rate un héros sorti de la zone', () => {
    const w = world();
    w.spawn('navet', 50, 0);
    let moved = false;
    for (let i = 0; i < 180; i++) {
      w.step({ ...IDLE, moveX: moved ? -1 : 0 });
      for (const e of w.events.splice(0)) {
        if (e.type === 'telegraph') moved = true;
        if (e.type === 'slam') { expect(w.hero.life).toBe(DATA.hero.life); return; }
      }
    }
    throw new Error("le navet n'a pas frappé");
  });
});

describe('déterminisme et charge', () => {
  it('rejoue à l’identique avec la même graine et les mêmes commandes', () => {
    const play = () => {
      const w = new World(DATA, 42);
      for (let i = 0; i < 1200; i++) {
        w.step({ ...IDLE, attack: i % 9 === 0, roll: i % 100 === 0, moveX: Math.sin(i / 40), aimX: Math.cos(i / 15) * 100, aimY: Math.sin(i / 15) * 100 });
      }
      return JSON.stringify([w.hero.x, w.hero.y, w.hero.life, w.kills, w.enemies.map((e) => [e.x, e.y, e.life])]);
    };
    expect(play()).toBe(play());
  });
  it('tient 150 ennemis et 300 projectiles sous 4 ms par pas', () => {
    const w = new World(DATA, 7);
    w.stressTest();
    expect(w.enemies).toHaveLength(150);
    const start = performance.now();
    for (let i = 0; i < 300; i++) w.step(IDLE);
    const perStep = (performance.now() - start) / 300;
    console.log(`simulation : ${perStep.toFixed(2)} ms par pas`);
    expect(perStep).toBeLessThan(4);
  });
  it('réutilise les projectiles éteints, sans dépasser 300', () => {
    const w = world();
    const fire = (ttl: number) => w.fireProjectile(0, 0, 0, 10, ttl);
    for (let i = 0; i < 300; i++) expect(fire(i === 0 ? 0.01 : 10)).toBe(true);
    expect(fire(10)).toBe(false);
    w.step(IDLE);
    expect(fire(10)).toBe(true);
    expect(fire(10)).toBe(false);
    w.clearEnemies();
    w.clearEnemies();
    for (let i = 0; i < 300; i++) expect(fire(10)).toBe(true);
    expect(fire(10)).toBe(false);
  });
  it('la grille spatiale oublie tout une fois vidée', () => {
    const g = new SpatialHash<{ x: number; y: number }>(64);
    let n = 0;
    for (let i = 0; i < 2; i++) {
      g.clear();
      g.insert({ x: 5, y: 5 });
      g.insert({ x: 6, y: 6 });
    }
    g.query(0, 0, 20, () => n++);
    expect(n).toBe(2);
  });
  it('la grille spatiale trouve les voisins', () => {
    const g = new SpatialHash<{ x: number; y: number }>(64);
    g.insert({ x: -5, y: -5 });
    g.insert({ x: 900, y: 900 });
    let n = 0;
    g.query(0, 0, 20, () => n++);
    expect(n).toBe(1);
  });
});
