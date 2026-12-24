/**
 * Sorts, tirs et signaux en pixel art.
 * Une passe juste avant l'affichage choisit l'image dessinée pour l'angle voulu, puis remet tout en place :
 * le jeu continue de tourner et d'agrandir ses images comme avant, sans savoir qu'elles sont dessinées.
 */
import * as Phaser from 'phaser';
import { frameFor } from './angle';
import { LOOSE } from './objets';
import SORTS from './sorts.json';

/** `at` : place de chaque image dans la planche. `turn` : l'angle se compte au sol ou à l'écran. */
interface Art { w: number; h: number; at: number[]; turn?: string; /** Les images ne couvrent qu'un demi-tour. */ half?: number; /** L'image montre une vraie portée : sa taille ne s'arrondit pas. */ free?: number; /** Une autre image quand elle est très petite, ou très grande, et le seuil. */ small?: [string, number]; big?: [string, number] }
type Img = Phaser.GameObjects.Image;
const ART = SORTS as unknown as Record<string, Art>, ZOOM = 2, ROW = 8, PLAIN: Art = { w: 1, h: 1, at: [0, 0] };

export const isDrawn = (key: string): boolean => key in ART;

/** Remplace les images au trait par celles de la planche. À appeler avant d'en poser une seule. */
export function dressSpells(scene: Phaser.Scene, sheet: string): void {
  const art = scene.textures.get(sheet).getSourceImage() as HTMLImageElement;
  for (const [key, a] of Object.entries(ART)) {
    const n = a.at.length / 2, w = a.w * ZOOM, h = a.h * ZOOM;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, w * Math.min(n, ROW), h * Math.ceil(n / ROW))!, c = tex.context;
    c.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i++) {
      const x = (i % ROW) * w, y = Math.floor(i / ROW) * h;
      c.drawImage(art, a.at[i * 2]!, a.at[i * 2 + 1]!, a.w, a.h, x, y, w, h);
      if (n > 1) tex.add(i, 0, x, y, w, h);
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

interface Kept { img: Img; key: string; x: number; y: number; r: number; sx: number; sy: number; ox: number; oy: number }

/** Une taille ronde : moitié, simple, double… Les pixels restent carrés. */
const round = (v: number): number => Math.sign(v) * (Math.abs(v) < 0.75 ? 0.5 : Math.max(1, Math.round(Math.abs(v) - 0.1)));

/** Une couche de tracés, rendue à demi-taille puis agrandie sans lissage : un point tracé vaut un pixel dessiné. */
class Coarse {
  private readonly board: Phaser.GameObjects.RenderTexture;
  constructor(scene: Phaser.Scene, private readonly pen: Phaser.GameObjects.Graphics) {
    this.board = scene.add.renderTexture(0, 0, 640, 360).setOrigin(0, 0).setScale(ZOOM).setDepth(pen.depth).setVisible(false);
    this.board.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    // Plus fin qu'un pixel dessiné, un trait se briserait en pointillés.
    const style = pen.lineStyle.bind(pen);
    pen.lineStyle = (width, color, alpha) => style(Math.max(ZOOM, width), color, alpha);
  }
  render(x: number, y: number, w: number, h: number): void {
    const { pen, board } = this, any = pen.commandBuffer.length > 0;
    board.setVisible(any);
    pen.setVisible(false);
    if (!any) return;
    if (board.width !== w || board.height !== h) board.setSize(w, h);
    // Calée sur la grille du monde : le tracé ne scintille pas quand la caméra glisse.
    board.setPosition(x, y).setDepth(pen.depth);
    pen.setScale(1 / ZOOM).setPosition(-x / ZOOM, -y / ZOOM);
    board.clear().draw(pen).render();
    pen.setScale(1).setPosition(0, 0);
  }
}

/** `pens` : les couches de tracés à remettre sur la grille. */
export function wearSpells(scene: Phaser.Scene, pens: Phaser.GameObjects.Graphics[]): void {
  const boards = pens.map((g) => new Coarse(scene, g)), kept: Kept[] = [];
  scene.sys.events.on(Phaser.Scenes.Events.PRE_RENDER, () => {
    const cam = scene.cameras.main, even = (v: number) => Math.floor(v / ZOOM) * ZOOM;
    const w = Math.ceil(cam.width / cam.zoom / ZOOM) + 2, h = Math.ceil(cam.height / cam.zoom / ZOOM) + 2;
    const left = even(cam.scrollX + (cam.width - cam.width / cam.zoom) / 2), top = even(cam.scrollY + (cam.height - cam.height / cam.zoom) / 2);
    for (const b of boards) b.render(left, top, w, h);
    for (const o of scene.children.list) {
      const img = o as Img;
      if (!img.visible || !img.texture) continue;
      const key = img.texture.key;
      let a: Art | undefined = ART[key] ?? (LOOSE.has(key) ? PLAIN : undefined);
      if (!a) continue;
      kept.push({ img, key, x: img.x, y: img.y, r: img.rotation, sx: img.scaleX, sy: img.scaleY, ox: img.originX, oy: img.originY });
      let size = Math.abs(img.scaleX);
      const other = a.small && size < a.small[1] ? a.small : a.big && size > a.big[1] * 0.6 ? a.big : null;
      // La taille voulue, comptée dans la nouvelle image.
      if (other) { size /= other[1]; a = ART[other[0]]!; img.setTexture(other[0]).setScale(size); }
      if (a.turn) {
        const n = a.at.length / 2;
        if (n > 1) img.setFrame(a.half ? frameFor(img.rotation, n * 2, a.turn === 'sol') % n : frameFor(img.rotation, n, a.turn === 'sol'), false, false);
        img.setRotation(0).setOrigin(0.5, 0.5);
      }
      // Un éclat grossi deviendrait une grosse croix : il garde ses petits pixels.
      const most = img.texture.key === 'brillant' ? 1 : 9, fit = (v: number) => Math.max(-most, Math.min(most, round(v)));
      if (!a.free) img.setScale(fit(img.scaleX), fit(img.scaleY));
      img.setPosition(Math.round(img.x), Math.round(img.y));
    }
  });
  scene.sys.events.on(Phaser.Scenes.Events.RENDER, () => {
    for (const k of kept) (k.img.texture.key === k.key ? k.img : k.img.setTexture(k.key)).setPosition(k.x, k.y).setRotation(k.r).setScale(k.sx, k.sy).setOrigin(k.ox, k.oy);
    kept.length = 0;
  });
}
