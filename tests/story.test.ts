import { describe, expect, it } from 'vitest';
import { T } from '../src/i18n';
import { SCENES } from '../src/ui/story-art';

describe('récits illustrés', () => {
  it('chaque page a son tableau et un texte court, sans l’ancien nom du monde', () => {
    for (const pages of Object.values(T.story.tales)) {
      expect(pages.length).toBeGreaterThan(0);
      for (const p of pages) {
        expect(SCENES).toHaveProperty(p.scene);
        expect(p.text.length).toBeLessThan(200);
      }
    }
    expect(JSON.stringify(T)).not.toContain('Orvale');
  });
});
