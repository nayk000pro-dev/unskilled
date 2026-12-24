import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { type Enemy, IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { DATA } from '../src/data';

function arena(level = 1, seed = 1): World {
  const w = new World(DATA, seed, { level, character: new Character(DATA) });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 60; i++) { w.hero.life = 1e4; w.step(IDLE); each?.(); } };
const did = (w: World, what: string) => w.events.some((v) => v.type === 'antic' && v.what === what);
/** Un coup de l'épée de base, ou un coup lourd, porté de la gauche vers la droite. */
const hit = (w: World, e: Enemy, heavy = false) => { (w as unknown as { hitstop: number }).hitstop = 0; w.step(IDLE); w.strike(e.x - 20, e.y, 40, { damage: 1, knockback: 0, hitstopMs: heavy ? 60 : 0, fury: 0, stagger: 0.2 } as never, new Set(), 0, 1.5); };

describe('façons de se battre', () => {
  it('trois navets se grimpent dessus, puis s’abattent là où c’est annoncé, sonnés', () => {
    const w = arena(), pack = [0, 1, 2].map((i) => w.spawn('navet', 240, i * 40 - 40));
    for (let i = 0; i < 200 && !pack.some((e) => e.way!.stack); i++) w.step(IDLE);
    run(w, 0.8);
    const base = pack.find((e) => e.way!.stack)!;
    expect(base.way!.stack).toHaveLength(2);
    for (const o of base.way!.stack!) expect(Math.hypot(o.x - base.x, o.y - base.y)).toBeLessThan(6);
    for (let i = 0; i < 400 && base.state !== 'windup'; i++) w.step(IDLE);
    expect(base.t).toBeGreaterThan(0.6);
    w.events.length = 0;
    run(w, 1.25);
    expect(did(w, 'topple')).toBe(true);
    expect(pack.every((e) => e.state === 'stagger' && !e.way!.on && !e.way!.stack)).toBe(true);
  });
  it('un petit coup décroche le navet du dessus, un coup lourd renverse toute la tour', () => {
    const w = arena(), pack = [0, 1, 2].map((i) => w.spawn('navet', 240, i * 40 - 40));
    for (let i = 0; i < 200 && !pack.some((e) => e.way!.stack); i++) w.step(IDLE);
    run(w, 0.1);
    const base = pack.find((e) => e.way!.stack)!;
    hit(w, base);
    expect(base.way!.stack).toHaveLength(1);
    hit(w, base, true);
    expect(base.way!.stack).toBeUndefined();
    expect(pack.every((e) => e.dazed)).toBe(true);
  });
  it('si le porteur tombe, les autres redescendent', () => {
    const w = arena(), pack = [0, 1, 2].map((i) => w.spawn('navet', 240, i * 40 - 40));
    for (let i = 0; i < 200 && !pack.some((e) => e.way!.stack); i++) w.step(IDLE);
    run(w, 0.1);
    const base = pack.find((e) => e.way!.stack)!;
    w.harm(base, 1e4, 'bleed');
    run(w, 0.1);
    expect(w.enemies).toHaveLength(2);
    expect(w.enemies.every((e) => !e.way!.on)).toBe(true);
  });
  it('les boules ne s’arrêtent pas, grossissent en roulant, et leur couloir s’élargit d’autant', () => {
    const w = arena(), e = w.spawn('boule', 260, 0), small = e.def.radius;
    let left = false, right = false, still = 0, wide = 0;
    run(w, 9, () => { if (e.x < -60 || e.y < -60) left = true; if (e.x > 60 || e.y > 60) right = true; if (e.state === 'approach' && Math.hypot(e.x - e.px, e.y - e.py) < 0.5) still++; if (e.def.attack.kind === 'charge') wide = Math.max(wide, e.def.attack.width); });
    expect(left && right).toBe(true);
    expect(still).toBeLessThan(20);
    expect(e.def.radius).toBeGreaterThan(small * 1.4);
    expect(wide).toBeGreaterThan(65);
    hit(w, e, true);
    expect(e.def.radius).toBeCloseTo(small, 0);
  });
  it('une boule qui heurte un mur s’écrase, sonnée', () => {
    const w = arena(), e = w.spawn('boule', 200, 0);
    w.obstacles.push({ x: -90, y: 0, r: 40 } as never);
    e.cooldown = 0; e.moves && (e.moves.wait = 99);
    let hurt = false;
    run(w, 3, () => { if (e.state === 'stagger' && e.dazed) hurt = true; });
    expect(hurt).toBe(true);
  });
  it('les crabes pincent par paires, face à face, puis soufflent tous', () => {
    const w = arena(), pack = Array.from({ length: 7 }, (_, i) => w.spawn('crabe', 220 + i * 6, i * 30 - 90));
    let most = 0, tired = 0;
    const faced: number[] = [];
    run(w, 9, () => {
      const on = pack.filter((e) => e.state === 'windup' && e.def.attack.kind === 'charge');
      most = Math.max(most, on.length);
      if (on.length === 2 && Math.abs(on[0]!.t - on[1]!.t) < 0.01) faced.push(Math.abs(Math.cos((on[0]!.angle - on[1]!.angle) / 2)));
      tired = Math.max(tired, pack.filter((e) => e.way!.tired).length);
    });
    expect(most).toBeGreaterThanOrEqual(2);
    expect(most).toBeLessThanOrEqual(4);
    expect(Math.min(...faced)).toBeLessThan(0.6);
    expect(tired).toBeGreaterThanOrEqual(5);
  });
  it('les pingouins glissent en file et chargent l’un après l’autre', () => {
    const w = arena(), pack = [0, 1, 2].map((i) => w.spawn('pingouin', 300 + i * 40, 0)), when = new Map<number, number>();
    for (const [i, e] of pack.entries()) e.cooldown = i ? 9 : 2.5;
    let t = 0;
    run(w, 6, () => { t++; for (const e of pack) if (e.state === 'windup' && !when.has(e.id)) when.set(e.id, t); });
    const at = [...when.values()].sort((a, b) => a - b);
    expect(at).toHaveLength(3);
    for (let i = 1; i < 3; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(15);
  });
  it('le renard se dédouble ; les faux n’attaquent pas, ne rapportent rien et disparaissent', () => {
    const w = arena(), e = w.spawn('renard', 220, 0);
    e.way!.rest = 0;
    w.step(IDLE);
    const fakes = w.enemies.filter((o) => o.way?.fake !== undefined);
    expect(fakes).toHaveLength(2);
    expect(fakes.every((o) => o.def.xp === 0 && o.def.loot === 0)).toBe(true);
    let bad = false;
    run(w, 5.2, () => { if (fakes.some((o) => o.alive && o.state === 'windup')) bad = true; });
    expect(bad).toBe(false);
    expect(w.enemies).toEqual([e]);
  });
  it('la marmotte change de trou, intouchable sous terre, jamais longtemps', () => {
    const w = arena(), e = w.spawn('marmotte', 250, 0);
    e.way!.rest = 0; e.cooldown = 9;
    w.step(IDLE);
    expect(e.way!.under).toBeGreaterThan(0);
    const life = e.life;
    hit(w, e);
    expect(e.life).toBe(life);
    run(w, 1);
    expect(e.way!.under).toBeUndefined();
    hit(w, e);
    expect(e.life).toBeLessThan(life);
  });
  it('la mouette vole en cercle, puis se pose essoufflée', () => {
    const w = arena(), e = w.spawn('mouette', 230, 0);
    e.way!.rest = 2; e.cooldown = 9; if (e.moves) e.moves.wait = 99;
    run(w, 1.5);
    expect(Math.abs(Math.atan2(e.y, e.x))).toBeGreaterThan(0.6);
    run(w, 1);
    expect(e.way!.tired).toBeGreaterThan(0);
    expect(e.dazed).toBeGreaterThan(0);
  });
  it('deux méduses tendent un éclair annoncé, qui ne touche qu’une fois et casse si l’une est sonnée', () => {
    const make = () => { const w = arena(), a = w.spawn('meduse', 0, 130), b = w.spawn('meduse', 0, -130); for (const e of [a, b]) { e.way!.rest = 0; e.cooldown = 9; if (e.moves) e.moves.wait = 99; } w.step(IDLE); return { w, a }; };
    const { w } = make();
    expect(w.hazards[0]?.arc).toBeDefined();
    expect(w.hazards[0]!.t).toBeGreaterThan(0.6);
    w.events.length = 0;
    run(w, 2.2);
    expect(w.events.filter((v) => v.type === 'hurt')).toHaveLength(1);
    const cut = make();
    hit(cut.w, cut.a);
    cut.w.step(IDLE);
    expect(cut.w.hazards).toHaveLength(0);
  });
  it('une noix qui manque sa charge reste sur le dos', () => {
    const w = arena(), e = w.spawn('noix', 200, 0);
    e.cooldown = 0; if (e.moves) e.moves.wait = 99;
    w.step(IDLE);
    w.hero.x = w.hero.px = 0; w.hero.y = w.hero.py = 200;
    let over = false;
    run(w, 2.2, () => { if (e.way!.over && e.dazed) over = true; });
    expect(over).toBe(true);
  });
  it('la congère arrête les coups de face, pas ceux de dos, et sa glace casse d’un coup lourd', () => {
    const w = arena(), e = w.spawn('congere', 200, 0);
    e.cooldown = 9; if (e.moves) e.moves.wait = 99;
    run(w, 0.2);
    const deal = (from: number) => { const l = e.life; (w as unknown as { hitstop: number }).hitstop = 0; w.step(IDLE); w.strike(e.x + from * 20, e.y, 40, { damage: 20, knockback: 0, hitstopMs: 0, fury: 0, stagger: 0 } as never, new Set()); return l - e.life; };
    const front = deal(-1);
    e.state = 'approach'; e.life = e.def.life;
    const back = deal(1);
    expect(back).toBeGreaterThan(front * 1.6);
    hit(w, e, true);
    expect(e.way!.cracked).toBe(true);
  });
  it('un pissenlit frappé sème des graines annoncées', () => {
    const w = arena(), e = w.spawn('pissenlit', 200, 0);
    e.way!.rest = 0;
    hit(w, e);
    expect(w.hazards).toHaveLength(3);
    for (const z of w.hazards) expect(z.telegraph).toBeGreaterThanOrEqual(0.6);
  });
  it('le gaz d’une vesse vaincue blesse aussi ses copains', () => {
    const w = arena(), e = w.spawn('vesse', 200, 0), pal = w.spawn('courge', 260, 0), life = pal.life;
    pal.cooldown = 9;
    w.harm(e, 1e4, 'bleed');
    expect(w.hazards).toHaveLength(1);
    run(w, 1);
    expect(pal.life).toBeLessThan(life * 0.7);
  });
  it('un soigneur se cache derrière le plus gros', () => {
    const w = arena(), e = w.spawn('luciole', 200, 60), big = w.spawn('epouvantail', 200, 0);
    for (const o of [e, big]) o.cooldown = 99;
    for (let i = 0; i < 150; i++) w.step({ ...IDLE, aimX: 400, aimY: 0 });
    expect(Math.hypot(e.x, e.y)).toBeGreaterThan(Math.hypot(big.x, big.y) + 30);
  });
  it('l’escargot se cache quand on approche, et un coup l’envoie renverser les autres', () => {
    const w = arena(), e = w.spawn('escargot', 90, 0), other = w.spawn('courge', 330, 0);
    e.way!.rest = 0; other.cooldown = 99;
    w.step(IDLE);
    expect(e.way!.shell).toBeGreaterThan(1);
    const life = other.life;
    hit(w, e);
    expect(e.way!.kick).toBeDefined();
    run(w, 1);
    expect(e.x).toBeGreaterThan(300);
    expect(other.life).toBeLessThan(life);
    expect(e.dazed).toBeGreaterThan(0);
  });
  it('laissé tranquille, l’escargot ressort de lui-même', () => {
    const w = arena(), e = w.spawn('escargot', 90, 0);
    e.way!.rest = 0;
    run(w, 2.2);
    expect(e.way!.shell).toBeUndefined();
  });
  it('la charge de la courge renverse ses copains, une fois chacun', () => {
    const w = arena(), e = w.spawn('courge', 240, 0), pal = w.spawn('escargot', 120, 0);
    e.cooldown = 0; pal.cooldown = 99; pal.way!.rest = 99;
    let bowled = 0;
    run(w, 2, () => { bowled += w.events.splice(0).filter((v) => v.type === 'antic' && v.what === 'bowl').length; });
    expect(bowled).toBe(1);
  });
  it('l’épouvantail ne bouge plus quand on le regarde, avance vite dans le dos, et finit par perdre patience', () => {
    const at = (aimX: number, seconds: number) => { const w = arena(), e = w.spawn('epouvantail', 400, 0); for (let i = 0; i < seconds * 60; i++) w.step({ ...IDLE, aimX, aimY: 0 }); return e.x; };
    expect(at(500, 2)).toBeCloseTo(400, 0);
    expect(at(-500, 1)).toBeLessThan(260);
    expect(at(500, 5)).toBeLessThan(380);
  });
  it('le bonhomme perd une boule à mi-vie et court ensuite', () => {
    const w = arena(), e = w.spawn('bonhomme', 200, 0), speed = e.def.speed;
    e.life = e.def.life * 0.5 + 1;
    hit(w, e);
    hit(w, e);
    expect(w.enemies.filter((o) => o.kind === 'boule')).toHaveLength(1);
    expect(e.def.speed).toBeCloseTo(speed * 2);
    expect(e.def.splits!.count).toBe(1);
    expect(e.def.attack.telegraph).toBeGreaterThanOrEqual(0.6);
  });
  it('un coup lourd fait voler la bouée, pas un petit', () => {
    const w = arena(), e = w.spawn('bouee', 200, 0);
    e.way!.rest = 0;
    hit(w, e);
    expect(e.way!.kick).toBeUndefined();
    hit(w, e, true);
    run(w, 1);
    expect(e.x).toBeGreaterThan(450);
  });
  it('le barbecue balaie : ses tirs partent un par un, puis il surchauffe', () => {
    const w = arena(), e = w.spawn('barbecue', 250, 0);
    e.cooldown = 0;
    const shots: number[] = [];
    for (let i = 0; i < 200; i++) { w.hero.life = 1e4; w.step(IDLE); shots.push(...w.events.splice(0).filter((v) => v.type === 'shoot').map(() => i)); if (e.state === 'recover') break; }
    expect(shots).toHaveLength(9);
    expect(shots[0]).toBeGreaterThanOrEqual(36);
    expect(shots.at(-1)! - shots[0]!).toBeGreaterThan(60);
    expect(e.dazed).toBeGreaterThan(1);
  });
  it('les élites se battent sans manège', () => {
    const w = arena(), pack = [0, 1, 2].map((i) => w.spawn('navet', 240, i * 40 - 40, ['givrant']));
    run(w, 3);
    expect(pack.some((e) => e.way!.stack)).toBe(false);
  });
});
