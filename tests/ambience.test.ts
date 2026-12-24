import { describe, expect, it } from 'vitest';
import { beds, voices } from '../src/audio/ambience';

const at = (region: string | null, weather: string | null, village = false) => ({ region, weather, village, fight: false });

describe('sons d’ambiance', () => {
  it('se taisent à l’entraînement', () => {
    expect(Object.values(beds(at(null, null))).every((v) => v === 0)).toBe(true);
    expect(voices(at(null, null))).toEqual([]);
  });
  it('suivent la météo et la région', () => {
    expect(beds(at('potager', 'orage')).pluie).toBeGreaterThan(beds(at('potager', 'averse')).pluie);
    expect(beds(at('potager', 'soleil')).pluie).toBe(0);
    expect(beds(at('neiges', 'blizzard')).vent).toBeGreaterThan(beds(at('neiges', 'flocons')).vent);
    expect(beds(at('plage', 'soleil')).vagues).toBeGreaterThan(0);
    expect(beds(at('potager', 'nuit')).grillons).toBeGreaterThan(0);
  });
  it('ne font pas chanter les oiseaux sous l’orage', () => {
    expect(voices(at('potager', 'orage'))).toEqual([]);
    expect(voices(at('potager', 'soleil'))).toContain('oiseau');
  });
});
