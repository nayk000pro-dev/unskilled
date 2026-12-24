import { type C, dot, halo, Paint, pose, seed } from '../dragon/paysage';
import { stars } from './story-art';

/** Ce que les plans dépassent de l'écran, de chaque côté : ils glissent un peu les uns devant les autres. */
const SLACK = 12;
const EMBER = ['#bb3444', '#861c35', '#e8716a', '#d9ae55'];

/** Écran titre : la Gardienne de l'Automne veille sur sa tour, le héros la regarde du bord de la falaise. */
export class TitleScene {
  private planes: HTMLCanvasElement[] = [];
  private size = '';
  private look = 0;

  /** Pixels d'écran par pixel dessiné. */
  static zoom(h: number): number { return Math.max(1, Math.round(h / 360)); }

  /** `pointer` : place de la souris, de -1 à 1. */
  draw(c: C, w: number, h: number, t: number, pointer: number): void {
    const size = `${w}x${h}`, W = w + SLACK * 2, moon = { x: w * 0.4, y: h * 0.42 };
    if (this.size !== size) {
      this.size = size;
      const foot = h * 0.94;
      this.planes = [
        new Paint(W, h).sky(['#0b0819', '#140e28', '#20153c', '#331d52', '#4b2762', '#6b3368', '#8e4568'], h * 0.84, 2, 2.2, 0.0014).moon(Math.round(moon.x) + SLACK, Math.round(moon.y), 74).done(),
        new Paint(W, h).ridge(h * 0.74, 84, 0.012, ['#4a2a5c', '#3d2450', '#2f1d44'], 2).castle(Math.round(w * 0.7), Math.round(h * 0.46)).ridge(h * 0.86, 56, 0.017, ['#2b1a3c', '#221530', '#1a1026'], 9).done(),
        new Paint(W, h).ridge(foot, 16, 0.03, ['#322a40', '#231d2e', '#17131f', '#120b18'], 7, '#565064', (x) => Math.max(0, x - w * 0.24) * 0.9, 9).done(),
      ];
    }
    this.look += (pointer - this.look) * 0.05;
    const sway = (this.look * 0.7 + Math.sin(t * 0.11) * 0.3) * -SLACK, at = (drift: number) => Math.round(sway * drift);
    const plane = (i: number, drift: number) => c.drawImage(this.planes[i]!, at(drift) - SLACK, 0);
    plane(0, 0.1);
    stars(c, w, h, 60, t);
    // Une étoile filante, de temps en temps.
    const f = (t % 11) / 0.7;
    if (f < 1) for (let i = 0; i < 12; i++) dot(c, w * 0.9 - f * 130 + i * 2, 20 + f * 50 - i, i < 3 ? '#ffffff' : '#8a74c2');
    plane(1, 0.35);
    const tx = Math.round(w * 0.42) + at(0.6), ty = Math.round(h * 0.76), breath = t * 4;
    pose(c, 'tour', tx, ty);
    pose(c, 'gardienne', tx + 2, ty + 14, breath);
    halo(c, tx - 66, ty - 54, 14, '#e07a2c', 0.5 + Math.sin(t * 2) * 0.3);
    for (let i = 0; i < 5; i++) { const k = (t * 0.35 + i / 5) % 1; dot(c, tx - 72 - k * 26 + Math.sin(k * 7 + i) * 3, ty - 46 - k * 22, k < 0.4 ? '#ffb45c' : k < 0.7 ? '#a04414' : '#4a1826', k < 0.5 ? 2 : 1); }
    // Des chauves-souris passent devant la lune.
    for (let i = 0; i < 5; i++) { const x = ((t * 14 + i * 31) % (w + 60)) - 30, y = h * 0.24 + (i % 3) * 13 + Math.sin(t * 0.7 + i) * 8, up = Math.sin(t * 9 + i * 2) > 0; dot(c, x, y, '#120b18', 2); for (const s of [-1, 1]) { dot(c, x + s * 2, y + (up ? -1 : 1), '#120b18', 2, 1); dot(c, x + s * 4, y + (up ? -2 : 2), '#120b18', 2, 1); } }
    plane(2, 0.9);
    pose(c, 'heros_dos', w * 0.13 + at(0.9), h * 0.94 - 5, t * 4);
    for (let i = 0; i < 70; i++) { const x = (seed(i) * w + t * (6 + seed(i + 3) * 10) + Math.sin(t + i) * 6) % w, y = h - ((seed(i + 60) * h + t * (5 + seed(i + 9) * 9)) % h); if (Math.sin(t * 2 + i * 1.7) > -0.4) dot(c, x, y, EMBER[i % 4]!, i % 3 ? 1 : 2, 1); }
  }
}
