import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { applySave, parseSave, toSave } from '../src/core/save';
import { SHADE } from '../src/core/shadow';
import { IDLE, type Commands, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { speakAs, T } from '../src/i18n';
import { playZone } from './bot';

function reaper(level = 1, voie?: string): Character {
  const c = new Character(DATA, 'faucheuse');
  while (c.level < level) c.gainXp(c.xpNext - c.xp);
  if (voie) { c.specialization = voie; c.refresh(); }
  return c;
}
function arena(c: Character, skill = 'fauchage'): World {
  c.assign(0, skill);
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  w.hero.fury = 100;
  w.stats.critChance = 0;
  return w;
}
const run = (w: World, seconds: number, cmd: Partial<Commands> = {}) => { for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd }); };
const press = (w: World, cmd: Partial<Commands> = {}) => { w.step({ ...IDLE, attack: true, aimX: 500, ...cmd }); w.step({ ...IDLE, aimX: 500, ...cmd }); };
const dummy = (w: World, x: number, y = 0): Enemy => { const e = w.spawn('epouvantail', x, y); e.def = { ...e.def, life: 1e6, armour: 0, weight: 1e9 }; return Object.assign(e, { life: 1e6, state: 'stagger', t: 99 }); };
const lost = (e: Enemy) => 1e6 - e.life;

describe('Faucheuse', () => {
  it('a ses 8 compétences, nommées, deux voies et son départ', () => {
    const c = reaper();
    expect(new Set(c.hero.skills).size).toBe(8);
    for (const id of c.hero.skills) expect(T.skills.list[id as keyof typeof T.skills.list], id).toHaveLength(2);
    expect(c.paths).toEqual(['fossoyeuse', 'noctambule']);
    expect(c.start).toBe('depart-faucheuse');
  });
  it('nomme sa ressource Effroi, sans abîmer les autres classes', () => {
    speakAs('faucheuse');
    expect(T.fury).toBe('Effroi');
    expect(T.denied.fury).toBe("Pas assez d'Effroi");
    expect(JSON.stringify([T.stats, T.supports, T.items.uniques.ceinture_glouton, T.passives.keystones])).not.toMatch(/Fureur|Élan|(la|de|La) Effroi/);
    speakAs('briselame');
    expect(T.fury).toBe('Fureur');
  });
  it('frappe plus fort du bout de la lame, et seulement là pose une ombre', () => {
    const far = arena(reaper()), near = arena(reaper()), a = dummy(far, 120), b = dummy(near, 40);
    press(far); run(far, 0.4); press(near); run(near, 0.4);
    expect(a.shade?.n).toBe(1);
    expect(b.shade).toBeUndefined();
    expect(lost(a)).toBeGreaterThan(lost(b) * 1.1);
  });
  it('les ombres s’effacent avec le temps, trois au plus', () => {
    const w = arena(reaper()), e = dummy(w, 120);
    run(w, 5, { attack: true });
    expect(e.shade?.n).toBe(SHADE.max);
    run(w, SHADE.seconds + 0.5);
    expect(e.shade).toBeUndefined();
  });
  it('la Récolte refuse de partir sans ombre, puis les prend toutes et soigne', () => {
    const w = arena(reaper(), 'recolte'), e = dummy(w, 200), one = dummy(w, -200);
    press(w);
    expect(w.hero.attack).toBeNull();
    expect(w.hero.fury).toBeGreaterThan(95);
    expect(w.events.some((x) => x.type === 'denied' && x.reason === 'shade')).toBe(true);
    e.shade = { n: 3, t: 9 }; one.shade = { n: 1, t: 9 };
    w.hero.life = 20;
    press(w); run(w, 0.4);
    expect([e.shade, one.shade]).toEqual([undefined, undefined]);
    expect(lost(e)).toBeGreaterThan(lost(one) * 2.2);
    expect(w.hero.life).toBeGreaterThan(23);
  });
  it('la Main ramène l’ennemi au bout de la lame, sauf un boss', () => {
    const w = arena(reaper(), 'main_ombre'), e = dummy(w, 240), boss = w.spawnBoss('taupin', 230, 60);
    boss.state = 'stagger'; boss.t = 99;
    press(w); run(w, 0.6);
    expect(Math.hypot(e.x, e.y)).toBeGreaterThan(75);
    expect(Math.hypot(e.x, e.y)).toBeLessThan(140);
    expect(boss.x).toBeGreaterThan(200);
    expect(e.shade?.n).toBe(1);
  });
  it('Faux Volante touche à l’aller et au retour, puis revient', () => {
    const w = arena(reaper(), 'faux_volante'), e = dummy(w, 180);
    press(w); run(w, 2);
    expect(w.events.filter((x) => x.type === 'hit')).toHaveLength(2);
    expect(e.shade?.n).toBe(1);
    expect(w.shadow.scythes).toHaveLength(0);
  });
  it('Pas de l’Ombre laisse un double qui fauche derrière elle', () => {
    const w = arena(reaper(), 'pas_ombre'), e = dummy(w, 80);
    press(w); run(w, 0.3);
    expect(w.hero.x).toBeLessThan(-180);
    expect(lost(e)).toBe(0);
    run(w, 0.5);
    expect(lost(e)).toBeGreaterThan(0);
    expect(e.shade?.n).toBe(1);
  });
  it('la Ronde épargne ce qui est collé à elle', () => {
    const w = arena(reaper(), 'ronde'), close = dummy(w, 10), ring = dummy(w, 120);
    press(w); run(w, 2);
    expect(lost(close)).toBe(0);
    expect(lost(ring)).toBeGreaterThan(0);
  });
  it('le Voile ralentit et marque', () => {
    const w = arena(reaper(), 'voile'), e = dummy(w, 150);
    press(w, { aimX: 150 }); run(w, 1.5, { aimX: 150 });
    expect(w.grip(e)).toBeCloseTo(0.55);
    expect(e.shade?.n).toBe(2);
  });
  it('Fossoyeuse : une âme libérée saute au suivant, et six ombres récoltées comptent double', () => {
    const w = arena(reaper(20, 'fossoyeuse')), a = w.spawn('navet', 120, 0), b = dummy(w, 300);
    Object.assign(a, { life: 1, state: 'stagger', t: 9, shade: { n: 1, t: 9 } });
    press(w); run(w, 1);
    expect(b.shade?.n).toBe(1);
    const r = arena(reaper(20, 'fossoyeuse'), 'recolte');
    for (const y of [-60, 60]) dummy(r, 120, y).shade = { n: 3, t: 9 };
    press(r); run(r, 1);
    expect(r.events.filter((x) => x.type === 'reap')).toHaveLength(4);
  });
  it('Noctambule : l’ombre répète le Fauchage et la Faux Volante', () => {
    const hits = (c: Character, skill: string) => { const w = arena(c, skill); dummy(w, 120); press(w); run(w, 2.5); return w.events.filter((x) => x.type === 'hit').length; };
    expect(hits(reaper(20), 'fauchage')).toBe(1);
    expect(hits(reaper(20, 'noctambule'), 'fauchage')).toBe(2);
    expect(hits(reaper(20), 'faux_volante')).toBe(2);
    expect(hits(reaper(20, 'noctambule'), 'faux_volante')).toBe(4);
  });
  it('mourir efface faux, doubles et ronde', () => {
    const w = arena(reaper(), 'faux_volante');
    press(w); run(w, 0.3);
    expect(w.shadow.scythes).toHaveLength(1);
    w.respawn();
    expect(w.shadow).toEqual({ scythes: [], doubles: [], souls: [], grabs: [], dance: null });
  });
  it('se sauvegarde et se relit', () => {
    const c = reaper(20, 'noctambule');
    c.assign(0, 'derniere_heure');
    const save = parseSave(JSON.stringify(toSave(c, { stage: 3, filter: 'normal' })))!, d = new Character(DATA, save.character.class);
    applySave(save, d, DATA);
    expect([d.hero.id, d.specialization, d.loadout[0]]).toEqual(['faucheuse', 'noctambule', 'derniere_heure']);
  });
  it('finit une zone avec le joueur automatique', () => {
    const r = playZone(5, 1, reaper());
    expect(r.finished).toBe(true);
    expect(r.deaths).toBeLessThanOrEqual(1);
  }, 20000);
});
