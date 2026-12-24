import { describe, expect, it } from 'vitest';
import { WHISTLE } from '../src/core/lifeguard';
import { Character } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { IDLE, type Commands, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateLair, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import { FAIRNESS } from '../src/data/schemas';

const DEF = DATA.bosses.maurice!;
/** Maurice, à l'instant de lancer cette attaque. */
function casting(name: string, place: (w: World, b: Enemy) => void = (w, b) => { w.hero.x = b.x; w.hero.y = b.y + 150; }, seed = 5) {
  const phase = DEF.phases.findIndex((p) => p.pattern.includes(name));
  const w = new World(DATA, seed, { zone: generateLair(DATA, 'plage', seed, 18), level: 18, character: new Character(DATA) });
  const b = w.boss!;
  w.stats.life = w.hero.life = 5000;
  w.invincible = true;
  place(w, b); w.step(IDLE); place(w, b);
  b.life = b.def.life * (phase === 0 ? 1 : DEF.phases[phase - 1]!.until);
  Object.assign(b.boss!, { phase, step: DEF.phases[phase]!.pattern.indexOf(name), pause: 0, attack: null });
  b.state = 'approach';
  w.step(IDLE);
  expect(b.boss!.attack).toBe(name);
  w.invincible = false;
  w.stats.lifeRegen = 0;
  b.elite!.ruptureMax = 1e9;
  return { w, b, lost: () => 5000 - w.hero.life };
}
const until = (w: World, test: () => boolean, cmd: Partial<Commands> = {}, seconds = 8) => { for (let i = 0; i < seconds / STEP && !test(); i++) w.step({ ...IDLE, ...cmd }); };
const saw = (w: World, type: string) => w.events.some((e) => e.type === type);

describe('Maurice', () => {
  it('garde la fin de la Plage, puis se relaie avec les autres', () => {
    expect([15, 18, 21, 24, 27, 30, 33, 36, 39].map((l) => stretchAt(DATA, l).boss)).toEqual(['bernard', 'maurice', 'rhubarbe', 'atchoum', 'bernard', 'taupin', 'odile', 'maurice', 'rhubarbe']);
    expect(generateLair(DATA, 'plage', 1, 18).boss!.id).toBe('maurice');
  });

  it('annonce chaque danger au moins 0,6 s', () => {
    for (const name of Object.keys(DEF.attacks)) {
      const { w, b } = casting(name);
      expect(b.boss!.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph);
      for (let i = 0; i < 8 / STEP; i++) { for (const z of w.hazards) expect(z.telegraph, name).toBeGreaterThanOrEqual(FAIRNESS.minTelegraph); w.step(IDLE); }
    }
  });

  it("« Soleil ! » : reste bête si personne ne bouge, même quand on le frappe", () => {
    for (const attack of [false, true]) {
      const { w, b, lost } = casting('soleil', (w, b) => { w.hero.x = b.x; w.hero.y = b.y + 62; });
      until(w, () => b.state === 'active' || b.state === 'stagger', { attack, aimX: b.x, aimY: b.y });
      until(w, () => b.state === 'stagger', { attack, aimX: b.x, aimY: b.y });
      expect(b.state).toBe('stagger');
      expect(lost()).toBe(0);
      expect(saw(w, 'unmoved')).toBe(true);
      w.step(IDLE);
      expect(w.hazards).toHaveLength(0);
    }
  });

  it('« Soleil ! » : punit une seule fois celui qui bouge ou roule, pas avant de se retourner', () => {
    for (const cmd of [{ moveX: 1 }, { moveX: 1, roll: true }, { slots: [false, true, false, false, false] }]) {
      const { w, b, lost } = casting('soleil');
      until(w, () => b.state !== 'windup', { moveY: -1 });
      expect(lost()).toBe(0);
      until(w, () => b.state !== 'active', cmd);
      expect(b.state).toBe('recover');
      expect(w.events.filter((e) => e.type === 'caught')).toHaveLength(1);
      expect(lost()).toBeGreaterThan(20);
    }
  });

  it('« Soleil ! » : laisse le temps de s\'arrêter', () => {
    const { w, b, lost } = casting('soleil');
    until(w, () => b.state !== 'windup', { moveX: 1 });
    until(w, () => b.state !== 'active', { moveX: 1 }, 0.25);
    until(w, () => b.state !== 'active');
    expect(b.state).toBe('stagger');
    expect(lost()).toBe(0);
  });

  it('lance une bouée qui frappe à l\'aller comme au retour, sans quitter son couloir', () => {
    const { w, b, lost } = casting('bouee', (w, b) => { w.hero.x = b.x; w.hero.y = b.y + 190; });
    until(w, () => b.boss!.buoys.length > 0);
    until(w, () => b.boss!.buoys.some((o) => o.home));
    const once = lost();
    expect(once).toBeGreaterThan(5);
    until(w, () => { for (const o of b.boss!.buoys) expect(w.zone!.map.solidAt(o.x, o.y)).toBe(false); return b.state !== 'active'; });
    expect(lost()).toBeGreaterThan(once * 1.5);
  });

  it("s'emmêle avec trois bouées, et rate celui qui se met de côté", () => {
    const { w, b, lost } = casting('trois_bouees');
    const mid = b.boss!.lanes[1]! + 0.75 / 2;
    Object.assign(w.hero, { x: b.x + Math.cos(mid) * 300, y: b.y + Math.sin(mid) * 300 });
    until(w, () => b.state === 'stagger');
    expect(saw(w, 'tangled')).toBe(true);
    expect(lost()).toBe(0);
  });

  it('aspire vers le tourbillon, dont on sort en courant ou en roulant', () => {
    const still = casting('tourbillon'), z = still.w.hazards.find((q) => q.pull)!, far = Math.hypot(still.w.hero.x - z.x, still.w.hero.y - z.y);
    until(still.w, () => !still.w.hazards.some((q) => q.pull));
    expect(Math.hypot(still.w.hero.x - z.x, still.w.hero.y - z.y)).toBeLessThan(far - 60);
    expect(still.lost()).toBeGreaterThan(10);
    for (let seed = 1; seed <= 25; seed++) for (const name of ['tourbillon', 'tourbillons']) {
      const { w, lost } = casting(name, undefined, seed);
      for (let i = 0; i < 4 / STEP && w.hazards.some((q) => q.pull); i++) {
        // S'éloigne de tous les courants à la fois.
        let mx = 0, my = 0;
        for (const q of w.hazards) { const dx = w.hero.x - q.x, dy = w.hero.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < q.radius + 40) { mx += dx / d; my += dy / d; } }
        w.step({ ...IDLE, moveX: mx, moveY: my });
      }
      expect(lost(), `${name} ${seed}`).toBe(0);
    }
  });

  it('plonge en bombe : éclabousse en couronne, et se cogne à un rocher', () => {
    const open = casting('bombes');
    until(open.w, () => saw(open.w, 'emerge'), {}, 6);
    expect(open.w.projectiles.filter((p) => p.active && p.owner === 'enemy').length).toBe(8);
    const { w, b } = casting('bombe', (w) => { const o = w.obstacles[0]!; Object.assign(w.hero, { x: o.x + o.r + 18, y: o.y }); });
    until(w, () => b.state === 'stagger', {}, 6);
    expect(saw(w, 'crash')).toBe(true);
  });

  it('ne demande jamais de rester immobile dans un courant', () => {
    const { w, b } = casting('trois_bouees');
    w.invincible = true;
    Object.assign(b.boss!, { phase: 2 });
    b.life = 1;
    b.def = { ...b.def, life: 1e9 };
    for (let i = 0; i < 90 / STEP; i++) { w.step(IDLE); expect(w.hazards.some((z) => z.still) && w.hazards.some((z) => z.pull || !z.still)).toBe(false); }
  });

  it('laisse son sifflet, qui fige les monstres prêts à frapper', () => {
    const c = new Character(DATA);
    expect(c.createItem(new Rng(2), 18, 'unique', 'plage', 'maurice').unique).toBe('sifflet_maurice');
    expect(c.createItem(new Rng(2), 18, 'unique', 'plage', 'bernard').unique).toBe('coeur_ete');
    expect(WHISTLE.seconds).toBeLessThan(WHISTLE.every / 3);
  });
});
