import Phaser from 'phaser';
import type { Hazard } from '../core/types';
import type { World } from '../core/world';
import { toScreen } from './iso';

/** Poste de Maurice : bouées en vol, tourbillons, et drapeau qui suit son humeur. */
export class PoolView {
  private readonly rings: Phaser.GameObjects.Image[] = [];
  private flag: Phaser.GameObjects.Image | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  /** `flag` : le drapeau de la zone, ou rien ailleurs que chez Maurice. */
  settle(flag: Phaser.GameObjects.Image | null): void { this.flag = flag; }

  render(w: World, clock: number, marks: Phaser.GameObjects.Graphics): void {
    const b = w.boss?.boss, buoys = b?.buoys ?? [];
    if (this.flag && b) this.flag.setTexture(`drapeau${b.phase}`).setAngle(Math.sin(clock * 2.2) * 2);
    while (this.rings.length < buoys.length) this.rings.push(this.scene.add.image(0, 0, 'bouee_maurice'));
    this.rings.forEach((img, i) => {
      const o = buoys[i];
      img.setVisible(o !== undefined);
      if (!o) return;
      const p = toScreen(o.x, o.y);
      marks.fillStyle(0x1e1432, 0.4).fillEllipse(p.x, p.y, 78, 38);
      img.setPosition(p.x, p.y - 24 + Math.sin(clock * 15 + i) * 4).setDepth(p.y + 6).setAngle(Math.sin(clock * 17 + i) * 13).setFlipX(Math.sin(clock * 24) > 0);
    });
    for (const z of w.hazards) if (z.pull && z.t <= z.telegraph) this.whirl(z, clock, marks, (x, y) => w.zone?.map.solidAt(x, y) ?? false);
  }

  /** Bras d'eau qui s'enroulent vers le centre : on lit le sens et la portée du courant. */
  private whirl(z: Hazard, clock: number, g: Phaser.GameObjects.Graphics, wall: (x: number, y: number) => boolean): void {
    const k = 1 - z.t / z.telegraph, open = Math.min(1, k * 5), reach = z.pull!.reach * 0.72 * open;
    const disc = (r: number) => Array.from({ length: 33 }, (_, i) => { const p = toScreen(z.x + Math.cos((i / 32) * 6.2832) * r, z.y + Math.sin((i / 32) * 6.2832) * r); return new Phaser.Math.Vector2(p.x, p.y); });
    g.fillStyle(0x2f86b8, 0.5).fillPoints(disc(z.radius * 0.98 * open), true);
    for (let arm = 0; arm < 6; arm++) {
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= 22; i++) {
        const f = i / 22, r = 12 + (reach - 12) * f, a = arm * 1.0472 + clock * 3.4 + (1 - f) * 3.1, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r, p = toScreen(x, y);
        // L'eau s'arrête au pied des paravents.
        if (wall(x, y)) break;
        pts.push(new Phaser.Math.Vector2(p.x, p.y));
      }
      // L'écume blanchit vers le centre, le large s'estompe.
      for (const [wide, color, alpha, from, to] of [[9, 0x4fb0dc, 0.5, 0, 15], [4, 0xffffff, 0.85, 0, 13], [3, 0xbfeaff, 0.5, 12, 23]] as const) {
        const part = pts.slice(from, to);
        if (part.length > 1) g.lineStyle(wide, color, alpha).strokePoints(part);
      }
    }
    const eye = disc(16 + Math.sin(clock * 12) * 3);
    g.fillStyle(0x173a5e, 0.95).fillPoints(eye, true);
  }
}
