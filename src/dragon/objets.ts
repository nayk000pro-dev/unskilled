/** Murets, plantes, bêtes, objets, énigmes, pièges et ciels, tirés de la planche refaite par `outils/dessins/objets.mjs`. */
import * as Phaser from 'phaser';
import HEROS from './heros.json';
import OBJETS from './objets.json';

/** Place dans la planche, taille, point d'appui dans l'image, puis en part de l'image du jeu. */
type Art = [number, number, number, number, number, number, number, number];
const ART = OBJETS as unknown as Record<string, Art>, ZOOM = 2;

export const isProp = (key: string): boolean => key in ART || key.startsWith('faille_') || key.startsWith('silhouette');
/** Petites choses qui volent et changent de taille : leurs pixels restent carrés. */
export const LOOSE = new Set(['piece', 'gemme', 'plume_noire', 'gros_flocon', 'souffle', 'jet_mer', 'poulpe', 'tong', 'fantome', 'brin_potager', 'brin_neiges', 'brin_plage', 'pollen', 'chunk']);

type Pen = CanvasRenderingContext2D;
function board(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Pen) => void): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  tex.context.imageSmoothingEnabled = false;
  draw(tex.context);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
const source = (scene: Phaser.Scene, key: string) => scene.textures.get(key).getSourceImage() as HTMLImageElement;
/** Assez grand pour que l'appui tombe à la bonne part de l'image. */
const span = (before: number, after: number, at: number) => Math.ceil(Math.max(at > 0 ? before / at : 0, at < 1 ? after / (1 - at) : 0) / 2) * 2;

/** Remplace les images au trait. À appeler avant d'en poser une seule, et après les haies. */
export function dressProps(scene: Phaser.Scene, sheet: string): void {
  const art = source(scene, sheet);
  for (const [key, [x, y, w, h, ox, oy, fx, fy]] of Object.entries(ART)) {
    const left = ox * ZOOM, top = oy * ZOOM, W = span(left, w * ZOOM - left, fx), H = span(top, h * ZOOM - top, fy);
    board(scene, key, W, H, (c) => c.drawImage(art, x, y, w, h, Math.round(W * fx - left), Math.round(H * fy - top), w * ZOOM, h * ZOOM));
  }
  // La haie fendue est la vraie haie, avec la lumière qui passe : `foot` est sa ligne de sol, comme dans ArenaScene.
  const [x, y, w, h, ox, oy] = ART.fente!;
  for (const [region, foot] of [['potager', 71 / 104], ['neiges', 83 / 116], ['plage', 79 / 112]] as const) {
    const wall = source(scene, region === 'potager' ? 'haie' : `haie_${region}`);
    board(scene, `faille_${region}`, wall.width, wall.height, (c) => {
      c.drawImage(wall, 0, 0);
      c.drawImage(art, x, y, w, h, Math.round(wall.width / 2 - ox * ZOOM), Math.round(wall.height * foot) - (23 + oy) * ZOOM, w * ZOOM, h * ZOOM);
    });
  }
}

/** Les doubles de la Faucheuse : son image et sa faux, noyées de nuit et bordées de lilas. */
export function dressShades(scene: Phaser.Scene, body: string, arms: string): void {
  const { heros, armes } = HEROS as unknown as Record<string, Record<string, number[]>>, W = 72, H = 64, X = 34, Y = 56;
  for (const [key, look] of [['silhouette', 'faucheuse_faux'], ['silhouette_aventurier', 'sweat_faux']] as const) {
    const small = document.createElement('canvas'); small.width = W; small.height = H;
    const c = small.getContext('2d', { willReadFrequently: true })!;
    for (const [img, n] of [[source(scene, body), heros![look]!], [source(scene, arms), armes!.origine_faux!]] as const) c.drawImage(img, n[0]!, n[1]!, n[2]!, n[3]!, X - n[4]!, Y - n[5]!, n[2]!, n[3]!);
    const image = c.getImageData(0, 0, W, H), d = image.data, was = d.slice(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && was[(y * W + x) * 4 + 3]! > 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = (y * W + x) * 4, inside = on(x, y), edge = !inside && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)), light = was[q]! * 0.3 + was[q + 1]! * 0.59 + was[q + 2]! * 0.11;
      if (inside || edge) d.set(edge || light > 190 ? [215, 194, 255, 255] : light > 95 ? [67, 48, 122, 255] : [42, 22, 80, 255], q);
    }
    c.putImageData(image, 0, 0);
    const w = span(X * ZOOM, (W - X) * ZOOM, 0.5), h = span(Y * ZOOM, (H - Y) * ZOOM, 0.92);
    board(scene, key, w, h, (to) => to.drawImage(small, w / 2 - X * ZOOM, Math.round(h * 0.92) - Y * ZOOM, W * ZOOM, H * ZOOM));
  }
}
