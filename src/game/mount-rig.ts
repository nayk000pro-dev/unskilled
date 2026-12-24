import Phaser from 'phaser';
import { LOOKS } from './mount-art';

/** Ce qu'il faut pour asseoir le héros : sa place, et ses pieds dans ce même repère (près, loin). */
export interface Saddle { x: number; y: number; angle: number; feet: { x: number; y: number }[] | null }

/** La monture sous le héros, morceau par morceau. Purement visuel. */
export class MountRig {
  private readonly root: Phaser.GameObjects.Container;
  private readonly images: Phaser.GameObjects.Image[];
  private id: string | null = null;
  private phase = 0;
  private run = 0;
  /** Apparition, de 0 à 1. */
  private born = 0;
  facing = 1;
  /** Vrai au moment où un pied touche le sol. */
  stepped = false;

  constructor(scene: Phaser.Scene) {
    this.images = Array.from({ length: Math.max(...Object.values(LOOKS).map((l) => l.parts.length)) }, () => scene.add.image(0, 0, 'shadow').setVisible(false));
    this.root = scene.add.container(0, 0, this.images).setVisible(false);
  }

  set(id: string | null): void {
    if (id === this.id) return;
    this.id = id;
    this.root.setVisible(id !== null);
    if (id === null) return;
    const l = LOOKS[id]!;
    this.born = this.phase = this.run = 0;
    this.images.forEach((im, i) => { const p = l.parts[i]; im.setVisible(!!p); if (p) im.setTexture(`monture_${id}_${p.id}`).setOrigin(p.px / p.w, p.py / p.h); });
  }

  /** `speed` : vitesse à l'écran, en pixels par seconde. `air` : hauteur du saut ; `climb` : 1 s'il monte, -1 s'il retombe. */
  pose(o: { x: number; y: number; depth: number; dir: number; speed: number; lift: number; air: number; climb: number; clock: number; dt: number }): Saddle {
    const l = LOOKS[this.id!]!;
    if (Math.abs(o.dir) > 0.15) this.facing = o.dir > 0 ? 1 : -1;
    this.run += ((o.speed > 8 ? 1 : 0) - this.run) * Math.min(1, o.dt * 12);
    const before = Math.sin(this.phase);
    if (o.air <= 0) this.phase += o.dt * (this.run > 0.05 ? 7 + o.speed * 0.028 : 0);
    this.stepped = this.run > 0.5 && o.air <= 0 && before > 0 !== Math.sin(this.phase) > 0;
    this.born = Math.min(1, this.born + o.dt * 5);
    const g = l.move({ phase: this.phase, run: this.run, air: o.air, climb: o.climb, clock: o.clock }), pop = 0.55 + 0.45 * this.born + Math.sin(this.born * Math.PI) * 0.16;
    l.parts.forEach((p, i) => { const s = g.parts[p.id] ?? {}; this.images[i]!.setPosition(p.x + (s.x ?? 0), p.y + (s.y ?? 0)).setAngle(s.a ?? 0).setScale(s.sx ?? 1, s.sy ?? 1); });
    const angle = (g.all.a ?? 0) - o.climb * o.air * 14, y = o.y - o.lift + (g.all.y ?? 0);
    this.root.setPosition(o.x, y).setAngle(angle * this.facing).setScale(this.facing * pop, pop).setDepth(o.depth);
    const r = Phaser.Math.DegToRad(angle), at = (p: { x: number; y: number }) => ({ x: o.x + (p.x * Math.cos(r) - p.y * Math.sin(r)) * this.facing * pop, y: y + (p.x * Math.sin(r) + p.y * Math.cos(r)) * pop });
    return { ...at(l.seat), angle: angle * this.facing, feet: g.feet?.map(at) ?? null };
  }

  tint(color: number | null): void { for (const im of this.images) if (color === null) im.clearTint(); else im.setTint(color); }
}
