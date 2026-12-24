import Phaser from 'phaser';
import { covered, TRIP } from '../core/holiday';
import { toScreen } from './iso';
import type { World } from '../core/world';

type Sprite = (key: string, x: number, y: number, o: { h?: number; life: number; from?: number; to?: number; vx?: number; vy?: number; vh?: number; alpha?: number; tint?: number; top?: boolean }) => void;

/** Pouvoirs du butin de la Plage : parasol planté, ballon, marée, tongs chargées. */
export class HolidayView {
  private readonly shade: Phaser.GameObjects.Image;
  private readonly top: Phaser.GameObjects.Image;
  private readonly balls: Phaser.GameObjects.Image[] = [];
  private readonly tide: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene, private readonly sprite: Sprite, floor: number) {
    this.shade = scene.add.image(0, 0, 'ombre_parasol').setDepth(floor + 0.62).setVisible(false);
    this.top = scene.add.image(0, 0, 'parasol2').setOrigin(0.5, 0.95).setVisible(false);
    this.tide = scene.add.graphics();
  }

  render(w: World, hx: number, hy: number, clock: number, dt: number, fx: Phaser.GameObjects.Graphics, marks: Phaser.GameObjects.Graphics): void {
    const { brolly, hops, tides, walked, skills } = w.trip;
    this.shade.setVisible(brolly !== null);
    this.top.setVisible(brolly !== null);
    if (brolly) {
      const p = toScreen(brolly.x, brolly.y), age = TRIP.brolly.seconds - brolly.t, open = Math.min(1, age / 0.18, brolly.t / 0.25), bob = 1 + Math.max(0, 0.3 - age) * Math.sin(age * 40) * 0.5;
      this.shade.setPosition(p.x, p.y).setScale(((TRIP.brolly.radius * Math.SQRT2) / 138) * open).setAlpha(brolly.t < 1.2 ? 0.6 + Math.sin(clock * 16) * 0.3 : 1);
      this.top.setPosition(p.x, p.y + 6).setScale(1.15 * open * bob, 1.15 * open).setDepth(p.y).setAlpha(covered(w, w.hero) ? 0.5 : 0.95);
    }
    while (this.balls.length < hops.length) this.balls.push(this.scene.add.image(0, 0, 'ballon_plage'));
    this.balls.forEach((img, i) => {
      const b = hops[i];
      img.setVisible(b !== undefined);
      if (!b) return;
      const k = Math.min(1, b.t / TRIP.ball.flight), p = toScreen(b.from.x + (b.to.x - b.from.x) * k, b.from.y + (b.to.y - b.from.y) * k);
      marks.fillStyle(0x1e1432, 0.35).fillEllipse(p.x, p.y, 34, 17);
      img.setPosition(p.x, p.y - 26 - Math.sin(k * Math.PI) * 70).setDepth(p.y + 30).setAngle(clock * 620).setScale(0.8);
    });
    this.tide.clear();
    for (const s of tides) this.wave(w, s, clock, dt, marks);
    if (w.hero.dead) return;
    const at = toScreen(hx, hy);
    if (w.character.has('clap') && walked >= TRIP.clap.walk) {
      // Les tongs fument d'impatience : deux petits arcs jaunes battent de chaque côté des pieds.
      const r = 20 + Math.abs(Math.sin(clock * 9)) * 7;
      for (const side of [0, Math.PI]) for (const [t, color] of [[7, 0x2b1d3a], [4, 0xffe27a]] as const) fx.lineStyle(t, color, 1).beginPath().arc(at.x, at.y + 2, r, side - 0.6, side + 0.6).strokePath();
    }
    if (w.character.has('tide')) for (let i = 0; i < TRIP.tide.skills - 1; i++) {
      const x = at.x + (i - (TRIP.tide.skills - 2) / 2) * 17, y = at.y + 24;
      fx.fillStyle(0x2b1d3a, 0.75).fillCircle(x, y, 6).fillStyle(i < skills ? 0x7fd8f0 : 0x6b5a86, 1).fillCircle(x, y, 4);
    }
  }

  /** Un rouleau bleu ourlé d'écume, et la trace mouillée qu'il laisse. */
  private wave(w: World, s: World['trip']['tides'][number], clock: number, dt: number, marks: Phaser.GameObjects.Graphics): void {
    const cos = Math.cos(s.angle), sin = Math.sin(s.angle), half = TRIP.tide.half, fade = s.home ? Math.min(1, s.d / 120) : Math.min(1, 0.35 + s.d / 90);
    const at = (along: number, side: number) => toScreen(s.x + cos * along - sin * side, s.y + sin * along + cos * side);
    const dry = (side: number) => { const x = s.x + cos * s.d - sin * side, y = s.y + sin * s.d + cos * side; return !w.zone || (!w.zone.map.solidAt(x, y) && w.zone.map.clear(s.x + cos * s.d, s.y + sin * s.d, x, y)); };
    let lo = 0, hi = 0;
    while (lo > -half && dry(lo - 11)) lo -= 11;
    while (hi < half && dry(hi + 11)) hi += 11;
    const base: Phaser.Math.Vector2[] = [], crest: Phaser.Math.Vector2[] = [], foam: Phaser.Math.Vector2[] = [];
    const n = 14, tall = 92 * fade;
    for (let i = 0; i <= n; i++) {
      const k = i / n, side = lo + (hi - lo) * k, arch = Math.sin(k * Math.PI), p = at(s.d + arch * 26, side), h = tall * (0.35 + 0.65 * arch) + Math.sin(clock * 13 + i * 1.7) * 4;
      base.push(new Phaser.Math.Vector2(p.x, p.y)); crest.push(new Phaser.Math.Vector2(p.x, p.y - h)); foam.push(new Phaser.Math.Vector2(p.x, p.y - h * 0.62 + Math.sin(i * 2.4) * 4));
    }
    const wet = [at(20, lo * 0.6), at(20, hi * 0.6), at(s.d, hi), at(s.d, lo)].map((p) => new Phaser.Math.Vector2(p.x, p.y));
    marks.fillStyle(0x7fd8f0, 0.32 * fade).fillPoints(wet, true);
    const g = this.tide.setDepth(at(s.d, 0).y + 12), body = [...base, ...[...crest].reverse()];
    g.fillStyle(0x3f9fd0, 0.88).fillPoints(body, true).fillStyle(0x9fe4f5, 0.9).fillPoints([...foam, ...[...crest].reverse()], true);
    g.lineStyle(5, 0x2b1d3a, 0.9).strokePoints(body, true);
    crest.forEach((p, i) => { g.fillStyle(0xfff9ea, 1).fillCircle(p.x, p.y, 9 + (i % 3) * 3); });
    base.forEach((p, i) => { if (i % 2 === 0) g.fillStyle(0xfff9ea, 0.9).fillCircle(p.x, p.y, 6); });
    if (dt > 0 && Math.random() < dt * 50) { const side = lo + (hi - lo) * Math.random(); this.sprite('goutte', s.x + cos * s.d - sin * side, s.y + sin * s.d + cos * side, { h: tall, life: 0.4, from: 0.45, to: 0.2, vh: 120, vx: cos * 160, vy: sin * 160, tint: 0xdff6ff, top: true }); }
  }
}
