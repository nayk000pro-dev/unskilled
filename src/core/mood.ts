import * as exact from './exact';
import type { World } from './world';

/** Ce que la musique doit raconter. */
export type Mood = 'calm' | 'home' | 'title' | 'fight' | 'boss' | 'rage';

const NEAR = 760;

/** Ambiance de l'instant : un ennemi réveillé et proche suffit pour le combat, le boss a son propre thème. */
export function moodOf(w: World): Mood {
  let mood: Mood = w.peaceful ? 'home' : 'calm';
  for (const e of w.enemies) {
    if (!e.alive || e.state === 'sleep') continue;
    if (e.boss) return e.boss.phase >= e.boss.def.phases.length - 1 ? 'rage' : 'boss';
    if (exact.hypot(e.x - w.hero.x, e.y - w.hero.y) < NEAR) mood = 'fight';
  }
  return mood;
}
