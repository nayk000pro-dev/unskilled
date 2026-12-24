import { describe, expect, it } from 'vitest';
import { challengeOf, lend, mondayOf, replay, Run, TRIAL, weekOf } from '../src/core/challenge';
import { IDLE, type Commands } from '../src/core/types';
import { DATA } from '../src/data';
import { Records } from '../src/game/records';

/** Joueur sommaire : il avance vers l'ennemi ou la sortie, frappe et roule de temps en temps. */
function play(run: Run, seconds = 400): Run {
  for (let i = 0; i < seconds * 60 && !run.over; i++) {
    if (run.state === 'passage') run.next();
    const w = run.world, h = w.hero, zone = w.zone!;
    const foe = w.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0], goal = foe ?? zone.exit;
    const far = Math.hypot(goal.x - h.x, goal.y - h.y), seen = zone.map.clear(h.x, h.y, goal.x, goal.y, 14);
    zone.map.flowTo(goal.x, goal.y);
    const to = seen ? goal : zone.map.next(h.x, h.y) ?? goal, d = Math.hypot(to.x - h.x, to.y - h.y) || 1;
    const reach = run.character.hero.id === 'tisse_vent' || run.character.hero.id === 'encriere' ? 220 : 70;
    const cmd: Commands = { ...IDLE, aimX: goal.x, aimY: goal.y, moveX: foe && seen && far < reach ? 0 : (to.x - h.x) / d, moveY: foe && seen && far < reach ? 0 : (to.y - h.y) / d,
      attack: !!foe && seen && far < reach + 40, slots: [i % 50 === 0, i % 70 === 0, i % 90 === 0, i % 110 === 0, false], roll: i % 75 === 0, lifeFlask: h.life < w.stats.life / 2 && i % 20 === 0, manaFlask: h.mana < 15 && i % 20 === 0 };
    run.step(cmd);
    w.events.length = 0;
  }
  return run;
}

const WEEKS = Array.from({ length: 24 }, (_, i) => 2970 + i);

describe('défi de la semaine', () => {
  it('change le lundi à minuit, heure universelle', () => {
    const monday = Date.UTC(2026, 11, 21);
    expect(new Date(monday).getUTCDay()).toBe(1);
    expect(mondayOf(weekOf(monday))).toBe(monday);
    expect(weekOf(monday - 1)).toBe(weekOf(monday) - 1);
    expect(weekOf(monday + 7 * 86_400_000 - 1)).toBe(weekOf(monday));
  });
  it('fait passer chaque style devant chaque boss', () => {
    const seen = new Set(WEEKS.map((w) => { const c = challengeOf(DATA, w); return `${c.style} ${c.boss}`; }));
    expect(seen.size).toBe(24);
  });
  it('prête à tous le même héros complet, sans point en attente', () => {
    for (const w of WEEKS) {
      const c = challengeOf(DATA, w), a = lend(DATA, c), b = lend(DATA, c);
      expect([a.hero.id, a.level, a.points]).toEqual([c.style, TRIAL.level, 0]);
      expect(Object.keys(a.equipment)).toHaveLength(10);
      expect(a.equipment).toEqual(b.equipment);
      expect([...a.passives]).toEqual([...b.passives]);
    }
  });
  it('enchaîne trois salles gardées puis le bon boss, sans coffre ni événement', () => {
    for (const w of WEEKS) {
      const run = new Run(DATA, challengeOf(DATA, w)), z = run.world.zone!;
      expect(z.rooms.map((r) => r.kind)).toEqual(['start', 'normal', 'normal', 'exit']);
      for (const r of z.rooms.slice(1)) expect(z.spawns.some((s) => Math.floor(s.x / z.roomSize) === r.gx && Math.floor(s.y / z.roomSize) === r.gy)).toBe(true);
      expect([z.chests.length, z.altar, z.secrets, z.treasure, z.golden]).toEqual([0, undefined, undefined, undefined, undefined]);
      run.state = 'passage';
      run.next();
      expect(run.world.boss!.kind).toBe(run.challenge.boss);
    }
  });
  it('se rejoue à l’identique, sans butin ni expérience', () => {
    for (const w of WEEKS.slice(0, 6)) {
      const run = play(new Run(DATA, challengeOf(DATA, w)), 60), again = replay(DATA, run.challenge, run.tape);
      expect(run.tape.length).toBeGreaterThan(300);
      expect([again.state, again.score, again.time, again.world.hero.x]).toEqual([run.state, run.score, run.time, run.world.hero.x]);
      expect([run.character.level, run.character.xp, run.character.bag.filter(Boolean).length, run.world.items.length]).toEqual([TRIAL.level, 0, 0, 0]);
    }
  });
  it('compte le temps seulement après une victoire et limite les esquives', () => {
    const run = new Run(DATA, challengeOf(DATA, WEEKS[0]!));
    run.world.dodges = 500;
    expect(run.score).toMatchObject({ dodges: TRIAL.dodge * TRIAL.dodges, time: 0, boss: 0 });
    run.state = 'passage';
    run.next();
    const boss = run.world.boss!;
    boss.life = boss.def.life / 2;
    expect(run.score).toMatchObject({ boss: TRIAL.boss / 2, time: 0 });
    run.state = 'won';
    expect(run.score).toMatchObject({ boss: TRIAL.boss, time: TRIAL.time });
  });
  it('fige le score à la mort du héros', () => {
    const run = new Run(DATA, challengeOf(DATA, WEEKS[0]!));
    run.state = 'passage';
    run.next();
    const { hero, boss } = run.world;
    hero.life = 1;
    const hurt = run.world.step.bind(run.world);
    run.world.step = (cmd) => { hurt(cmd); run.world.hurt(9999, 'physical'); };
    run.step(IDLE);
    const { total } = run.score;
    boss!.life = 1;
    expect([run.state, run.score.total]).toEqual(['lost', total]);
  });
  it('compte une esquive par roulade', () => {
    const w = new Run(DATA, challengeOf(DATA, WEEKS[0]!)).world;
    w.step({ ...IDLE, roll: true, aimX: w.hero.x + 100, aimY: w.hero.y });
    w.hurt(10, 'physical'); w.hurt(10, 'physical');
    expect([w.dodges, w.hero.life]).toEqual([1, w.stats.life]);
  });
});

describe('records du défi', () => {
  it('garde le meilleur score de la semaine et toutes les tentatives', () => {
    const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
    const r = new Records(store);
    expect(r.add(10, { score: 500, seconds: 90, won: false })).toBe(true);
    expect(r.add(10, { score: 400, seconds: 50, won: true })).toBe(false);
    r.add(9, { score: 1, seconds: 1, won: false });
    const again = new Records(store);
    expect(again.of(10)).toEqual({ score: 500, seconds: 90, won: false, tries: 2 });
    expect(again.before(10).map(([w]) => w)).toEqual([9]);
    m.set('unskilled.defi', '{abîmé');
    expect(new Records(store).of(10)).toBeNull();
  });
});
