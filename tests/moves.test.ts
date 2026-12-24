import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { type Enemy, IDLE } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';

function arena(level = 6, seed = 1): World {
  const w = new World(DATA, seed, { level, character: new Character(DATA) });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
const withSecond = Object.keys(DATA.monsters).filter((k) => DATA.monsters[k]!.second);
/** Force la seconde attaque, à bonne distance. */
function ready(w: World, kind: string): Enemy {
  const s = DATA.monsters[kind]!.second!, e = w.spawn(kind, Math.max(60, (s.near + s.far) / 2), 0);
  e.cooldown = 0; e.moves!.wait = 0;
  return e;
}

describe('secondes attaques', () => {
  it('presque chaque monstre en a une, et les trois essaims n’ont pas la même', () => {
    expect(withSecond.length).toBeGreaterThanOrEqual(17);
    const shape = (k: string) => { const a = DATA.monsters[k]!.second!.attack; return `${a.kind}${a.kind === 'leap' ? a.under ?? false : ''}`; };
    expect(new Set(['navet', 'boule', 'crabe'].map(shape)).size).toBe(3);
  });
  it.each(withSecond)('%s annonce la sienne au moins 0,6 s, puis reprend l’attaque de base', (kind) => {
    const w = arena(), e = ready(w, kind), s = DATA.monsters[kind]!.second!;
    w.step(IDLE);
    expect(e.state).toBe('windup');
    expect(e.def.attack).toBe(e.moves!.second);
    expect(e.t).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph - 1e-9);
    let hurtAt = Infinity, t = 0;
    w.events.length = 0;
    for (; t < 12; t += STEP) { w.hero.life = 1e4; w.step(IDLE); if (w.events.some((v) => v.type === 'hurt')) { hurtAt = t; break; } }
    expect(hurtAt).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph - 2 * STEP);
    e.moves!.wait = 99;
    for (let i = 0; i < 360; i++) { w.hero.life = 1e4; w.step(IDLE); }
    expect(e.def.attack.kind).toBe(e.moves!.main.kind);
    expect(e.def.attack).not.toBe(e.moves!.second);
    expect(s.every).toBeGreaterThan(5);
  });
  it('n’apparaît qu’à partir de son niveau', () => {
    expect(arena(1).spawn('navet', 100, 0).moves).toBeUndefined();
    expect(arena(2).spawn('navet', 100, 0).moves).toBeDefined();
  });
  it('un bond retombe là où il était annoncé, et s’esquive en sortant du cercle', () => {
    for (const kind of withSecond.filter((k) => DATA.monsters[k]!.second!.attack.kind === 'leap')) {
      const w = arena(), e = ready(w, kind);
      w.step(IDLE);
      const to = { x: e.targetX, y: e.targetY };
      w.hero.x = w.hero.px = -600; w.events.length = 0;
      for (let i = 0; i < 200 && !w.events.some((v) => v.type === 'slam'); i++) w.step(IDLE);
      expect(Math.hypot(e.x - to.x, e.y - to.y), kind).toBeLessThan(6);
      expect(w.events.some((v) => v.type === 'hurt'), kind).toBe(false);
    }
  });
  it('une double attaque annonce aussi le second coup', () => {
    const w = arena(), e = ready(w, 'boule');
    const winds: number[] = [];
    let was = '';
    for (let i = 0; i < 240; i++) { w.hero.life = 1e4; w.step(IDLE); if (e.state === 'windup' && was !== 'windup') winds.push(e.t); was = e.state; if (e.state === 'recover') break; }
    expect(winds).toHaveLength(2);
    for (const t of winds) expect(t).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
  });
  it('toute une bande ne frappe pas au même instant', () => {
    const w = arena(), pack = Array.from({ length: 7 }, (_, i) => w.spawn('navet', Math.cos(i) * 200, Math.sin(i) * 200));
    for (const e of pack) { e.cooldown = 0; e.moves!.wait = 0; }
    let most = 0;
    for (let i = 0; i < 300; i++) { w.hero.life = 1e4; w.step(IDLE); most = Math.max(most, pack.filter((e) => e.def.attack === e.moves!.second && (e.state === 'windup' || e.state === 'active')).length); }
    expect(most).toBeLessThanOrEqual(3);
  });
  it('une élite élémentaire garde son élément, et un niveau élevé ne raccourcit pas l’annonce', () => {
    const w = arena(20), e = w.spawn('vesse', 100, 0, ['givrant']), a = e.moves!.second;
    expect('type' in a && a.type).toBe('cold');
    expect(a.telegraph).toBe(DATA.monsters.vesse!.second!.attack.telegraph);
  });
});

describe('façons de bouger', () => {
  it('les craintifs sautent en arrière, mais pas sans arrêt', () => {
    const w = arena(), e = w.spawn('renard', 80, 0);
    e.cooldown = 9; e.moves!.wait = 99;
    let hops = 0;
    for (let i = 0; i < 120; i++) { w.step(IDLE); hops += w.events.splice(0).filter((v) => v.type === 'hop').length; }
    expect(hops).toBe(1);
    expect(e.x).toBeGreaterThan(130);
  });
  it('les crabes se répartissent autour du héros', () => {
    const w = arena(), pack = [0, 1, 2, 3, 4, 5].map((i) => w.spawn('crabe', 230 + i * 8, i * 34 - 85));
    for (const e of pack) { e.moves!.wait = 99; e.way!.rest = 99; }
    for (let i = 0; i < 180; i++) { w.hero.life = 1e4; w.step(IDLE); }
    const at = pack.map((e) => Math.atan2(e.y, e.x)).sort((a, b) => a - b), gaps = at.map((a, i) => (i ? a - at[i - 1]! : a + Math.PI * 2 - at.at(-1)!));
    expect(Math.max(...gaps)).toBeLessThan(1.7);
    for (const e of pack) expect(Math.hypot(e.x, e.y)).toBeLessThan(200);
  });
});
