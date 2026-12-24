import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { BEACH_TALKS, Life, SNOW_TALKS, TALKS } from '../src/core/life';
import { accept, additions, advance, claim, folkOf, giveUp, gifts, hide, opens, settled, standing } from '../src/core/quests';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE } from '../src/core/types';
import { generateVillage, neighbour } from '../src/core/village';
import { STEP, World } from '../src/core/world';
import { generateLair, generateZone } from '../src/core/zone';
import { DATA } from '../src/data';
import { T } from '../src/i18n';
import { goalText, rewardText, sayText } from '../src/i18n/village';

const folk = folkOf(DATA), tale = (who: string) => DATA.quests.folk[who]!.length;
const grown = (): Character => {
  const c = new Character(DATA);
  Object.assign(c.village.levels, { forge: 3, jardin: 3, tour: 3 });
  c.village.best = 8;
  c.refresh();
  return c;
};
/** Termine la quête en cours ou proposée d'un villageois. */
function finish(c: Character, who: string): void {
  if (standing(DATA, c, who).state === 'offer') expect(accept(DATA, c, who)).toBe(true);
  const s = standing(DATA, c, who);
  if (s.state === 'rest') throw new Error('rien à faire');
  for (let i = s.n; i < s.task.count; i++) advance(DATA, c, s.task.goal, s.task.what);
  expect(standing(DATA, c, who).state).toBe('ready');
  expect(claim(DATA, c, who, new Rng(1))).not.toBeNull();
}

describe('quêtes', () => {
  it('chaque villageois paie chacune, et son dernier cadeau dure', () => {
    const c = grown();
    for (const who of folk) {
      const stats = { ...c.stats };
      for (let k = 0; k < tale(who); k++) {
        const before = { ...c.materials }, seeds = c.seeds;
        const s = standing(DATA, c, who);
        expect(s.state).toBe('offer');
        finish(c, who);
        expect(c.seeds).toBeGreaterThan(seeds);
        expect(Object.values(c.materials).reduce((a, b) => a + b)).toBeGreaterThan(Object.values(before).reduce((a, b) => a + b));
      }
      expect(c.stats).not.toEqual(stats);
      expect(gifts(DATA, c).some((g) => g.who === who)).toBe(true);
    }
    expect(gifts(DATA, c).length).toBe(folk.length);
    expect(additions(DATA, c)).toContain('chat');
  });
  it('puis un service par étape gagnée', () => {
    const c = grown();
    c.village.told.margote = 3;
    const s = standing(DATA, c, 'margote');
    expect(s).toMatchObject({ state: 'offer', favour: true });
    finish(c, 'margote');
    expect(standing(DATA, c, 'margote').state).toBe('rest');
    c.village.best++;
    expect(standing(DATA, c, 'margote').state).toBe('offer');
  });
  it('trois à la fois au plus, et abandonner libère une place', () => {
    const c = grown();
    for (const who of folk.slice(0, 3)) expect(accept(DATA, c, who)).toBe(true);
    expect(accept(DATA, c, folk[3]!)).toBe(false);
    giveUp(c, folk[0]!);
    expect(accept(DATA, c, folk[3]!)).toBe(true);
    expect(claim(DATA, c, folk[1]!, new Rng(1))).toBeNull();
  });
  it('un premier villageois tout de suite, puis un par niveau de maison', () => {
    const c = new Character(DATA);
    expect(settled(DATA, c).length).toBe(3);
    c.village.levels.tour = 2;
    expect(settled(DATA, c).length).toBe(5);
    const all = grown();
    all.village.best = opens(DATA, 'plage');
    expect(settled(DATA, all)).toEqual(folk);
  });
  it('les objets perdus se cachent dans la zone, un par salle, et se ramassent en marchant dessus', () => {
    const c = grown();
    c.village.told.margote = 2;
    accept(DATA, c, 'margote'); accept(DATA, c, 'prune');
    for (let seed = 1; seed <= 30; seed++) {
      const zone = generateZone(DATA, 'potager', seed, 2), finds = hide(DATA, c, zone, new Rng(seed));
      expect(finds.map((f) => f.what)).toEqual(['poussin', 'poussin', 'ballon']);
      expect(new Set(finds.map((f) => f.room)).size).toBe(3);
      zone.map.flowTo(zone.start.x, zone.start.y);
      for (const f of finds) expect(zone.map.next(f.x, f.y)).not.toBeNull();
    }
    const w = new World(DATA, 3, { zone: generateZone(DATA, 'potager', 3, 2), level: 2, character: c });
    w.clearEnemies();
    for (const f of [...w.finds]) { Object.assign(w.hero, { x: f.x + 10, y: f.y }); w.step(IDLE); }
    expect(w.finds.length).toBe(0);
    expect(c.village.quests.map((q) => q.n)).toEqual([2, 1]);
    // La zone suivante ne cache que ce qui manque.
    expect(hide(DATA, c, generateZone(DATA, 'potager', 4, 2), new Rng(4)).map((f) => f.what)).toEqual(['poussin']);
  });
  it('Joséphine arrive avec la route des Neiges, maisons ou pas, et attend à l’entrée', () => {
    const c = new Character(DATA), first = opens(DATA, 'neiges');
    expect(first).toBe(8);
    c.village.best = first - 1;
    expect(settled(DATA, c)).not.toContain('josephine');
    expect(generateVillage(DATA, c).village!.camps).toEqual({});
    c.village.best = first;
    expect(settled(DATA, c)).toEqual([...folk.slice(0, 3), 'josephine']);
    const zone = generateVillage(DATA, c), at = () => new World(DATA, 1, { zone, character: c }).life!.get('josephine')!;
    const far = (p: { x: number; y: number }, a = at()) => Math.hypot(a.x - p.x, a.y - p.y);
    expect(far(zone.start)).toBeLessThan(130);
    const w = new World(DATA, 2, { zone, character: c });
    for (let i = 0; i < 60 * 6; i++) w.step(IDLE);
    expect(far(zone.start, w.life!.get('josephine')!)).toBeLessThan(130);
    accept(DATA, c, 'josephine');
    expect(far(zone.village!.camps.neiges!)).toBeLessThan(130);
  });
  it('Marcel arrive avec la route de la Plage et attend aussi à l’entrée, sans gêner Joséphine', () => {
    const c = grown(), first = opens(DATA, 'plage');
    c.village.best = first - 1;
    expect(settled(DATA, c)).not.toContain('marcel');
    expect(Object.keys(generateVillage(DATA, c).village!.camps)).toEqual(['neiges']);
    c.village.best = first;
    const zone = generateVillage(DATA, c), camps = zone.village!.camps;
    expect(Object.keys(camps).sort()).toEqual(['neiges', 'plage']);
    const w = new World(DATA, 2, { zone, character: c }), far = (p: { x: number; y: number }, a: { x: number; y: number }) => Math.hypot(a.x - p.x, a.y - p.y);
    const poses = new Set<string>();
    for (let i = 0; i < 60 * 20 && !w.life!.fete; i++) { w.step(IDLE); for (const id of ['josephine', 'marcel']) poses.add(w.life!.get(id)!.act); }
    const [jo, ma] = ['josephine', 'marcel'].map((id) => w.life!.get(id)!);
    expect(far(zone.start, ma!)).toBeLessThan(130);
    expect(far(jo!, ma!)).toBeGreaterThan(100);
    expect([poses.has('bronze'), poses.has('grelotte')]).toEqual([true, true]);
    accept(DATA, c, 'marcel');
    expect(far(camps.plage!, new World(DATA, 1, { zone, character: c }).life!.get('marcel')!)).toBeLessThan(130);
  });
  it('les quêtes de Marcel se passent à la Plage', () => {
    const c = grown();
    c.village.best = opens(DATA, 'plage');
    for (const [step, what] of [[0, 'tong'], [2, 'coquillage']] as const) {
      c.village.told.marcel = step;
      accept(DATA, c, 'marcel');
      for (let seed = 1; seed <= 10; seed++) {
        expect(hide(DATA, c, generateZone(DATA, 'neiges', seed, 13), new Rng(seed))).toEqual([]);
        expect(hide(DATA, c, generateZone(DATA, 'plage', seed, 13), new Rng(seed)).map((f) => f.what)).toEqual(step ? [what, what] : [what]);
      }
      giveUp(c, 'marcel');
    }
    c.village.told.marcel = 4;
    accept(DATA, c, 'marcel');
    advance(DATA, c, 'boss', 'bernard');
    expect(standing(DATA, c, 'marcel').state).toBe('active');
    advance(DATA, c, 'boss', 'maurice');
    expect(standing(DATA, c, 'marcel').state).toBe('ready');
  });
  it('ses quêtes se passent aux Neiges, contre le bon boss, et ses services aussi', () => {
    const c = grown();
    accept(DATA, c, 'josephine');
    for (let seed = 1; seed <= 10; seed++) {
      expect(hide(DATA, c, generateZone(DATA, 'potager', seed, 8), new Rng(seed))).toEqual([]);
      expect(hide(DATA, c, generateZone(DATA, 'neiges', seed, 8), new Rng(seed)).map((f) => f.what)).toEqual(['luge']);
    }
    giveUp(c, 'josephine');
    c.village.told.josephine = 4;
    accept(DATA, c, 'josephine');
    for (const boss of ['rhubarbe', 'atchoum'] as const) {
      const region = boss === 'atchoum' ? 'neiges' : 'potager', level = boss === 'atchoum' ? 9 : 3;
      const w = new World(DATA, 1, { zone: generateLair(DATA, region, 1, level), level, character: c });
      w.invincible = true;
      w.boss!.life = 1;
      Object.assign(w.hero, { x: w.boss!.x - 60, y: w.boss!.y });
      for (let i = 0; i < 60 * 60 && w.boss?.alive; i++) { w.boss.life = Math.min(w.boss.life, 1); w.step({ ...IDLE, aimX: w.boss.x, aimY: w.boss.y, moveX: Math.sign(w.boss.x - w.hero.x), moveY: Math.sign(w.boss.y - w.hero.y), attack: true }); }
      expect(standing(DATA, c, 'josephine').state).toBe(boss === 'atchoum' ? 'ready' : 'active');
    }
    c.village.told.josephine = 5; giveUp(c, 'josephine');
    for (c.village.best = 8; c.village.best < 20; c.village.best++) for (const who of folk) {
      c.village.told[who] = tale(who);
      const s = standing(DATA, c, who);
      expect(s.state === 'offer' && s.task.region).toBe(DATA.quests.visitors[who]);
    }
  });
  it('les combats comptent dans les zones, jamais à l’entraînement', () => {
    const c = grown();
    accept(DATA, c, 'anselme');
    c.village.told.celeste = 0;
    accept(DATA, c, 'celeste');
    const fight = (w: World) => { w.autoWaves = false; w.clearEnemies(); const e = w.spawn('navet', w.hero.x + 40, w.hero.y); e.life = 1; e.state = 'approach'; w.invincible = true; for (let i = 0; i < 120 && e.alive; i++) w.step({ ...IDLE, aimX: e.x, aimY: e.y, attack: true }); expect(e.alive).toBe(false); };
    fight(new World(DATA, 1, { character: c }));
    expect(c.village.quests[0]!.n).toBe(0);
    const w = new World(DATA, 1, { zone: generateZone(DATA, 'potager', 1), character: c });
    fight(w);
    expect(c.village.quests[0]!.n).toBe(1);
    Object.assign(w.hero, { x: w.zone!.exit.x, y: w.zone!.exit.y, attack: null });
    w.step(IDLE);
    expect([w.finished, c.village.quests[1]!.n]).toEqual([true, 1]);
    const fallen = new World(DATA, 2, { zone: generateZone(DATA, 'potager', 2), character: c });
    fallen.clearEnemies(); fallen.respawn();
    Object.assign(fallen.hero, { x: fallen.zone!.exit.x, y: fallen.zone!.exit.y });
    fallen.step(IDLE);
    expect([fallen.finished, c.village.quests[1]!.n]).toEqual([true, 1]);
  });
  it('se sauvegardent, et une quête inconnue disparaît', () => {
    const a = grown();
    accept(DATA, a, 'anselme'); advance(DATA, a, 'kill', 'navet');
    Object.assign(a.village.told, { margote: 3 }); a.village.visits = 5; a.village.news = 'boss';
    a.refresh();
    const b = new Character(DATA), text = JSON.stringify(toSave(a, { stage: 8, filter: 'normal' }));
    applySave(parseSave(text)!, b, DATA);
    expect(b.village).toEqual(a.village);
    expect(b.stats).toEqual(a.stats);
    applySave(parseSave(text.replaceAll('anselme', 'inconnu').replace('"n":1', '"n":9'))!, b, DATA);
    expect(b.village.quests).toEqual([]);
  });
});

describe('vie du refuge', () => {
  it('ils se promènent sans traverser murs ni maisons, se parlent, et sursautent', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const c = grown();
      for (const who of folk) c.village.told[who] = tale(who);
      c.village.best = opens(DATA, 'plage');
      const zone = generateVillage(DATA, c), life = new Life(zone, zone.obstacles, DATA, c, new Rng(seed));
      expect(life.actors.length).toBe(folk.length + 2 + 3 + 1 + 5 + 2);
      const w = new World(DATA, seed, { zone, character: c }), said = new Set<string>(), moved = new Set<unknown>();
      const hero = { ...w.hero, x: 0, y: 0 };
      const from = life.actors.map((a) => ({ x: a.x, y: a.y }));
      for (let i = 0; i < 60 * 150; i++) {
        life.step(hero, STEP);
        life.actors.forEach((a, k) => {
          if (a.gone) return;
          if (a.say.startsWith('chat.')) said.add(a.say);
          if (Math.hypot(a.x - from[k]!.x, a.y - from[k]!.y) > 60) moved.add(a);
          if (i % 30 === 0) {
            expect(zone.map.clear(a.x - 1, a.y, a.x + 1, a.y, 4)).toBe(true);
            for (const o of zone.obstacles) if (o.r > 20) expect(Math.hypot(o.x - a.x, o.y - a.y)).toBeGreaterThan(o.r * 0.9);
          }
        });
      }
      expect(moved.size).toBeGreaterThan(8);
      expect(said.size).toBeGreaterThanOrEqual(4);
      for (const s of said) expect(sayText(s)).toBeTruthy();
      const a = life.get('margote')!;
      Object.assign(hero, { x: a.x + 40, y: a.y, roll: w.hero.roll ?? { t: 0, x: 1, y: 0 } });
      life.step(hero, STEP);
      expect(a.hop).toBeGreaterThan(0);
      expect(sayText(a.say)).toBeTruthy();
      // Seule : un autre promeneur peut être encore plus près.
      expect(neighbour(null, a.x + 30, a.y, { actors: [a] } as unknown as Life)).toBe('margote');
    }
  });
  it('dès la première visite : saluts, jeux, occupations et événements', () => {
    const seen = new Set<string>(), acts = new Set<string>(), says = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const c = new Character(DATA);
      c.village.visits = 2;
      const zone = generateVillage(DATA), w = new World(DATA, seed, { zone, character: c }), life = w.life!;
      expect(life.actors.filter((a) => !a.gone).length).toBe(7);
      for (let i = 0; i < 60 * 90; i++) {
        w.step(IDLE);
        if (life.fete) seen.add(life.fete.kind);
        for (const a of life.actors) { if (a.act) acts.add(a.act); if (a.say) says.add(a.say); }
      }
      expect(life.actors.filter((a) => a.met).length).toBeGreaterThanOrEqual(3);
    }
    expect([...seen].sort()).toEqual(['etoiles', 'ronde', 'soupe', 'voleur']);
    for (const act of ['salue', 'balaie', 'arrose', 'graines', 'saute', 'luth', 'danse', 'mange', 'regarde']) expect(acts).toContain(act);
    for (const s of says) expect(sayText(s), s).toBeTruthy();
    for (const topic of ['salut', 'enfant', 'touche', 'chien', 'voleur', 'alerte', 'ronde', 'soupe', 'etoiles']) expect([...says].some((s) => s.startsWith(`${topic}.`)), topic).toBe(true);
  });
  it('chez Joséphine : elle grelotte, il neige, et Glaçon sursaute', () => {
    const acts = new Set<string>(), says = new Set<string>(), fetes = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const c = grown();
      c.village.told.josephine = 5;
      const w = new World(DATA, seed, { zone: generateVillage(DATA, c), character: c }), life = w.life!;
      for (let i = 0; i < 60 * 90; i++) {
        w.step(IDLE);
        if (life.fete) fetes.add(life.fete.kind);
        for (const a of life.actors) { if (a.act) acts.add(a.act); if (a.say) says.add(a.say); }
      }
      const a = life.get('pingouin')!;
      life.fete = null;
      life.step({ ...w.hero, x: a.x + 30, y: a.y, roll: { t: 0, x: 1, y: 0 } as never }, STEP);
      expect(a.say).toMatch(/^pingouin/);
      says.add(a.say);
    }
    expect([acts.has('grelotte'), acts.has('boules'), fetes.has('neige')]).toEqual([true, true, true]);
    for (const s of says) expect(sayText(s), s).toBeTruthy();
  });
  it('chez Marcel : il bronze, le ballon passe à tous et au héros, et Pincette sursaute', () => {
    const acts = new Set<string>(), says = new Set<string>(), fetes = new Set<string>(), to = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const c = grown();
      c.village.best = 20;
      Object.assign(c.village.told, { josephine: 5, marcel: 5 });
      const w = new World(DATA, seed, { zone: generateVillage(DATA, c), character: c }), life = w.life!, well = w.zone!.village!.well;
      for (let i = 0; i < 60 * 90; i++) {
        w.step(IDLE);
        if (life.fete) fetes.add(life.fete.kind);
        for (const a of life.actors) { if (a.act) acts.add(a.act); if (a.say) says.add(a.say); }
      }
      life.start('plage');
      Object.assign(w.hero, { x: well.x + 60, y: well.y + 60 });
      let passes = 0, last = life.ball;
      for (let i = 0; i < 60 * 12.5; i++) { w.step(IDLE); const b = life.ball; if (b && b !== last) { passes++; to.add(b.to?.id ?? 'héros'); } last = b; }
      expect(passes).toBeGreaterThan(5);
      for (let i = 0; i < 60; i++) w.step(IDLE);
      expect(life.ball).toBeNull();
      const a = life.get('crabe')!;
      life.fete = null;
      life.step({ ...w.hero, x: a.x + 30, y: a.y, roll: { t: 0, x: 1, y: 0 } as never }, STEP);
      expect(a.say).toMatch(/^crabe/);
      says.add(a.say);
    }
    expect([acts.has('bronze'), acts.has('ballon'), fetes.has('plage'), fetes.has('neige'), to.has('héros')]).toEqual([true, true, true, true, true]);
    expect(to.size).toBeGreaterThan(6);
    for (const s of says) expect(sayText(s), s).toBeTruthy();
  });
  it('le navet voleur s\'attrape une fois, et rend des épluchures', () => {
    const c = new Character(DATA), w = new World(DATA, 5, { zone: generateVillage(DATA), character: c }), life = w.life!;
    life.start('voleur');
    const a = life.get('voleur')!, had = c.materials.epluchure;
    expect(a.gone).toBe(false);
    Object.assign(w.hero, { x: a.x + 10, y: a.y });
    w.step(IDLE);
    expect(w.events.some((e) => e.type === 'thief' && e.caught)).toBe(true);
    expect([a.gone, life.fete, c.materials.epluchure]).toEqual([true, null, had + DATA.village.life.thief.epluchure!]);
    for (let i = 0; i < 60 * 120; i++) { w.step(IDLE); expect(life.fete?.kind).not.toBe('voleur'); }
  });
  it('tout a son texte', () => {
    for (const who of folk) {
      const p = T.village.people[who as keyof typeof T.village.people];
      expect([p.lines.length, p.asks.length, p.thanks.length]).toEqual([3, tale(who), tale(who)]);
      for (const q of DATA.quests.folk[who]!) {
        expect(goalText(q, 0)).not.toMatch(/undefined|\{|de {2}/);
        expect(rewardText(q)).not.toMatch(/undefined|\{/);
        if (q.goal === 'find') { expect(T.village.finds).toHaveProperty(q.what!); expect(T.village.foundIt).toHaveProperty(q.what!); }
        if (q.adds) expect(T.village.adds).toHaveProperty(q.adds);
      }
    }
    for (const f of DATA.quests.favours) expect(goalText(f, 1)).not.toMatch(/undefined|des {2}|\{/);
    expect(T.village.chats.every((c) => c.length === 4)).toBe(true);
    expect(T.village.chats.length).toBe(TALKS + SNOW_TALKS + BEACH_TALKS);
    for (const p of Object.values(T.village.places)) { expect(Object.keys(p.classes).sort()).toEqual(Object.keys(DATA.forms).sort()); expect(p.talk.length).toBe(6); }
  });
});
