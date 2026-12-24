import { HEAD_MARGIN } from './hero-rig';
import Phaser from 'phaser';
import type { Storm } from '../core/types';
import type { World } from '../core/world';
import { toScreen } from './iso';
import { blob, INK, make, shape } from './textures';

/** Ombre : violet presque noir, bordé de lilas pâle. */
export const NIGHT = 0x1a1033, DUSK = 0x43307a, GLOW = 0xd7c2ff;

type C = CanvasRenderingContext2D;
type Sprite = (key: string, x: number, y: number, o: { h?: number; life: number; from?: number; to?: number; vx?: number; vy?: number; vh?: number; alpha?: number; tint?: number; top?: boolean; spin?: number; angle?: number }) => void;

/** Lame seule, en croissant, dans un cadre de 64 × 64 : le manche passe par le centre. */
const crescent = (c: C, fill: string, edge: string) => {
  shape(c, fill, () => { c.moveTo(44, 8); c.quadraticCurveTo(12, 4, 5, 40); c.quadraticCurveTo(22, 20, 47, 24); });
  c.strokeStyle = edge; c.lineWidth = 2.5; c.beginPath(); c.moveTo(38, 11); c.quadraticCurveTo(15, 10, 9, 32); c.stroke();
};

export function makeShadowArt(scene: Phaser.Scene): void {
  // La faux : on la tient au milieu du manche, la lame au bout.
  make(scene, 'faux', 118, 72, (c) => {
    c.lineWidth = 10; c.beginPath(); c.moveTo(6, 54); c.quadraticCurveTo(50, 46, 102, 52); c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#a9794f'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 4;
    blob(c, 36, 50, 4, 5, '#d7c2ff');
    shape(c, '#e9e0ff', () => { c.moveTo(98, 60); c.quadraticCurveTo(118, 44, 104, 24); c.quadraticCurveTo(88, 2, 52, 8); c.quadraticCurveTo(84, 18, 90, 42); c.lineTo(90, 58); });
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(103, 42); c.quadraticCurveTo(98, 16, 66, 9); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3; blob(c, 97, 52, 6, 7, '#6b4fb0');
  });
  // La même, en ombre : lancée, ou en ronde.
  make(scene, 'faux_ombre', 64, 64, (c) => {
    c.lineWidth = 9; c.beginPath(); c.moveTo(24, 60); c.lineTo(45, 12); c.stroke(); c.strokeStyle = '#d7c2ff'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = '#d7c2ff'; c.lineWidth = 4; crescent(c, '#2a1650', '#ffffff');
  });
  // Une ombre récoltable : une petite flamme noire avec deux yeux ronds.
  make(scene, 'ombre', 28, 34, (c) => {
    c.strokeStyle = '#d7c2ff'; c.lineWidth = 3;
    shape(c, '#2a1650', () => { c.moveTo(15, 2); c.quadraticCurveTo(18, 9, 23, 14); c.quadraticCurveTo(29, 27, 14, 32); c.quadraticCurveTo(0, 30, 5, 15); c.quadraticCurveTo(12, 12, 15, 2); });
    c.fillStyle = '#ffffff'; for (const x of [10, 18]) { c.beginPath(); c.ellipse(x, 21, 2.6, 3.6, 0, 0, 7); c.fill(); }
  });
  make(scene, 'main_noire', 76, 70, (c) => {
    c.strokeStyle = '#d7c2ff'; c.lineWidth = 4;
    shape(c, '#2a1650', () => {
      c.moveTo(4, 26); c.quadraticCurveTo(18, 14, 32, 18); c.lineTo(62, 6); c.quadraticCurveTo(70, 8, 62, 15); c.lineTo(48, 24); c.lineTo(70, 22); c.quadraticCurveTo(77, 27, 69, 31); c.lineTo(50, 35);
      c.lineTo(68, 41); c.quadraticCurveTo(73, 48, 64, 49); c.lineTo(45, 46); c.lineTo(53, 58); c.quadraticCurveTo(53, 66, 45, 63); c.lineTo(28, 50); c.quadraticCurveTo(14, 52, 4, 44);
    });
  });
  make(scene, 'lambeau', 26, 20, (c) => { c.strokeStyle = '#d7c2ff'; c.lineWidth = 2; shape(c, '#2a1650', () => { c.moveTo(2, 12); c.quadraticCurveTo(8, 0, 24, 5); c.quadraticCurveTo(15, 9, 21, 16); c.quadraticCurveTo(10, 14, 2, 12); }); });
  make(scene, 'brume', 90, 56, (c) => { for (const [x, y, r] of [[28, 32, 20], [50, 24, 22], [64, 34, 18]] as const) { const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(67,48,122,0.85)'); g.addColorStop(1, 'rgba(67,48,122,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } });
}

interface Hand { x: number; y: number; id: number; t: number }
interface Twin { x: number; y: number; angle: number; t: number; life: number }
const REACH = 0.34;

/** Tout ce que la Faucheuse laisse dans le monde. Purement visuel. */
export class ShadowView {
  private readonly pools: Record<string, Phaser.GameObjects.Image[]> = {};
  private used: Record<string, number> = {};
  /** Silhouette de la Faucheuse, ou de l'aventurier qui a pris son style. */
  private look = 'silhouette';
  private hands: Hand[] = [];
  private twins: Twin[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly sprite: Sprite) {}

  clear(): void { this.hands.length = this.twins.length = 0; }
  reach(x: number, y: number, id: number): void { this.hands.push({ x, y, id, t: REACH }); }
  imitate(x: number, y: number, angle: number, t: number): void { this.twins.push({ x, y, angle, t: t + 0.2, life: t + 0.2 }); }

  private image(key: string): Phaser.GameObjects.Image {
    const pool = (this.pools[key] ??= []), i = this.used[key] ?? 0;
    this.used[key] = i + 1;
    return (pool[i] ??= this.scene.add.image(0, 0, key)).setVisible(true).setAlpha(1).setFlipX(false).setAngle(0);
  }

  private figure(x: number, y: number, facing: number, alpha: number, clock: number): void {
    const p = toScreen(x, y), sway = Math.sin(clock * 9 + x) * 0.03;
    this.image(this.look).setOrigin(0.5, 0.92).setPosition(p.x, p.y).setDepth(p.y - 0.5).setFlipX(facing < 0).setScale(1.2 * (1 + sway), 1.2 * (1 - sway)).setAlpha(alpha);
  }

  /** `ground` : un cercle posé au sol, en points d'écran. */
  render(w: World, hx: number, hy: number, alpha: number, clock: number, dt: number, ground: (x: number, y: number, r: number, from?: number, to?: number) => Phaser.Math.Vector2[], fx: Phaser.GameObjects.Graphics, marks: Phaser.GameObjects.Graphics, light: boolean): void {
    this.used = {};
    const between = (q: { x: number; y: number; px: number; py: number }) => ({ x: q.px + (q.x - q.px) * alpha, y: q.py + (q.y - q.py) * alpha });
    this.look = w.character.adventure ? 'silhouette_aventurier' : 'silhouette';
    if (w.character.hero.id === 'faucheuse') {
      const { shadow: s } = w, hp = toScreen(hx, hy);

      // Ombres portées : elles tournent autour de la taille de l'ennemi.
      for (const e of w.enemies) {
        if (!e.shade || !e.alive) continue;
        const at = between(e), p = toScreen(at.x, at.y), n = e.shade.n, r = e.def.radius + 17, high = 24 + e.def.radius * 0.35, fade = e.shade.t < 1.5 ? 0.5 + 0.5 * Math.sin(clock * 16) : 1;
        for (let i = 0; i < n; i++) {
          const a = clock * 2.6 + e.id + (i / n) * Math.PI * 2, bob = Math.sin(clock * 6 + i * 2) * 3;
          this.image('ombre').setPosition(p.x + Math.cos(a) * r, p.y - high + Math.sin(a) * r * 0.42 + bob).setDepth(p.y + Math.sin(a) * 4 + (Math.sin(a) > 0 ? 1.5 : -1.5)).setScale(n >= 3 ? 1.02 : 0.88).setAlpha(fade);
        }
      }

      // Faux lancées : elles tournoient, avec leur traînée et leur ombre au sol.
      for (const q of s.scythes) {
        const at = between(q), p = toScreen(at.x, at.y), size = q.power < 1 ? 0.95 : 1.3;
        marks.fillStyle(NIGHT, 0.35).fillEllipse(p.x, p.y, 62 * size, 30 * size);
        this.image('faux_ombre').setPosition(p.x, p.y - 26).setDepth(p.y + 2).setScale(size).setRotation(clock * 21).setAlpha(q.power < 1 ? 0.7 : 1);
        for (let i = 0; i < 3; i++) fx.lineStyle(7 - i * 2, i === 1 ? 0xffffff : GLOW, 0.75 - i * 0.15).strokePoints(Array.from({ length: 9 }, (_, k) => { const a = clock * 21 + i * 2.1 - k * 0.2, r = (38 - i * 5) * size; return new Phaser.Math.Vector2(p.x + Math.cos(a) * r, p.y - 26 + Math.sin(a) * r * 0.8); }), false);
        if (dt > 0 && Math.random() < dt * 40) this.sprite('lambeau', at.x, at.y, { h: 26, life: 0.4, from: 0.9, to: 0.3, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, vh: 30, angle: Math.random() * 360 });
      }

      // Double du Pas de l'Ombre : un cercle clair se referme, puis il fauche.
      const step = w.skill('pas_ombre');
      if (step.kind === 'fade') for (const d of s.doubles) {
        const k = 1 - Math.max(0, d.t) / d.total;
        marks.fillStyle(NIGHT, 0.22 + k * 0.2).fillPoints(ground(d.x, d.y, step.radius * k), true).lineStyle(4, GLOW, 0.55 + k * 0.35).strokePoints(ground(d.x, d.y, step.radius), true);
        this.figure(d.x, d.y, Math.cos(d.angle) - Math.sin(d.angle) >= 0 ? 1 : -1, 0.9, clock * 2);
        if (dt > 0 && Math.random() < dt * 26) this.sprite('lambeau', d.x + (Math.random() - 0.5) * 34, d.y + (Math.random() - 0.5) * 34, { h: 10 + Math.random() * 50, life: 0.5, from: 0.8, to: 0.2, vh: 60, angle: Math.random() * 360 });
      }

      // Ronde Macabre : quatre faux d'ombre à bonne distance.
      const ronde = w.skill('ronde');
      if (s.dance && ronde.kind === 'orbit') {
        const o = s.dance, fade = Math.min(1, o.age * 5, o.t * 3), r = ((ronde.inner + ronde.radius) / 2) * (0.6 + 0.4 * Math.min(1, o.age * 5)), blink = o.t < 0.8 ? 0.55 + 0.45 * Math.sin(clock * 24) : 1;
        marks.lineStyle(3, GLOW, 0.35 * fade).strokePoints(ground(hx, hy, ronde.radius), true).lineStyle(2, GLOW, 0.22 * fade).strokePoints(ground(hx, hy, ronde.inner), true);
        for (let i = 0; i < 4; i++) {
          const a = o.turn + (i / 4) * Math.PI * 2, x = hx + Math.cos(a) * r, y = hy + Math.sin(a) * r, p = toScreen(x, y), next = toScreen(hx + Math.cos(a + 0.1) * r, hy + Math.sin(a + 0.1) * r);
          const trail = (wide: number, color: number, op: number) => { for (const [from, to, u] of [[-0.95, -0.6, 0.35], [-0.6, -0.3, 0.65], [-0.3, 0, 1]] as const) fx.lineStyle(wide * u, color, op * u * fade * blink).strokePoints(ground(hx, hy, r + 12, a + from, a + to).map((q) => new Phaser.Math.Vector2(q.x, q.y - 26)), false); };
          trail(24, DUSK, 0.6); trail(9, GLOW, 0.85);
          marks.fillStyle(NIGHT, 0.3 * fade).fillEllipse(p.x, p.y, 46, 22);
          this.image('faux_ombre').setPosition(p.x, p.y - 28).setDepth(p.y + 1).setScale(1.15).setRotation(Math.atan2(next.y - p.y, next.x - p.x) + 0.9).setAlpha(fade * blink);
        }
        if (dt > 0 && !light && Math.random() < dt * 24) { const a = Math.random() * 6.28; this.sprite('lambeau', hx + Math.cos(a) * r, hy + Math.sin(a) * r, { h: 20, life: 0.5, from: 0.8, to: 0.2, vh: 40, angle: Math.random() * 360 }); }
      }

      for (const q of s.souls) {
        const at = between(q), p = toScreen(at.x, at.y);
        this.image('ombre').setPosition(p.x, p.y - 30 + Math.sin(clock * 20) * 4).setDepth(p.y + 3).setScale(1.35);
        if (dt > 0 && Math.random() < dt * 45) this.sprite('lambeau', at.x, at.y, { h: 30, life: 0.3, from: 0.7, to: 0.1, angle: Math.random() * 360 });
      }

      // Main d'Outre-Ombre : elle file jusqu'à sa proie, se referme et revient.
      this.hands = this.hands.filter((m) => (m.t -= dt) > 0);
      for (const m of this.hands) {
        const e = m.id ? w.enemies.find((o) => o.id === m.id) : undefined, k = 1 - m.t / REACH, out = k < 0.35 ? k / 0.35 : e ? 1 : 1 - (k - 0.35) / 0.65;
        const goal = e && k >= 0.35 ? { x: e.x, y: e.y } : m, p = toScreen(hx + (goal.x - hx) * out, hy + (goal.y - hy) * out), y0 = hp.y - 30, y1 = p.y - 26, far = Math.hypot(p.x - hp.x, y1 - y0) || 1, a = Math.atan2(y1 - y0, p.x - hp.x);
        const curve = Array.from({ length: 11 }, (_, i) => { const q = i / 10, off = Math.sin(q * Math.PI * 2 + clock * 22) * 8 * Math.sin(q * Math.PI); return new Phaser.Math.Vector2(hp.x + (p.x - hp.x) * q - Math.sin(a) * off, y0 + (y1 - y0) * q + Math.cos(a) * off); });
        const fade = Math.min(1, m.t * 9);
        if (far > 20) fx.lineStyle(20, GLOW, 0.9 * fade).strokePoints(curve, false).lineStyle(13, 0x2a1650, fade).strokePoints(curve, false);
        this.image('main_noire').setOrigin(0.45, 0.5).setPosition(p.x, y1).setDepth(100001).setRotation(a).setScale(k < 0.35 ? 1.3 : 1.05, k < 0.35 ? 1.35 : 0.95).setAlpha(fade);
      }

      this.twins = this.twins.filter((q) => (q.t -= dt) > 0);
      for (const q of this.twins) this.figure(q.x - Math.cos(q.angle) * 26 - Math.sin(q.angle) * 30, q.y - Math.sin(q.angle) * 26 + Math.cos(q.angle) * 30, Math.cos(q.angle) - Math.sin(q.angle) >= 0 ? 1 : -1, 0.8 * Math.min(1, (q.t / q.life) * 2.5), clock * 2);
    }
    for (const key in this.pools) for (let i = this.used[key] ?? 0; i < this.pools[key]!.length; i++) this.pools[key]![i]!.setVisible(false);
  }

  /** Voile de Minuit : un bout de nuit posé au sol, avec ses étoiles. */
  veil(s: Storm, x: number, y: number, clock: number, dt: number, ink: Phaser.GameObjects.Graphics, marks: Phaser.GameObjects.Graphics): void {
    const size = s.radius * Math.min(1, 0.4 + s.t * 1.2), fade = Math.min(1, s.t * 2);
    const edge = (k: number, turn: number) => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2, r = size * k * (0.95 + 0.06 * Math.sin(a * 6 + clock * turn + s.x)); const p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r); return new Phaser.Math.Vector2(p.x, p.y); });
    ink.fillStyle(NIGHT, 0.72 * fade).fillPoints(edge(1, 2), true).fillStyle(DUSK, 0.6 * fade).fillPoints(edge(0.7, -3), true).lineStyle(4, GLOW, 0.8 * fade).strokePoints(edge(1, 2), true);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + s.y, r = size * (0.2 + ((i * 0.37) % 0.65)), p = toScreen(x + Math.cos(a) * r, y + Math.sin(a) * r), tw = 0.4 + 0.6 * Math.abs(Math.sin(clock * 3 + i * 1.7));
      marks.fillStyle(0xffffff, tw * fade).fillCircle(p.x, p.y, 1.6 + tw * 1.4);
    }
    if (dt > 0 && Math.random() < dt * 9) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * size; this.sprite('brume', x + Math.cos(a) * r, y + Math.sin(a) * r, { h: 12, life: 1, from: 0.6, to: 1.2, vh: 16, vx: 12, vy: -12, alpha: 0.75 * fade }); }
  }
}

/** Silhouette de l'héroïne, tout en ombre, avec sa faux et deux yeux clairs. */
export function makeSilhouette(scene: Phaser.Scene): void {
  for (const [key, look] of [['silhouette', ['hero_faucheuse']], ['silhouette_aventurier', ['tenue_sweat_corps', 'tenue_sweat_tete']]] as const) make(scene, key, 110, 96, (c) => {
    const parts = look.map((k) => (scene.textures.get(k) as Phaser.Textures.CanvasTexture).canvas), tool = (scene.textures.get('faux') as Phaser.Textures.CanvasTexture).canvas;
    const paint = (dx: number, dy: number) => { for (const [i, q] of parts.entries()) c.drawImage(q, 25 + dx - i * HEAD_MARGIN, 20 + dy - i * HEAD_MARGIN); c.save(); c.translate(66 + dx, 62 + dy); c.rotate(-1.15); c.drawImage(tool, -40, -52, 100, 61); c.restore(); };
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) paint(dx, dy);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = '#d7c2ff'; c.fillRect(0, 0, 110, 96); c.globalCompositeOperation = 'source-over';
    // Une seconde couche, un peu plus petite : le liseré clair reste autour.
    const tmp = document.createElement('canvas'); tmp.width = 110; tmp.height = 96;
    const t = tmp.getContext('2d')!; for (const [i, q] of parts.entries()) t.drawImage(q, 25 - i * HEAD_MARGIN, 20 - i * HEAD_MARGIN); t.save(); t.translate(66, 62); t.rotate(-1.15); t.drawImage(tool, -40, -52, 100, 61); t.restore();
    t.globalCompositeOperation = 'source-in'; t.fillStyle = '#2a1650'; t.fillRect(0, 0, 110, 96); c.drawImage(tmp, 0, 0);
    c.fillStyle = '#ffffff'; for (const x of [50, 62]) { c.beginPath(); c.ellipse(x, 50, 3, 4.5, 0, 0, 7); c.fill(); }
  });
}
