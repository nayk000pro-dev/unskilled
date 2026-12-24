import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { applySave, parseSave, toSave } from '../src/core/save';
import { Tutorial } from '../src/core/tutorial';
import { generateLair } from '../src/core/zone';
import { IDLE, type Commands, type Enemy } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import type { Minor } from '../src/data/schemas';
import { skillWords, T } from '../src/i18n';
import { iconIndex } from '../src/ui/icons';

const BOSSES = DATA.powers.majors.map((m) => m.boss);
const nobody = () => new Character(DATA, 'aventurier');
function arena(c: Character): World {
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  w.stats.critChance = 0;
  return w;
}
const run = (w: World, seconds: number, cmd: Partial<Commands> = {}) => { for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd }); };
const slot = (i: number) => { const s: boolean[] = []; s[i - 1] = true; return s; };
const dummy = (w: World, x: number, y = 0): Enemy => { const e = w.spawn('epouvantail', x, y); e.def = { ...e.def, life: 1e6, armour: 0 }; return Object.assign(e, { life: 1e6, state: 'stagger', t: 99 }); };
const gifted = (...minors: Minor[]) => { const c = nobody(); for (const m of minors) c.adventure!.minors.add(m); c.refresh(); return c; };
const shot = (w: World, x: number, vx: number) => { const e = dummy(w, 400, 300); run(w, 0.02); return { e, fire: () => { const p = w.projectiles.find((q) => !q.active) ?? w.projectiles[0]; return p && Object.assign(p, { active: true, owner: 'enemy', x, y: 0, px: x, py: 0, vx, vy: 0, ttl: 2, radius: 8 }); } }; };

describe('aventurier sans pouvoir', () => {
  it('commence avec une seule attaque et rien d’autre', () => {
    const c = nobody();
    expect(c.loadout).toEqual(['coup', '', '', '', '', '']);
    expect(c.known).toEqual(['coup']);
    const w = arena(c), before = w.hero.mana;
    run(w, 0.5, { slots: [false, true, true, true, true, true] });
    expect(w.hero.attack).toBeNull();
    expect(w.hero.mana).toBeGreaterThanOrEqual(before);
  });
  it('chaque pouvoir a son texte, son indice et son pictogramme', () => {
    for (const m of DATA.powers.majors) {
      expect(T.powers.hints[m.boss as keyof typeof T.powers.hints].length).toBeGreaterThan(20);
      if ('style' in m) expect(T.powers.styles[m.style as keyof typeof T.powers.styles]).toHaveLength(2);
      else { expect(T.skills.list[m.skill as keyof typeof T.skills.list]).toHaveLength(2); expect(iconIndex(m.skill)).toBeGreaterThanOrEqual(0); }
    }
    for (const { id } of DATA.powers.minors) { expect(T.powers.small[id]).toHaveLength(2); expect(iconIndex(id), id).toBeGreaterThanOrEqual(0); }
    for (const id of ['coup', 'aventurier']) expect(iconIndex(id)).toBeGreaterThanOrEqual(0);
    expect(skillWords('derniere_heure', 'faucheuse').join()).not.toMatch(/Fureur/);
  });
  it('les conseils sautent la deuxième compétence, puis expliquent les étincelles', () => {
    const w = arena(nobody()), t = new Tutorial(new Set(['marcher', 'attaquer', 'roulade']));
    for (let i = 0; i < 120; i++) { w.step(IDLE); t.step(w, STEP); }
    expect(t.current?.id).toBe('classe');
    expect(T.tutorial.classes.aventurier).toHaveLength(2);
  });
});

describe('étincelles', () => {
  it('un monstre vaincu en laisse une, une élite huit, et la première jauge apprend la Riposte', () => {
    const c = nobody(), w = new World(DATA, 1, { character: c, zone: generateLair(DATA, 'potager', 5) });
    w.enemies.length = 0;
    for (let i = 0; i < DATA.powers.minors[0]!.cost; i++) { const e = w.spawn('navet', 60, 0); e.life = 1; e.state = 'stagger'; e.t = 9; w.hitEnemy(e, { damage: 50, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 }, 1, 0); }
    expect(c.has('riposte')).toBe(true);
    expect(w.events.filter((e) => e.type === 'lesson')).toHaveLength(1);
    expect(c.adventure!.sparks).toBe(0);
    const before = c.adventure!.sparks, e = w.spawn('navet', 60, 0, ['vif']);
    e.life = 1; w.hitEnemy(e, { damage: 50, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 }, 1, 0); expect(c.adventure!.sparks - before).toBe(DATA.powers.sparks.elite);
  });
  it('visent le pouvoir choisi, et s’arrêtent quand tout est appris', () => {
    const c = nobody();
    c.adventure!.aim = 'reflexe';
    c.gather(DATA.powers.minors.find((m) => m.id === 'reflexe')!.cost);
    expect([...c.adventure!.minors]).toEqual(['reflexe']);
    for (const b of BOSSES) c.claim(b);
    c.gather(1e5);
    expect(c.goal).toBeNull();
    expect(c.adventure!.minors.size).toBe(6);
    expect(c.adventure!.skills.size).toBe(34);
    expect(c.adventure!.sparks).toBe(0);
  });
});

describe('Dons des boss', () => {
  it('chaque boss cède le sien une seule fois', () => {
    const c = nobody();
    for (const b of BOSSES) { expect(c.claim(b)).toBe(true); expect(c.claim(b)).toBe(false); }
    expect(c.adventure!.styles).toEqual(['briselame', 'faucheuse', 'tisse_vent', 'encriere']);
    expect(new Character(DATA, 'briselame').claim('rhubarbe')).toBe(false);
  });
  it('vaincre le boss dans le monde donne son style et une arme pour s’en servir', () => {
    const c = nobody();
    for (const [boss, region, level] of [['rhubarbe', 'potager', 3], ['taupin', 'potager', 6], ['atchoum', 'neiges', 9], ['odile', 'neiges', 12]] as const) {
      const w = new World(DATA, 5, { character: c, zone: generateLair(DATA, region, 5, level), level }), e = w.boss!;
      e.boss!.phase = 2;
      e.life = 1; e.state = 'stagger'; e.t = 9;
      w.events.length = 0;
      w.hitEnemy(e, { damage: 1e5, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 }, 1, 0);
      expect(w.events.some((q) => q.type === 'major' && q.boss === boss), boss).toBe(true);
      const m = DATA.powers.majors.find((q) => q.boss === boss)!;
      if (!('style' in m)) throw new Error(boss);
      expect(w.wear(m.style, true)).toBe(true);
      expect(DATA.bases[c.equipment.arme!.base]!.class).toBe(m.style);
      expect(c.loadout.slice(0, m.gift.length)).toEqual(m.gift);
    }
  });
  it('chaque style retrouve ses touches, ses talents et ses armes', () => {
    const c = nobody();
    c.claim('rhubarbe'); c.claim('atchoum'); c.wear('briselame');
    while (c.level < 6) c.gainXp(c.xpNext - c.xp);
    const first = [...c.tree.get(c.start)!.links][0]!;
    c.take(first);
    c.assign(1, 'ruade');
    const bar = [...c.loadout], spent = [...c.passives];
    expect(spent).toHaveLength(1);
    c.wear('tisse_vent');
    expect(c.passives.size).toBe(0);
    expect(c.loadout[0]).toBe('tir_vif');
    c.wear('briselame');
    expect([...c.loadout]).toEqual(bar);
    expect([...c.passives]).toEqual(spent);
  });
  it('on ne change pas de style en plein combat', () => {
    const c = nobody(); c.claim('rhubarbe');
    const w = arena(c); dummy(w, 100);
    expect(w.wear('briselame')).toBe(false);
    w.enemies.length = 0;
    expect(w.wear('briselame')).toBe(true);
  });
  it('la première touche ne se vide jamais', () => {
    const c = nobody(); c.claim('rhubarbe'); c.wear('briselame');
    c.assign(4, 'taillade');
    expect(c.loadout[0]).not.toBe('');
  });
});

describe('sauvegarde', () => {
  it('garde styles, compétences, petits pouvoirs, étincelles et armes rangées', () => {
    const c = nobody(), w = arena(c);
    for (const b of ['rhubarbe', 'taupin', 'bernard']) { c.claim(b); }
    c.arm('faucheuse', w.lootRng, 5);
    c.wear('faucheuse'); c.gather(100); c.adventure!.aim = 'pas_encore';
    const text = JSON.stringify(toSave(c, { stage: 5, filter: 'normal' })), d = nobody();
    applySave(parseSave(text)!, d, DATA);
    expect(d.hero.id).toBe('faucheuse');
    expect(JSON.stringify(toSave(d, { stage: 5, filter: 'normal' }))).toBe(text);
  });
  it('les anciennes parties gardent toutes leurs compétences', () => {
    for (const cls of Object.keys(DATA.heroes)) {
      const c = new Character(DATA, cls), s = toSave(c, { stage: 3, filter: 'normal' });
      expect(s.character).not.toHaveProperty('adventure');
      const d = new Character(DATA, cls);
      applySave(parseSave(JSON.stringify(s))!, d, DATA);
      expect(d.known).toEqual(DATA.heroes[cls]!.skills);
      expect(d.adventure).toBeNull();
    }
  });
});

describe('petits pouvoirs', () => {
  it('Riposte : le coup qui suit une roulade frappe tout autour', () => {
    const hit = (c: Character) => { const w = arena(c); run(w, 0.02, { roll: true, moveX: 1 }); run(w, 0.6); const e = dummy(w, w.hero.x - 90, w.hero.y); run(w, 0.3, { attack: true }); return 1e6 - e.life; };
    expect(hit(nobody())).toBe(0);
    expect(hit(gifted('riposte'))).toBeGreaterThan(0);
  });
  it('Jeu de Quilles : l’ennemi projeté renverse son voisin', () => {
    const w = arena(gifted('quilles')), a = dummy(w, 70), b = dummy(w, 170);
    a.def = { ...a.def, weight: 1 };
    run(w, 1.4, { attack: true });
    expect(1e6 - b.life).toBeGreaterThan(0);
  });
  it('Dans la Foulée : un ennemi vaincu rend la roulade', () => {
    for (const c of [nobody(), gifted('foulee')]) {
      const w = arena(c), e = w.spawn('navet', 60, 0);
      w.hero.rollCooldown = 0.7; e.life = 1; e.state = 'stagger'; e.t = 9;
      w.hitEnemy(e, { damage: 50, knockback: 0, stagger: 0, fury: 0, hitstopMs: 0 }, 1, 0);
      expect(w.hero.rollCooldown).toBe(c.has('foulee') ? 0 : 0.7);
    }
  });
  it('Pas Encore : sauve une fois par zone, pas deux', () => {
    const w = arena(gifted('pas_encore'));
    const fatal = () => { w.hero.invulnerable = 0; w.hero.life = 1; w.hero.barrier = 0; w.hurt(900, 'physical'); };
    fatal();
    expect(w.hero.dead).toBe(false);
    expect(w.hero.life).toBeGreaterThan(10);
    fatal();
    expect(w.hero.dead).toBe(true);
  });
  it('Retour à l’Envoyeur : le tir repart et blesse', () => {
    const w = arena(gifted('renvoi')), { fire } = shot(w, 90, -200), p = fire();
    if (!p) return expect(w.projectiles.length).toBe(0);
    run(w, 0.1, { attack: true });
    expect(p.owner).toBe('hero');
    expect(p.vx).toBeGreaterThan(0);
  });
});

describe('Carapace et Sifflet', () => {
  const ready = (boss: string) => { const c = nobody(); c.claim('rhubarbe'); c.wear('briselame'); c.claim(boss); const w = arena(c); w.hero.mana = w.stats.mana; return w; };
  it('la Carapace encaisse tout, puis éclate plus fort', () => {
    const blast = (hits: number) => {
      const w = ready('bernard'), at = w.character.loadout.indexOf('carapace'), e = dummy(w, 100), life = w.hero.life;
      run(w, 0.1, { slots: slot(at) });
      for (let i = 0; i < hits; i++) w.hurt(40, 'physical');
      run(w, 1.6);
      expect(w.hero.life).toBeGreaterThanOrEqual(life);
      return 1e6 - e.life;
    };
    expect(blast(3)).toBeGreaterThan(blast(0) * 1.5);
  });
  it('le Sifflet arrête tout le monde', () => {
    const w = ready('maurice'), e = w.spawn('navet', 200, 0);
    run(w, 0.4, { slots: slot(w.character.loadout.indexOf('sifflet')) });
    expect(e.state).toBe('stagger');
    expect(e.t).toBeGreaterThan(1.5);
  });
});
