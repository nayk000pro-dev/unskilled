import { describe, expect, it } from 'vitest';
import { adopt } from '../src/game/legacy';

function store(content: Record<string, string>) {
  const m = new Map(Object.entries(content));
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('reprise des parties de l’ancien nom', () => {
  it('copie parties, touches et réglages, sans toucher aux anciens', () => {
    const s = store({ 'orvale.sauvegarde': 'a', 'orvale.sauvegarde.encriere': 'b', 'orvale.touches': 'c', 'orvale.reglages': 'd', autre: 'x' });
    expect(adopt(s)).toBe(4);
    expect(s.getItem('unskilled.sauvegarde')).toBe('a');
    expect(s.getItem('unskilled.sauvegarde.encriere')).toBe('b');
    expect(s.getItem('orvale.sauvegarde')).toBe('a');
    expect(s.m.size).toBe(9);
  });
  it('n’écrase jamais une partie déjà commencée sous le nouveau nom', () => {
    const s = store({ 'orvale.sauvegarde': 'vieille', 'unskilled.sauvegarde': 'neuve' });
    expect(adopt(s)).toBe(0);
    expect(s.getItem('unskilled.sauvegarde')).toBe('neuve');
  });
  it('lit aussi ce que transmet l’ancien fichier, et rien d’autre', () => {
    const s = store({});
    expect(adopt(s, '#reprise=' + encodeURIComponent(JSON.stringify({ 'orvale.sauvegarde': 'é', pirate: 'non', 'orvale.classe': 3 })))).toBe(1);
    expect(s.getItem('unskilled.sauvegarde')).toBe('é');
    expect(s.m.size).toBe(1);
    expect(adopt(store({}), '#reprise=%%%')).toBe(0);
    expect(adopt(null)).toBe(0);
  });
});
