import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { STEPS, Tutorial } from '../src/core/tutorial';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { T } from '../src/i18n';

function arena(cls = 'briselame'): World {
  const w = new World(DATA, 1, { character: new Character(DATA, cls) });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
function play(t: Tutorial, w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { w.step({ ...IDLE, aimX: 500, ...cmd }); t.step(w, STEP); }
}

describe('conseils', () => {
  it('se suivent : marcher, attaquer, rouler, compétence, classe', () => {
    for (const cls of Object.keys(DATA.heroes)) {
      const w = arena(cls), t = new Tutorial();
      play(t, w, 3);
      expect(t.current?.id).toBe('marcher');
      play(t, w, 3, { moveX: 1 });
      expect(t.current?.id).toBe('attaquer');
      play(t, w, 6, { attack: true });
      expect(t.current?.id).toBe('roulade');
      play(t, w, 0.1, { moveX: 1, roll: true });
      play(t, w, 2.5);
      expect(t.current?.id).toBe('competence');
      const slots: boolean[] = [];
      slots[1] = true;
      w.hero.mana = w.stats.mana; w.hero.fury = 100;
      play(t, w, 0.3, { slots });
      play(t, w, 1.5);
      expect(t.current?.id).toBe('classe');
      play(t, w, 14);
      expect(t.current).toBe(null);
      expect([...t.seen]).toContain(`classe.${cls}`);
    }
  });
  it('un danger proche passe devant, et le conseil interrompu revient', () => {
    const w = arena(), t = new Tutorial();
    w.invincible = true;
    play(t, w, 1);
    w.hazards.push({ x: 100, y: 0, t: 0.8, telegraph: 0.8, radius: 80, inner: 0, damage: 5, type: 'fire' });
    play(t, w, 0.1);
    expect(t.current?.id).toBe('danger');
    play(t, w, 7.5);
    expect(t.current?.id).toBe('marcher');
  });
  it('la fiole se conseille quand la vie baisse', () => {
    const w = arena(), t = new Tutorial();
    w.hero.life = w.stats.life * 0.4;
    play(t, w, 0.1);
    expect(t.current?.id).toBe('fiole');
    play(t, w, 0.1, { lifeFlask: true });
    expect(t.success).not.toBe(null);
  });
  it('chaque situation nouvelle est expliquée, puis plus jamais', () => {
    const cases: [string, (w: World) => void][] = [
      ['elite', (w) => { w.spawn('epouvantail', 300, 0, ['vif']).state = 'approach'; }],
      ['rupture', (w) => { Object.assign(w.spawn('epouvantail', 300, 0, ['vif']), { state: 'broken', t: 3 }); }],
      ['gele', (w) => { const e = w.spawn('epouvantail', 300, 0); e.state = 'stagger'; e.ail.frozen = 2; }],
      ['etat', (w) => { w.hero.chilled = 2; }],
      ['mana', (w) => { w.hero.mana = 0; }],
      ['etabli', (w) => { for (let i = 0; i < 5; i++) w.character.add({ base: 'anneau_jade', type: 'anneau', rarity: 'magic', level: 2, nameSeed: i, implicit: { stat: 'poisonResist', value: 0.1 }, affixes: [] }); }],
      ['voie', (w) => { while (w.character.level < 15) w.character.gainXp(w.character.xpNext); }],
    ];
    const known = ['marcher', 'attaquer', 'roulade', 'competence', 'classe.briselame', 'danger', 'equiper', 'talents'];
    for (const [id, set] of cases) {
      const w = arena(), t = new Tutorial(new Set(known));
      w.invincible = true;
      w.step(IDLE);
      set(w);
      t.step(w, STEP); t.step(w, STEP);
      expect(t.current?.id).toBe(id);
    }
    const w = arena(), t = new Tutorial(new Set([...known, 'etat']));
    w.hero.chilled = 2;
    t.step(w, STEP);
    expect(t.current).toBe(null);
  });
  it('se passent, se revoient, et ne reviennent pas une fois vus', () => {
    let saved = 0;
    const w = arena(), t = new Tutorial(new Set(), () => saved++);
    t.skip(Object.keys(DATA.heroes));
    expect([t.finished, saved]).toEqual([true, 1]);
    play(t, w, 2);
    expect(t.current).toBe(null);
    t.restart();
    play(t, w, 1);
    expect(t.current?.id).toBe('marcher');
    const again = new Tutorial(new Set(['marcher']));
    play(again, w, 1);
    expect(again.current?.id).toBe('attaquer');
  });
  it('chaque conseil a son texte, et chaque classe le sien', () => {
    for (const s of STEPS) if (!s.perClass) expect(T.tutorial.steps[s.id as keyof typeof T.tutorial.steps]).toHaveLength(2);
    for (const cls of Object.keys(DATA.heroes)) expect(T.tutorial.classes[cls as keyof typeof T.tutorial.classes]).toHaveLength(2);
  });
});
