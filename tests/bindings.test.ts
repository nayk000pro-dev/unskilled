import { describe, expect, it } from 'vitest';
import { ACTIONS, Bindings, DEFAULTS } from '../src/game/bindings';

function memory(initial: string | null = null) {
  let value = initial;
  return { getItem: () => value, setItem: (_: string, v: string) => { value = v; } };
}

describe('touches', () => {
  it('conserve le réglage entre deux lancements', () => {
    const store = memory();
    new Bindings(store).assign('roll', 'ShiftLeft');
    expect(new Bindings(store).get('roll')).toBe('ShiftLeft');
  });
  it('échange les touches quand elles sont déjà prises', () => {
    const b = new Bindings();
    b.assign('roll', 'Mouse0');
    expect(b.get('roll')).toBe('Mouse0');
    expect(b.get('attack')).toBe('Space');
  });
  it('refuse les touches réservées', () => {
    const b = new Bindings();
    expect(b.assign('roll', 'Escape')).toBe(false);
    expect(b.get('roll')).toBe('Space');
  });
  it.each([
    ['illisible', '{'],
    ['incomplète', '{"version":1,"codes":{"up":"KeyW"}}'],
    ['sans touches', '{"version":1}'],
    ['en double', JSON.stringify({ version: 1, codes: { ...DEFAULTS, roll: 'KeyW' } })],
    ["d'une autre version", JSON.stringify({ version: 2, codes: { ...DEFAULTS, roll: 'KeyX' } })],
  ])('revient aux touches par défaut si la sauvegarde est %s', (_, raw) => {
    expect(new Bindings(memory(raw)).get('roll')).toBe('Space');
  });
  it('complète un réglage plus ancien sans perdre les choix du joueur', () => {
    const old = { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', attack: 'KeyF', roll: 'Mouse2', lifeFlask: 'Digit1', manaFlask: 'Digit2' };
    const b = new Bindings(memory(JSON.stringify({ version: 1, codes: old })));
    expect(b.get('attack')).toBe('KeyF');
    expect(b.get('skill3')).toBe('KeyQ');
    const all = ACTIONS.map((a) => b.get(a));
    expect(new Set(all).size).toBe(ACTIONS.length);
  });
  it('affiche les lettres du clavier du joueur', () => {
    const b = new Bindings();
    expect(b.moveLabel()).toBe('ZQSD / WASD');
    for (const [code, key] of [['KeyW', 'z'], ['KeyA', 'q'], ['KeyS', 's'], ['KeyD', 'd'], ['Digit1', '&']] as const) b.learn(code, key);
    expect(b.moveLabel()).toBe('ZQSD');
    expect(b.label('lifeFlask')).toBe('1');
  });
});
