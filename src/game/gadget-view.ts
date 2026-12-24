import Phaser from 'phaser';
import { type Gadget, rollAt } from '../core/gadgets';
import type { World } from '../core/world';
import { toScreen } from './iso';

/** Pièges du terrain : objets couchés qui claquent, trous qui soufflent, rouleaux. */
export class GadgetView {
  private parts: { g: Gadget; images: Phaser.GameObjects.Image[]; shown: number }[] = [];

  /** `floor` : profondeur du sol. Les images suivent la vie du décor. */
  settle(w: World, place: (key: string, x: number, y: number) => Phaser.GameObjects.Image, floor: number): void {
    const skin = ['potager', 'neiges', 'plage'].includes(w.zone?.id ?? '') ? w.zone!.id : 'potager';
    this.parts = w.gadgets.map((g) => ({
      g, shown: 0,
      images: g.kind === 'rouleau' ? [place(`rouleau_${skin}`, g.lane!.x, g.lane!.y).setVisible(false)] : g.spots.map((p) => {
        const img = place(`${g.kind}_${skin}`, p.x, p.y);
        return g.kind === 'jets' ? img.setDepth(floor + 0.15) : img.setOrigin(0.5, 0.94);
      }),
    }));
  }

  render(w: World, clock: number, marks: Phaser.GameObjects.Graphics, lane: (x: number, y: number, angle: number, length: number, width: number, k: number) => void, floor: number): void {
    const def = w.data.gadgets.kinds;
    for (const { g, images } of this.parts) {
      if (g.kind === 'claque') g.spots.forEach((s, i) => {
        // Couché tant que rien ne bouge ; il tremble, se dresse d'un coup, puis retombe.
        const img = images[i]!, p = toScreen(s.x, s.y), since = def.claque.rest + def.claque.telegraph - g.wait[i]!, k = since / def.claque.telegraph;
        const up = g.wait[i]! <= 0 ? 0 : k < 1 ? 0.06 + Math.sin(clock * 60) * 0.03 : Math.max(0, 1 - Math.max(0, since - def.claque.telegraph - 0.7) / 0.25), side = i % 2 ? 1 : -1;
        img.setPosition(p.x, p.y + 4).setAngle(side * 64 * (1 - up)).setScale(1, 0.62 + up * 0.38).setDepth(up > 0.1 ? p.y : floor + 0.2);
        if (up <= 0.1) marks.fillStyle(0x1e1432, 0.25).fillEllipse(p.x + side * 40, p.y - 14, 84, 18);
      });
      if (g.kind === 'jets') g.spots.forEach((_, i) => { const k = g.wait[i]! > def.jets.every - def.jets.telegraph ? Math.sin(clock * 46) * 0.06 : 0; images[i]!.setScale(1 + k, 1 - k); });
      if (g.kind !== 'rouleau') continue;
      const img = images[0]!, r = g.roll, l = g.lane!;
      img.setVisible(r !== null);
      if (!r) continue;
      const a = r.back ? { x: l.toX, y: l.toY } : { x: l.x, y: l.y }, b = r.back ? { x: l.x, y: l.y } : { x: l.toX, y: l.toY }, full = Math.hypot(b.x - a.x, b.y - a.y);
      const q = rollAt(g), p = toScreen(q.x, q.y), angle = Math.atan2(b.y - a.y, b.x - a.x), k = 1 - Math.max(0, r.t) / def.rouleau.telegraph;
      lane(q.x, q.y, angle, Math.max(1, full - r.d), def.rouleau.width, r.t > 0 ? k : 1);
      const size = def.rouleau.width / 100, dir = toScreen(b.x - a.x, b.y - a.y).x >= 0 ? 1 : -1;
      marks.fillStyle(0x1e1432, 0.4).fillEllipse(p.x, p.y + 4, 104 * size, 46 * size);
      // Il arrive par-dessus la haie, puis roule.
      const drop = r.t > 0 ? (1 - Math.min(1, k * 1.4)) ** 2 * 260 : Math.abs(Math.sin(clock * 13)) * 6;
      img.setPosition(p.x, p.y - 46 * size - drop).setDepth(p.y + 8).setScale(size).setRotation(r.t > 0 ? Math.sin(clock * 30) * 0.06 : (r.d / (def.rouleau.width / 2)) * dir);
    }
  }
}
