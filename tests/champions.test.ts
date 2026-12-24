import { describe, expect, it } from 'vitest';
import { BOMB } from '../src/core/champions';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { DATA } from '../src/data';

const act = (id: string) => DATA.elites.modifiers[id]!.act as never as Record<string, number>;
const arena = () => { const w = new World(DATA, 5, { level: 4 }); w.autoWaves = false; w.obstacles.length = 0; for (const e of w.enemies) e.alive = false; w.hero.x = w.hero.y = w.hero.px = w.hero.py = 0; return w; };
const elite = (w: World, mods: string[], x = 200, kind = 'navet') => { const e = w.spawn(kind, x, 0, mods); e.pulse = 0.05; e.cooldown = 99; e.state = 'approach'; return e; };
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(IDLE); each?.(); } };
const hit = (heavy: boolean) => ({ damage: 1, knockback: 0, hitstopMs: heavy ? 60 : 0, stagger: 0, fury: 0 });
const hurts = (w: World) => w.events.filter((e) => e.type === 'hurt').length;

describe('styles des élites', () => {
  it('chaque pouvoir a sa manœuvre, toutes différentes', () => {
    const kinds = Object.values(DATA.elites.modifiers).map((m) => m.act?.kind);
    expect(kinds).not.toContain(undefined);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
  it('rapidité : trajet annoncé, puis à bout de souffle, et son attaque lui revient', () => {
    const w = arena(), e = elite(w, ['vif']), main = e.def.attack;
    run(w, 0.2);
    expect([e.state, e.elite!.dash!.path.length]).toEqual(['windup', act('vif').legs]);
    run(w, act('vif').telegraph! - 0.4);
    expect(hurts(w)).toBe(0);
    let tired = false;
    run(w, 2.5, () => { tired ||= e.state === 'recover' && !!e.dazed; });
    expect([tired, e.def.attack]).toEqual([true, main]);
    expect(hurts(w)).toBeGreaterThan(0);
  });
  it('rapidité : assommée en pleine course, elle retrouve son attaque', () => {
    const w = arena(), e = elite(w, ['vif']), main = e.def.attack;
    run(w, 0.3);
    e.state = 'broken'; e.t = 1;
    run(w, 0.1);
    expect([e.elite!.dash, e.def.attack]).toEqual([undefined, main]);
  });
  it('rapidité : coincée en route, elle s\'arrête quand même', () => {
    const w = arena(), e = elite(w, ['vif']);
    w.invincible = true;
    run(w, act('vif').telegraph! + 0.2);
    run(w, 3, () => { if (e.elite!.dash) { e.x = 150; e.y = 0; } });
    expect(e.elite!.dash).toBeUndefined();
  });
  it('cuirasse : trois coups lourds la mettent en rupture, et ses plaques repoussent', () => {
    const w = arena(), e = elite(w, ['cuirasse'], 60, 'epouvantail');
    e.life = e.def.life = 1e6; e.elite!.ruptureMax = 1e6;
    w.step(IDLE);
    for (let i = 0; i < 3; i++) { expect(e.state).not.toBe('broken'); w.strike(60, 0, 40, hit(true), new Set(), 0, Math.PI); }
    expect([e.state, e.elite!.plates]).toEqual(['broken', 0]);
    w.invincible = true;
    run(w, act('cuirasse').every! + DATA.elites.ruptureSeconds + 0.5);
    expect(e.elite!.plates).toBe(act('cuirasse').count);
  });
  it('cuirasse : ses plaques arrêtent une part des dégâts', () => {
    const w = arena(), loss = (bare: boolean) => { const e = elite(w, ['cuirasse'], 60, 'epouvantail'); e.life = e.def.life = 1e6; if (bare) e.elite!.plates = 0; w.step(IDLE); w.strike(60, 0, 40, { ...hit(false), damage: 100 }, new Set(), 0, Math.PI); const lost = 1e6 - e.life; e.alive = false; return lost; };
    const [shut, open] = [loss(false), loss(true)];
    expect(shut).toBeGreaterThan(0);
    expect(shut).toBeLessThan(open * 0.75);
  });
  it('explosion : une bombe laissée là blesse le héros', () => {
    const w = arena(); elite(w, ['explosif'], 120);
    run(w, 0.1);
    expect(w.bombs).toHaveLength(act('explosif').count!);
    w.bombs.length = 1; Object.assign(w.bombs[0]!, { toX: 20, toY: 0 });
    run(w, act('explosif').telegraph! + BOMB.air + 0.1);
    expect([w.bombs.length, hurts(w)]).toEqual([0, 1]);
  });
  it('explosion : renvoyée, elle épargne le héros et blesse les monstres', () => {
    const w = arena(), e = elite(w, ['explosif'], 260), pal = w.spawn('courge', 170, 0);
    pal.cooldown = 99; pal.state = 'approach';
    run(w, 0.1);
    w.bombs.length = 1; Object.assign(w.bombs[0]!, { x: 40, y: 0, toX: 40, toY: 0, air: 0 });
    const life = pal.life;
    w.strike(0, 0, 60, hit(true), new Set(), 0, Math.PI);
    expect(w.bombs[0]!.sent).toBe(true);
    run(w, 0.6);
    expect(w.bombs).toHaveLength(0);
    expect(pal.life).toBeLessThan(life - pal.def.life * 0.3);
    expect([hurts(w), e.alive]).toEqual([0, true]);
  });
  it('givre : dehors puis contre elle, on ne prend rien ; immobile, on est touché', () => {
    for (const smart of [true, false]) {
      const w = arena(), e = elite(w, ['givrant'], 60), g = act('givrant'), h = w.hero;
      e.def = { ...e.def, speed: 0 };
      run(w, 0.1);
      const [disc, ring] = w.hazards;
      expect(ring!.t - disc!.t).toBeCloseTo(g.gap!);
      if (smart) { h.x = disc!.x - g.radius! - 20; run(w, g.telegraph! + 0.05); h.x = disc!.x - 60; }
      run(w, g.telegraph! + g.gap!);
      expect(hurts(w) > 0).toBe(!smart);
    }
  });
  it('orage : un fil jusqu\'à chaque voisin, lâché quand il est vaincu ; seule, elle appelle la foudre', () => {
    const w = arena(), e = elite(w, ['orageux'], 250), pal = w.spawn('navet', 250, 120);
    pal.cooldown = 99; pal.state = 'approach';
    run(w, 0.1);
    expect(w.hazards.filter((z) => z.arc?.from === e && z.arc.to === pal)).toHaveLength(1);
    pal.alive = false;
    run(w, 0.05);
    expect(w.hazards.filter((z) => z.arc)).toHaveLength(0);
    const o = arena(); elite(o, ['orageux'], 250);
    run(o, 0.1);
    expect(o.hazards.length).toBeGreaterThan(0);
  });
  it('poison : elle court en semant des flaques derrière elle', () => {
    const w = arena(), e = elite(w, ['toxique'], 300);
    let most = 0;
    w.invincible = true;
    run(w, act('toxique').seconds!, () => { most = Math.max(most, w.hazards.length); });
    expect(most).toBeGreaterThan(3);
    run(w, act('toxique').telegraph! + 0.5);
    expect([e.elite!.trail, w.hazards.length]).toEqual([undefined, 0]);
  });
  it('deux pouvoirs alternent', () => {
    const w = arena(), e = elite(w, ['givrant', 'toxique'], 250);
    w.invincible = true;
    run(w, 0.1);
    expect([w.hazards.length, e.elite!.trail]).toEqual([2, undefined]);
    e.pulse = 0;
    run(w, 0.05);
    expect(e.elite!.trail).toBeDefined();
  });
  it('une élite endormie ou un héros à terre : rien ne part', () => {
    const w = arena(), e = elite(w, ['explosif'], 200);
    w.hero.dead = true;
    run(w, 1);
    expect(w.bombs).toHaveLength(0);
    expect(e.alive).toBe(true);
  });
});
