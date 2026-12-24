import { describe, expect, it } from 'vitest';
import { WAGERED } from '../src/core/events';
import { Character } from '../src/core/items';
import { offCourt, onCourt, scoops, signal } from '../src/core/shore';
import { shaded } from '../src/core/summer';
import { type Commands, IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateZone } from '../src/core/zone';
import { DATA } from '../src/data';

const EV = DATA.events, { cart: CART, volley: VOLLEY, hunt: HUNT } = EV.summer;
const zones = Array.from({ length: 90 }, (_, seed) => generateZone(DATA, 'plage', seed, 13));
const run = (w: World, seconds: number, attack = false, more: Partial<Commands> = {}) => { for (let i = 0; i < seconds * 60; i++) w.step({ ...IDLE, attack, ...more }); };
const take = (w: World) => { run(w, 0.1); run(w, EV.altar.hold + 0.05, true); run(w, 0.05); };
const found = (w: World) => w.items.length + w.character.bag.filter(Boolean).length;
function make(kind: 'cart' | 'volley' | 'hunt', hero = 'briselame'): World {
  const w = new World(DATA, 3, { zone: zones.find((z) => z[kind])!, level: 13, character: new Character(DATA, hero) });
  w.clearEnemies();
  const at = kind === 'volley' ? w.match! : w[kind]!;
  Object.assign(w.hero, { x: at.x + 30, y: at.y });
  return w;
}

describe('placement', () => {
  it('chaque événement de la Plage revient souvent, au plus deux par zone', () => {
    for (const k of ['cart', 'volley', 'hunt'] as const) expect(zones.filter((z) => z[k]).length).toBeGreaterThan(12);
    for (const k of ['altar', 'golden', 'treasure'] as const) expect(zones.filter((z) => z[k] !== undefined).length).toBeGreaterThan(3);
    const counts = zones.map((z) => [z.altar, z.golden, z.treasure, z.cart, z.volley, z.hunt].filter((v) => v !== undefined).length);
    expect(Math.max(...counts)).toBe(2);
    expect(counts.filter((c) => c === 0).length).toBeLessThan(4);
    for (const id of ['potager', 'neiges']) for (let s = 0; s < 30; s++) { const z = generateZone(DATA, id, s, 8); expect(z.cart ?? z.volley ?? z.hunt).toBeUndefined(); }
  });
  it('le terrain est plat et libre, sans parasol dessus', () => {
    for (const z of zones) {
      const c = z.volley;
      if (!c) continue;
      for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) { const p = onCourt(c, u * VOLLEY.length, v * VOLLEY.width); expect(z.map.solidAt(p.x, p.y)).toBe(false); }
      for (const o of z.obstacles) { const q = offCourt(c, o); expect(Math.abs(q.u) > VOLLEY.length || Math.abs(q.v) > VOLLEY.width).toBe(true); }
      for (const s of z.shade ?? []) { const q = offCourt(c, s); expect(Math.abs(q.u) > VOLLEY.length || Math.abs(q.v) > VOLLEY.width).toBe(true); }
    }
  });
  it('les cachettes sont accessibles et éloignées les unes des autres', () => {
    for (const z of zones) {
      if (!z.hunt) continue;
      expect(z.hunt.length).toBe(4);
      z.map.flowTo(z.start.x, z.start.y);
      z.hunt.forEach((p, i) => { expect(z.map.reachable(p.x, p.y)).toBe(true); z.hunt!.slice(i + 1).forEach((q) => i > 0 && expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(200)); });
    }
  });
});

describe('chariot de glaces', () => {
  it('avance avec le héros, l\'attend s\'il s\'éloigne, et le garde à l\'ombre', () => {
    const w = make('cart'), c = w.cart!;
    w.hero.heat = 0.9;
    take(w);
    expect(shaded(w, w.hero)).toBe(true);
    run(w, 1);
    expect(c.gone).toBeGreaterThan(50);
    expect(w.hero.heat).toBeLessThan(0.5);
    Object.assign(w.hero, w.zone!.start);
    const gone = c.gone;
    run(w, 1);
    expect(c.gone).toBe(gone);
  });
  const drive = (w: World, kill: boolean) => { w.invincible = true; for (let i = 0; i < 120 && w.cart!.state === 'running'; i++) { w.hero.x = w.cart!.x + 40; w.hero.y = w.cart!.y; run(w, 0.5); if (kill) for (const e of w.enemies) w.harm(e, 1e9, 'cold'); } };
  it('arrivé entier, il rend un objet par boule', () => {
    const w = make('cart');
    take(w); drive(w, true);
    expect(w.cart!.state).toBe('won');
    expect(w.cart!.ambush).toBe(CART.ambushes.length);
    expect(found(w)).toBe(CART.prize.items + CART.prize.rare + scoops(w.cart!) - 1);
  });
  it('des gourmands l\'arrêtent, et tout finit par fondre en flaque', () => {
    const w = make('cart');
    take(w); drive(w, false);
    expect(w.cart!.state).toBe('lost');
    expect(found(w)).toBe(0);
    expect(w.slush.length).toBe(1);
  });
  it('mourir fait fondre la glace et renvoie les gourmands', () => {
    const w = make('cart');
    take(w); w.cart!.gone = w.cart!.length * 0.3; run(w, 0.2);
    expect(w.enemies.length).toBeGreaterThan(0);
    w.hurt(99999, 'cold');
    expect(w.cart!.state).toBe('lost');
    w.respawn();
    expect(w.enemies.some((e) => e.pack === WAGERED)).toBe(false);
  });
});

/** Joue un match : se place sous le ballon et frappe `early` secondes avant qu'il tombe, loin de l'otarie. */
function play(w: World, early: number, best = 60): void {
  const v = w.match!;
  for (let i = 0; i < best * 60 && v.state === 'running'; i++) {
    const b = v.ball, hit = b?.by === 'seal' && b.time - b.t <= early;
    const s = offCourt(v.court, v.seal), aim = onCourt(v.court, s.u < -VOLLEY.length / 2 ? -40 : -VOLLEY.length, s.v < 0 ? VOLLEY.width : -VOLLEY.width);
    if (b?.by === 'seal') Object.assign(w.hero, { x: b.toX, y: b.toY });
    w.step({ ...IDLE, attack: hit === true, aimX: aim.x, aimY: aim.y });
  }
}
describe('beach-volley', () => {
  it.each(['briselame', 'tisse_vent', 'encriere', 'faucheuse'])('%s gagne en smashant loin d\'elle', (hero) => {
    const w = make('volley', hero);
    take(w); play(w, 0.15);
    expect(w.match!.state).toBe('won');
    expect(found(w)).toBe(VOLLEY.prize.items + VOLLEY.prize.rare);
  });
  it('sans frapper, elle marque ; trois essais au plus', () => {
    const w = make('volley'), v = w.match!;
    w.invincible = true;
    for (let n = 1; n <= VOLLEY.tries; n++) {
      Object.assign(w.hero, { x: v.x, y: v.y });
      take(w);
      expect(v.state).toBe('running');
      run(w, 15);
      expect(v.state).toBe(n < VOLLEY.tries ? 'open' : 'lost');
    }
    expect(found(w)).toBe(0);
  });
  it('une frappe trop tôt ne compte pas', () => {
    const w = make('volley'), v = w.match!;
    take(w); run(w, VOLLEY.count + 0.1);
    Object.assign(w.hero, { x: v.ball!.toX, y: v.ball!.toY });
    run(w, 0.05, true);
    expect(v.ball!.by).toBe('seal');
    expect(v.lock).toBeGreaterThan(0);
  });
  it('le héros reste de son côté du filet', () => {
    const w = make('volley'), v = w.match!;
    take(w);
    run(w, 2, false, v.court.along === 'x' ? { moveX: -1 } : { moveY: -1 });
    expect(offCourt(v.court, w.hero).u).toBeGreaterThan(10);
  });
});

describe('détecteur', () => {
  it('le signal monte en approchant, et l\'on creuse les trois cachettes', () => {
    const w = make('hunt'), k = w.hunt!;
    w.invincible = true;
    take(w);
    expect(k.state).toBe('running');
    for (const [i, s] of k.spots.entries()) {
      Object.assign(w.hero, { x: s.x + 10, y: s.y });
      run(w, 0.05);
      expect(signal(w)).toBe(1);
      take(w);
      expect(s.state).toBe('won');
      expect(k.found).toBe(i + 1);
      if (i === 1) expect(w.enemies.length).toBeGreaterThan(3);
      w.clearEnemies();
    }
    expect(k.state).toBe('won');
    expect(found(w)).toBe(2 + HUNT.prize.items + HUNT.prize.rare);
  });
  it('les piles s\'usent, sauf en plein combat', () => {
    const w = make('hunt'), k = w.hunt!;
    w.invincible = true;
    take(w);
    w.spawn('crabe', w.hero.x + 100, w.hero.y).state = 'stagger';
    w.enemies[0]!.t = 99;
    const left = k.left;
    run(w, 1);
    expect(k.left).toBe(left);
    w.clearEnemies();
    run(w, HUNT.seconds + 1);
    expect(k.state).toBe('lost');
  });
});
