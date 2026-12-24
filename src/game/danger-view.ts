import type Phaser from 'phaser';
import { edges, gap, hatch, outline, STEP, URGENT, type Shape } from './danger-shapes';

const DANGER = 0xff5a1f, DARK = 0x8a1c00;
/** Le remplissage se dessine en petit : les bords nets viennent du contour. */
const SCALE = 0.5;
/** Dans la foule, seules les zones à cette distance du héros le menacent. */
const NEAR = 46;

/** Toutes les annonces de danger d'une image. Celles qui se recouvrent se fondent ; la plus urgente garde son bord entier, plus épais. */
export class DangerLayer {
  private readonly shapes: Shape[] = [];
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly rims: Phaser.GameObjects.Graphics;
  private readonly pen: Phaser.GameObjects.Graphics;
  private readonly grown: Phaser.GameObjects.Graphics;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly rush: Phaser.GameObjects.Graphics;
  private readonly fade: Phaser.GameObjects.Graphics;
  /** De 0 à 1 : plus les zones sont nombreuses, plus celles qui ne pressent pas s'effacent. */
  private busy = 0;
  private readonly wash: Phaser.GameObjects.RenderTexture;

  constructor(scene: Phaser.Scene, floor: number) {
    this.wash = scene.add.renderTexture(0, 0, 640, 360).setOrigin(0, 0).setScale(1 / SCALE).setDepth(floor + 0.4).setVisible(false);
    this.lines = scene.add.graphics().setDepth(floor + 0.5);
    // Le contour passe au-dessus des personnages : une mêlée ne doit pas cacher le danger.
    this.rims = scene.add.graphics().setDepth(99999);
    this.pen = scene.make.graphics({}, false);
    this.grown = scene.make.graphics({}, false);
    this.veil = scene.make.graphics({}, false);
    this.rush = scene.make.graphics({}, false);
    this.fade = scene.make.graphics({}, false);
  }

  disc(x: number, y: number, r: number, k: number, inner = 0): void { this.shapes.push({ x, y, k: Math.max(0, Math.min(1, k)), r, inner, len: 0 }); }
  lane(x: number, y: number, angle: number, len: number, width: number, k: number): void {
    if (len > 0) this.shapes.push({ x, y, k: Math.max(0, Math.min(1, k)), len, half: width / 2, cos: Math.cos(angle), sin: Math.sin(angle) });
  }

  /** À appeler une fois toutes les zones de l'image annoncées. */
  render(view: Phaser.Geom.Rectangle, boost: number, dt: number, hero: { x: number; y: number }, boss: boolean): void {
    const { lines, rims, pen, grown, veil, rush, fade, wash } = this;
    lines.clear(); rims.clear();
    const all = this.shapes.filter((s) => { const r = s.len || ('r' in s ? s.r : 0), x = s.x - s.y, y = (s.x + s.y) / 2; return x + r * 1.5 + 60 > view.x && x - r * 1.5 - 60 < view.right && y + r + 60 > view.y && y - r - 60 < view.bottom; });
    this.shapes.length = 0;
    wash.setVisible(all.length > 0);
    // Une ou deux zones restent bien marquées. À partir de cinq, il ne reste en plein que celles qui vont toucher le héros.
    // Un boss dessine ses propres figures, à lire en entier : elles s'effacent moins.
    const crowd = Math.max(0, Math.min(1, (all.length - 2) / (boss ? 5 : 3))) * (boss ? 0.75 : 1);
    this.busy += (crowd - this.busy) * (1 - Math.exp(-9 * dt));
    if (all.length === 0) return;
    const busy = this.busy, near = (s: Shape) => gap(s, hero.x, hero.y) < NEAR, isHot = (s: Shape) => s.k >= URGENT && (busy < 0.8 || near(s));

    const w = Math.ceil(view.width * SCALE) + 2, h = Math.ceil(view.height * SCALE) + 2;
    if (Math.abs(wash.width - w) > 3 || Math.abs(wash.height - h) > 3) wash.setSize(w, h);
    pen.clear().fillStyle(DANGER, 1); grown.clear().fillStyle(DANGER, 1); veil.clear().fillStyle(0xffffff, 0.5).fillRect(0, 0, wash.width, wash.height);
    rush.clear().fillStyle(DANGER, 1); fade.clear().fillStyle(0xffffff, busy * 0.82).fillRect(0, 0, wash.width, wash.height);
    const fill = (g: Phaser.GameObjects.Graphics, s: Shape): void => {
      const [outer, hole] = edges(s), path = (l: number[]) => { const pts: { x: number; y: number }[] = []; for (let i = 0; i < l.length; i += 2) pts.push({ x: (l[i]! - l[i + 1]! - view.x) * SCALE, y: ((l[i]! + l[i + 1]!) / 2 - view.y) * SCALE }); return pts; };
      g.fillPoints((hole ? [...path(outer!), ...path(hole).reverse()] : path(outer!)) as Phaser.Math.Vector2[], true);
    };
    for (const s of all) {
      fill(pen, s);
      // La couleur gagne du terrain jusqu'au coup : du centre, du départ, ou du refuge d'un anneau.
      if (s.k > 0.01) fill(isHot(s) ? rush : grown, 'r' in s ? { ...s, r: s.inner + (s.r - s.inner) * s.k } : { ...s, len: s.len * s.k });
    }
    wash.setPosition(view.x, view.y).setAlpha(Math.min(1, 0.5 + boost));
    wash.clear().draw(pen).erase(veil).draw(grown).erase(fade).draw(rush).render();

    const urgent = all.filter(isHot), line = (x: number, a: number, b: number) => lines.lineBetween(x - a, (x + a) / 2, x - b, (x + b) / 2);
    // Dans la foule, les hachures ne restent que sur ce qui presse, et une sur deux.
    hatch(all.filter((s) => !isHot(s)), (x, a, b) => {
      const alpha = Math.max(0, 1 - busy * (Math.round(x / STEP) % 2 ? 1.3 : 1));
      if (alpha > 0.04) { lines.lineStyle(3 - busy, DANGER, alpha); line(x, a, b); }
    });
    hatch(urgent, (x, a, b) => {
      const alpha = Math.round(x / STEP) % 2 ? 1 - busy : 1;
      if (alpha > 0.04) { lines.lineStyle(3, DANGER, alpha); line(x, a, b); }
    });
    for (const s of all) {
      const hot = isHot(s), pale = near(s) ? 0.5 : 0.8;
      for (const l of outline(s, hot ? urgent : all)) {
        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i < l.length; i += 2) pts.push({ x: l[i]! - l[i + 1]!, y: (l[i]! + l[i + 1]!) / 2 });
        lines.lineStyle(hot ? 8 - busy * 2 : 4 - busy * 2, hot ? DARK : busy > 0.5 ? DANGER : DARK, hot ? 1 : 1 - busy * pale).strokePoints(pts as Phaser.Math.Vector2[]);
        if (hot) lines.lineStyle(5 - busy, DANGER, 1).strokePoints(pts as Phaser.Math.Vector2[]);
        // Dans la foule, seul le bord qui presse se devine encore par-dessus les personnages.
        const over = hot ? 1 - busy * 0.6 : 0.9 * (1 - busy);
        if (over > 0.04) rims.lineStyle(hot ? 5 - busy * 2 : 3, DANGER, over).strokePoints(pts as Phaser.Math.Vector2[]);
      }
    }
  }
}
