import type Phaser from 'phaser';
import { TILE } from '../core/map';
import { ARENA } from '../core/world';
import { toScreen } from './iso';

/**
 * Visuels vectoriels dessinés par code. Pour passer à des sprites, charger des images
 * sous les mêmes clés ('hero', 'navet', ...) avant d'appeler makeTextures.
 */
export const INK = '#2b1d3a';

export function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const c = tex.context;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 4;
  c.strokeStyle = INK;
  sight = [];
  draw(c);
  if (sight.length > 0) gaze.set(key, sight);
  sight = null;
  tex.refresh();
}

/** Morceau d'un dessin articulé. `extra` : absent du dessin complet, montré seulement par l'animation (bouche ouverte, yeux clos). */
export type Layer = (id: string, draw: () => void, extra?: boolean) => void;
/** Les morceaux de chaque image articulée, du fond vers l'avant. */
export const PARTS = new Map<string, string[]>();

/** Dessine l'image entière, puis chacun de ses morceaux seul, dans le même cadre : `<clé>#<morceau>`. */
export function makeParts(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, on: Layer) => void): void {
  const ids: string[] = [];
  const only = (c: CanvasRenderingContext2D, part: string | null): Layer => (id, piece, extra) => {
    if (part === null) ids.push(id);
    if (part === null ? extra : part !== id) return;
    c.save(); piece(); c.restore();
  };
  make(scene, key, w, h, (c) => draw(c, only(c, null)));
  if (ids.length === 0) return;
  for (const id of ids) { make(scene, `${key}#${id}`, w, h, (c) => draw(c, only(c, id))); gaze.delete(`${key}#${id}`); }
  PARTS.set(key, ids);
}

/** Yeux fermés et yeux plissés de douleur, communs aux boss. */
export function lids(c: CanvasRenderingContext2D, on: Layer, at: readonly (readonly [number, number])[], r: number, skin: string): void {
  on('clos', () => { for (const [x, y] of at) { c.fillStyle = skin; c.beginPath(); c.ellipse(x, y, r + 1, r + 1, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x, y - r * 0.35, r * 0.85, 0.3, Math.PI - 0.3); c.stroke(); } }, true);
  on('aie', () => at.forEach(([x, y], i) => { const s = i ? 1 : -1; c.fillStyle = skin; c.beginPath(); c.ellipse(x, y, r + 1, r + 1, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + s * r * 0.8, y - r * 0.7); c.lineTo(x - s * r * 0.7, y); c.lineTo(x + s * r * 0.8, y + r * 0.7); c.stroke(); }), true);
}

/** Grande bouche ouverte, langue comprise. */
export function shout(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  blob(c, x, y, rx, ry, '#7a2344'); c.save(); c.beginPath(); c.ellipse(x, y, rx - 1.5, ry - 1.5, 0, 0, 7); c.clip(); c.fillStyle = '#ff9fb4'; c.beginPath(); c.ellipse(x, y + ry * 0.75, rx * 0.7, ry * 0.55, 0, 0, 7); c.fill(); c.restore();
}

/** Où sont les yeux de chaque image : de quoi les fermer, pour cligner ou dormir. */
interface Look { x: number; y: number; gap: number; size: number }
let sight: Look[] | null = null;
const gaze = new Map<string, Look[]>();

/** Ajoute à chaque image qui a des yeux sa jumelle aux yeux clos, `<clé>_clin`. À appeler une fois toutes les images faites. */
export function makeBlinks(scene: Phaser.Scene): void {
  for (const [key, looks] of [...gaze]) {
    const source = (scene.textures.get(key) as Phaser.Textures.CanvasTexture).canvas;
    make(scene, `${key}_clin`, source.width, source.height, (c) => {
      c.drawImage(source, 0, 0);
      for (const l of looks) {
        // La couleur de la paupière est celle qui revient le plus autour des yeux : une ombre ou une mèche ne compte pas.
        const near = [-1, 1].flatMap((s) => [[0, 7.5], [0, 6.5], [-s * 5, 0], [-s * 5, 4], [-s * l.gap / l.size, 0]].map(([dx, dy]) => c.getImageData(Math.round(l.x + s * l.gap + dx! * l.size), Math.round(l.y + dy! * l.size), 1, 1).data));
        const far = (p: Uint8ClampedArray) => near.reduce((sum, q) => sum + Math.min(90, Math.abs(p[0]! - q[0]!) + Math.abs(p[1]! - q[1]!) + Math.abs(p[2]! - q[2]!)), p[0]! + p[1]! + p[2]! < 160 ? 1e4 : 0);
        const [r, g, b] = near.reduce((best, p) => (far(p) < far(best) ? p : best));
        for (const s of [-1, 1]) {
          const x = l.x + s * l.gap;
          c.fillStyle = `rgb(${r},${g},${b})`; c.beginPath(); c.ellipse(x, l.y, 4.2 * l.size, 5.6 * l.size, 0, 0, Math.PI * 2); c.fill();
          c.lineWidth = 2.5 * l.size; c.beginPath(); c.arc(x, l.y - 1.5 * l.size, 3.8 * l.size, 0.35, 2.8); c.stroke();
        }
      }
    });
  }
  gaze.clear();
}

/** Chiffres blancs cernés, tous de même largeur : une seule image, teintée à l'affichage. */
export const DIGIT = { w: 30, h: 46, step: 21 };
export function makeDigits(scene: Phaser.Scene, size: number): void {
  make(scene, 'chiffres', DIGIT.w * 10, DIGIT.h, (c) => {
    c.font = `bold ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) { const x = (i + 0.5) * DIGIT.w, y = DIGIT.h / 2 + 1; c.strokeText(String(i), x, y); c.fillText(String(i), x, y); }
  });
}

export function blob(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.stroke();
}

export function eyes(c: CanvasRenderingContext2D, x: number, y: number, gap: number, angry: boolean): void {
  if (sight) { const m = c.getTransform(); sight.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, gap: gap * m.a, size: Math.abs(m.a) }); }
  for (const s of [-1, 1]) {
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(x + s * gap, y, 3, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    if (angry) {
      c.beginPath();
      c.moveTo(x + s * (gap + 6), y - 10);
      c.lineTo(x + s * (gap - 4), y - 6);
      c.stroke();
    }
  }
}

export const DANGER_CSS = '#ff5a1f';
export const ELEMENT_CSS = { cold: '#9be7ff', lightning: '#ffee5c', poison: '#8ed63f' };

/** Sol de l'arène, cuit une fois. L'image se place au centre (0, 0) du monde. */
export function makeFloor(scene: Phaser.Scene): string {
  const w = ARENA * 4 + 20, h = ARENA * 2 + 20;
  make(scene, 'floor', w, h, (c) => {
    c.translate(w / 2, h / 2);
    const quad = (x: number, y: number, size: number) => {
      c.beginPath();
      for (const [dx, dy] of [[0, 0], [size, 0], [size, size], [0, size]] as const) {
        const p = toScreen(x + dx, y + dy);
        c.lineTo(p.x, p.y);
      }
      c.closePath();
    };
    quad(-ARENA, -ARENA, ARENA * 2);
    c.fillStyle = '#67b573';
    c.fill();
    c.fillStyle = '#5da86a';
    const tile = 124;
    const n = (ARENA * 2) / tile;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if ((i + j) % 2 === 0) continue;
        quad(-ARENA + i * tile, -ARENA + j * tile, tile);
        c.fill();
      }
    }
    quad(-ARENA, -ARENA, ARENA * 2);
    c.lineWidth = 10;
    c.stroke();
  });
  return 'floor';
}

/** Contour tracé, rempli puis encré. */
export function shape(c: CanvasRenderingContext2D, color: string, path: () => void): void {
  c.beginPath(); path(); c.closePath(); c.fillStyle = color; c.fill(); c.stroke();
}

/** Capuche pointue de la Faucheuse, ses deux mèches et son fermoir. */
export function hood(c: CanvasRenderingContext2D): void {
  for (const s of [-1, 1]) shape(c, '#ffffff', () => { c.moveTo(30 + s * 10, 15); c.quadraticCurveTo(30 + s * 19, 26, 30 + s * 14, 41); c.quadraticCurveTo(30 + s * 11, 30, 30 + s * 4, 17); });
  shape(c, '#41296f', () => { c.moveTo(10, 36); c.quadraticCurveTo(5, 12, 24, 5); c.quadraticCurveTo(33, 1, 47, 2); c.quadraticCurveTo(42, 7, 45, 11); c.quadraticCurveTo(55, 20, 50, 36); c.quadraticCurveTo(46, 17, 30, 16); c.quadraticCurveTo(15, 17, 10, 36); });
  c.save(); c.strokeStyle = '#d7c2ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(13, 31); c.quadraticCurveTo(17, 20, 30, 19); c.quadraticCurveTo(43, 20, 47, 31); c.stroke(); c.restore();
}

/** Sol d'une salle, cuit une fois. `solid` dit si une case de la salle est un mur. */
/** Eau d'une salle : les cases voisines ne font qu'une mare, avec une berge claire et un trait sombre. */
function drawPond(c: CanvasRenderingContext2D, size: number, pond: (i: number, j: number) => boolean, region: string): void {
  const [bank, deep, light, foam] = region === 'neiges' ? ['#eef6ff', '#3f7fb0', '#6db4da', '#dff3ff'] : region === 'plage' ? ['#f3dcb2', '#2f9db8', '#5fcbd0', '#fff9ea'] : ['#a07a4c', '#3a86a8', '#62b3c4', '#cdeef0'];
  const cells: [number, number][] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (pond(i, j)) cells.push([i, j]);
  if (cells.length === 0) return;
  // Un disque par coin et par case : les bords s'arrondissent, et tout se rejoint.
  const pool = (inset: number) => {
    c.beginPath();
    for (const [i, j] of cells) {
      const x0 = i + inset * (pond(i - 1, j) ? -0.05 : 1), x1 = i + 1 - inset * (pond(i + 1, j) ? -0.05 : 1), y0 = j + inset * (pond(i, j - 1) ? -0.05 : 1), y1 = j + 1 - inset * (pond(i, j + 1) ? -0.05 : 1), r = 0.34;
      // Coin arrondi seulement s'il donne sur la terre.
      const soft = (di: number, dj: number) => !pond(i + di, j) && !pond(i, j + dj);
      const at = (x: number, y: number) => toScreen(x * TILE, y * TILE);
      const corner = (x: number, y: number, sx: number, sy: number, round: boolean, first: 'x' | 'y') => {
        if (!round) { const p = at(x, y); c.lineTo(p.x, p.y); return; }
        const a = first === 'x' ? at(x + sx * r, y) : at(x, y + sy * r), b = first === 'x' ? at(x, y + sy * r) : at(x + sx * r, y), m = at(x, y);
        c.lineTo(a.x, a.y); c.quadraticCurveTo(m.x, m.y, b.x, b.y);
      };
      const start = at((x0 + x1) / 2, y0);
      c.moveTo(start.x, start.y);
      corner(x1, y0, -1, 1, soft(1, -1), 'x'); corner(x1, y1, -1, -1, soft(1, 1), 'y'); corner(x0, y1, 1, -1, soft(-1, 1), 'x'); corner(x0, y0, 1, 1, soft(-1, -1), 'y');
      c.closePath();
    }
  };
  c.save(); c.lineJoin = 'round';
  pool(0.04); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.fillStyle = bank!; c.fill(); c.strokeStyle = bank!; c.lineWidth = 3; c.stroke();
  pool(0.16); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = deep!; c.fill();
  pool(0.16); c.clip();
  // L'eau s'éclaircit vers le large.
  pool(0.3); c.fillStyle = light!; c.fill();
  c.strokeStyle = foam!; c.lineCap = 'round';
  for (const [i, j] of cells) {
    const p = toScreen((i + 0.5) * TILE, (j + 0.5) * TILE), s = ((i * 7 + j * 13) % 5) * 5 - 10;
    c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - 18 + s, p.y - 3); c.quadraticCurveTo(p.x - 6 + s, p.y - 9, p.x + 6 + s, p.y - 3); c.quadraticCurveTo(p.x + 15 + s, p.y + 2, p.x + 24 + s, p.y - 3); c.stroke();
    if ((i * 5 + j * 3) % 4 === 0) {
      c.lineWidth = 2.5; c.strokeStyle = INK;
      if (region === 'potager') { blob(c, p.x - 10, p.y + 10, 12, 6, '#7fbf6a'); blob(c, p.x - 7, p.y + 6, 4, 4, '#f7b7d2'); }
      else if (region === 'neiges') shapeIce(c, p.x - 4, p.y + 8);
      c.strokeStyle = foam!;
    }
  }
  c.restore();
}

function shapeIce(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.beginPath(); c.moveTo(x - 18, y); c.lineTo(x - 6, y - 8); c.lineTo(x + 14, y - 6); c.lineTo(x + 19, y + 2); c.lineTo(x + 2, y + 8); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.stroke();
}

export function makeRoomFloor(scene: Phaser.Scene, key: string, size: number, solid: (i: number, j: number) => boolean, random: () => number, path: (i: number, j: number) => boolean = () => false, region = 'potager', pond: (i: number, j: number) => boolean = () => false): void {
  const snow = region === 'neiges', sand = region === 'plage';
  const w = size * TILE * 2, h = size * TILE;
  make(scene, key, w, h, (c) => {
    c.translate(w / 2, 0);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        if (solid(i, j)) continue;
        c.beginPath();
        for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
          const p = toScreen((i + dx) * TILE, (j + dy) * TILE);
          c.lineTo(p.x, p.y);
        }
        c.closePath();
        const trodden = path(i, j);
        c.fillStyle = trodden ? ((i + j) % 2 ? '#d3b98a' : '#dac194') : snow ? ((i + j) % 2 ? '#b4cbe4' : '#bdd3ea') : sand ? ((i + j) % 2 ? '#d6b087' : '#dcb890') : (i + j) % 2 ? '#64b071' : '#6bb877';
        c.fill();
        // Sans ce trait de même couleur, un liseré sombre apparaît entre les cases.
        c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.stroke();
        const m = toScreen((i + 0.5) * TILE, (j + 0.5) * TILE);
        const roll = random();
        if (trodden) {
          // Quelques pavés.
          c.fillStyle = 'rgba(122,92,62,0.3)';
          for (let k = 0; k < 2; k++) { c.beginPath(); c.ellipse(m.x + (random() - 0.5) * 66, m.y + (random() - 0.5) * 26, 8, 4, 0, 0, Math.PI * 2); c.fill(); }
        } else if (snow) {
          if (roll < 0.2) {
            // Congère.
            c.fillStyle = 'rgba(255,255,255,0.5)';
            c.beginPath(); c.ellipse(m.x, m.y, 40, 13, -0.3, 0, Math.PI * 2); c.fill();
          } else if (roll < 0.36) {
            // Traces de pas.
            c.fillStyle = 'rgba(88,118,160,0.4)';
            const s = random() < 0.5 ? -1 : 1;
            for (let k = -2; k < 3; k++) { c.beginPath(); c.ellipse(m.x + k * 13, m.y + k * 6.5 * s + (k % 2 ? 4 : -4), 4.5, 2.5, 0.4 * s, 0, Math.PI * 2); c.fill(); }
          } else if (roll < 0.62) {
            c.strokeStyle = 'rgba(96,128,172,0.4)'; c.lineWidth = 2;
            for (let k = 0; k < 2; k++) { const x = m.x + (random() - 0.5) * 56, y = m.y + (random() - 0.5) * 22; c.beginPath(); c.moveTo(x - 12, y); c.quadraticCurveTo(x, y - 6, x + 12, y); c.stroke(); }
          }
        } else if (sand) {
          if (roll < 0.34) {
            // Rides du vent.
            c.strokeStyle = 'rgba(166,122,84,0.45)'; c.lineWidth = 2.5;
            for (let k = -1; k < 2; k++) { const x = m.x + k * 6, y = m.y + k * 9; c.beginPath(); c.moveTo(x - 30, y); c.quadraticCurveTo(x - 15, y - 7, x, y); c.quadraticCurveTo(x + 15, y + 7, x + 30, y); c.stroke(); }
          } else if (roll < 0.46) {
            // Coquillages.
            for (let k = 0; k < 2; k++) { const x = m.x + (random() - 0.5) * 60, y = m.y + (random() - 0.5) * 24; c.fillStyle = k ? '#f3dfe6' : '#efe3c8'; c.beginPath(); c.arc(x, y, 5, Math.PI, 0); c.lineTo(x, y + 4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(120,84,72,0.6)'; c.lineWidth = 1.5; c.stroke(); }
          } else if (roll < 0.56) {
            // Pas dans le sable.
            c.fillStyle = 'rgba(158,114,78,0.45)';
            const s = random() < 0.5 ? -1 : 1;
            for (let k = -2; k < 3; k++) { c.beginPath(); c.ellipse(m.x + k * 13, m.y + k * 6.5 * s + (k % 2 ? 4 : -4), 5, 2.8, 0.4 * s, 0, Math.PI * 2); c.fill(); }
          } else if (roll < 0.74) {
            c.fillStyle = 'rgba(160,116,80,0.5)';
            for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(m.x + (random() - 0.5) * 70, m.y + (random() - 0.5) * 30, 1.6, 0, Math.PI * 2); c.fill(); }
          }
        } else if (roll < 0.16) {
          // Rang de terre retournée.
          c.fillStyle = 'rgba(122,84,52,0.35)';
          c.beginPath(); c.ellipse(m.x, m.y, 40, 14, -0.46, 0, Math.PI * 2); c.fill();
        } else if (roll < 0.34) {
          for (let k = 0; k < 3; k++) {
            const x = m.x + (random() - 0.5) * 60, y = m.y + (random() - 0.5) * 24;
            c.fillStyle = ['#f7b7d2', '#fff3b0', '#ffffff'][k]!;
            c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
          }
        } else if (roll < 0.6) {
          c.strokeStyle = 'rgba(47,107,79,0.55)'; c.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            const x = m.x + (random() - 0.5) * 56, y = m.y + (random() - 0.5) * 22;
            c.beginPath(); c.moveTo(x - 3, y - 6); c.lineTo(x, y); c.lineTo(x + 3, y - 6); c.stroke();
          }
        }
      }
    }
    drawPond(c, size, pond, region);
  });
}

export function makeTextures(scene: Phaser.Scene): void {
  make(scene, 'shadow', 48, 24, (c) => {
    c.fillStyle = 'rgba(30,20,50,0.28)';
    c.beginPath();
    c.ellipse(24, 12, 22, 11, 0, 0, Math.PI * 2);
    c.fill();
  });

  make(scene, 'hero', 60, 72, (c) => {
    blob(c, 21, 64, 8, 5, '#5a3b2e');
    blob(c, 39, 64, 8, 5, '#5a3b2e');
    blob(c, 30, 48, 18, 17, '#2f8fb8');
    c.fillStyle = '#f2c14e';
    c.fillRect(14, 50, 32, 6);
    blob(c, 30, 25, 19, 18, '#f6c9a0');
    c.beginPath();
    c.arc(30, 24, 20, Math.PI, 0);
    c.quadraticCurveTo(30, 12, 10, 24);
    c.closePath();
    c.fillStyle = '#7c5cc4';
    c.fill();
    c.stroke();
    eyes(c, 30, 29, 7, false);
  });

  // Tisse-Vent : capuche verte, écharpe claire, silhouette plus fine que le Briselame.
  make(scene, 'hero_tisse_vent', 60, 72, (c) => {
    blob(c, 23, 65, 7, 4.5, '#6b4a34');
    blob(c, 37, 65, 7, 4.5, '#6b4a34');
    c.beginPath(); c.moveTo(18, 40); c.lineTo(42, 40); c.lineTo(46, 61); c.quadraticCurveTo(30, 67, 14, 61); c.closePath();
    c.fillStyle = '#3f9d7a'; c.fill(); c.stroke();
    blob(c, 30, 26, 17, 17, '#d9a47c');
    c.beginPath(); c.moveTo(11, 30); c.quadraticCurveTo(8, 6, 32, 3); c.quadraticCurveTo(53, 8, 49, 30); c.quadraticCurveTo(44, 16, 30, 16); c.quadraticCurveTo(16, 16, 11, 30); c.closePath();
    c.fillStyle = '#2f7f68'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(14, 39); c.quadraticCurveTo(30, 48, 46, 39); c.lineTo(45, 46); c.quadraticCurveTo(30, 54, 15, 46); c.closePath();
    c.fillStyle = '#fff3d6'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(15, 42); c.quadraticCurveTo(4, 46, 3, 58); c.quadraticCurveTo(12, 54, 18, 48); c.closePath(); c.fill(); c.stroke();
    eyes(c, 30, 29, 6.5, false);
  });
  make(scene, 'bow', 40, 72, (c) => {
    c.lineWidth = 2; c.strokeStyle = '#fff8ee';
    c.beginPath(); c.moveTo(12, 6); c.lineTo(12, 66); c.stroke();
    for (const [w, color] of [[9, INK], [4.5, '#c98a4b']] as const) {
      c.lineWidth = w; c.strokeStyle = color;
      c.beginPath(); c.moveTo(12, 6); c.quadraticCurveTo(44, 36, 12, 66); c.stroke();
    }
  });
  make(scene, 'fleche', 52, 16, (c) => {
    c.lineWidth = 6; c.beginPath(); c.moveTo(6, 8); c.lineTo(40, 8); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.beginPath(); c.moveTo(6, 8); c.lineTo(40, 8); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(50, 8); c.lineTo(37, 2); c.lineTo(37, 14); c.closePath(); c.fillStyle = '#ffe27a'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(12, 8); c.lineTo(4, 2); c.lineTo(3, 14); c.closePath(); c.fillStyle = '#7fdcc0'; c.fill(); c.stroke();
  });
  // Arc bandé : corde tirée et flèche encochée. L'arc est décalé de 32 px pour laisser la place à la corde.
  make(scene, 'bow_tendu', 78, 72, (c) => {
    c.lineWidth = 2.5; c.strokeStyle = '#fff8ee';
    c.beginPath(); c.moveTo(41, 9); c.lineTo(16, 36); c.lineTo(41, 63); c.stroke();
    for (const [w, color] of [[9, INK], [4.5, '#c98a4b']] as const) {
      c.lineWidth = w; c.strokeStyle = color;
      c.beginPath(); c.moveTo(41, 9); c.quadraticCurveTo(75, 36, 41, 63); c.stroke();
    }
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(16, 36); c.lineTo(64, 36); c.stroke();
    c.strokeStyle = '#fff3d6'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = '#ffe27a';
    c.beginPath(); c.moveTo(76, 36); c.lineTo(62, 29); c.lineTo(62, 43); c.closePath(); c.fill(); c.stroke();
  });
  // Flèche plantée : le bout est dans l'ennemi, seul l'arrière dépasse.
  make(scene, 'fleche_plantee', 32, 16, (c) => {
    c.lineWidth = 6; c.beginPath(); c.moveTo(8, 8); c.lineTo(32, 8); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = '#7fdcc0';
    c.beginPath(); c.moveTo(14, 8); c.lineTo(5, 2); c.lineTo(4, 14); c.closePath(); c.fill(); c.stroke();
  });
  // Trait de lumière : prolonge une flèche qui touche ou qui part.
  make(scene, 'trait', 120, 16, (c) => {
    for (const [h, color] of [[7, '#ffe27a'], [3.5, '#ffffff']] as const) {
      c.fillStyle = color;
      c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(80, 8 - h, 120, 8); c.quadraticCurveTo(80, 8 + h, 0, 8); c.fill();
    }
  });
  // Bombe d'élite : une petite citrouille renfrognée, mèche allumée.
  make(scene, 'bombe', 48, 58, (c) => {
    c.beginPath(); c.moveTo(24, 20); c.quadraticCurveTo(24, 8, 35, 9); c.lineWidth = 7; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#8a5a3a'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.5;
    blob(c, 24, 36, 18, 16, '#f08a2c');
    c.fillStyle = '#ffb25c'; c.beginPath(); c.ellipse(24, 36, 7, 15, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2; c.beginPath(); c.moveTo(12, 29); c.lineTo(20, 33); c.moveTo(36, 29); c.lineTo(28, 33); c.stroke();
    eyes(c, 24, 36, 6, true);
    c.beginPath(); c.moveTo(17, 46); c.lineTo(21, 43); c.lineTo(24, 46); c.lineTo(27, 43); c.lineTo(31, 46); c.stroke();
    blob(c, 36, 9, 4, 4, '#ffe27a');
  });
  // Plaques d'une élite cuirassée : acier bleuté riveté, puis la même fendue.
  for (const cracked of [false, true]) make(scene, cracked ? 'plaque_usee' : 'plaque', 44, 54, (c) => {
    c.beginPath(); c.moveTo(6, 8); c.quadraticCurveTo(22, 1, 38, 8); c.lineTo(37, 30); c.quadraticCurveTo(33, 44, 22, 50); c.quadraticCurveTo(11, 44, 7, 30); c.closePath();
    c.fillStyle = cracked ? '#9aa6c2' : '#c9d3e6'; c.fill(); c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(11, 12); c.lineTo(19, 9); c.lineTo(17, 38); c.lineTo(12, 30); c.closePath(); c.fill();
    c.lineWidth = 1.5; for (const [x, y] of [[12, 13], [32, 13], [22, 43]] as const) blob(c, x, y, 2.2, 2.2, '#6f7da3');
    if (cracked) { c.lineWidth = 3; c.beginPath(); c.moveTo(30, 6); c.lineTo(23, 18); c.lineTo(30, 25); c.lineTo(19, 36); c.lineTo(23, 47); c.stroke(); }
  });
  // Piège : mâchoires de bois et ressort vert d'eau. Ni disque plein ni hachures, réservés au danger.
  make(scene, 'piege', 76, 48, (c) => {
    c.beginPath(); c.ellipse(38, 28, 32, 15, 0, 0, Math.PI * 2); c.lineWidth = 11; c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#d9b07a'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = '#fff3d6';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, x = 38 + Math.cos(a) * 32, y = 28 + Math.sin(a) * 15;
      c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.lineTo(x - Math.cos(a) * 5, y - 12); c.closePath(); c.fill(); c.stroke();
    }
    blob(c, 38, 28, 9, 5, '#7fdcc0');
  });

  // Encrière : robe bleu nuit, grand béret taché, mèche lilas.
  make(scene, 'hero_encriere', 60, 72, (c) => {
    blob(c, 23, 66, 7, 4, '#3d3052');
    blob(c, 37, 66, 7, 4, '#3d3052');
    c.beginPath(); c.moveTo(20, 40); c.lineTo(40, 40); c.quadraticCurveTo(47, 52, 50, 64); c.quadraticCurveTo(30, 70, 10, 64); c.quadraticCurveTo(13, 52, 20, 40); c.closePath();
    c.fillStyle = '#3d4194'; c.fill(); c.stroke();
    c.fillStyle = '#c9b6ff'; c.beginPath(); c.moveTo(19, 40); c.lineTo(41, 40); c.lineTo(30, 51); c.closePath(); c.fill(); c.stroke();
    blob(c, 30, 27, 17, 16, '#f3cfae');
    c.beginPath(); c.moveTo(13, 22); c.quadraticCurveTo(8, 34, 13, 41); c.quadraticCurveTo(19, 36, 18, 22); c.closePath(); c.fillStyle = '#c9b6ff'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(11, 21); c.quadraticCurveTo(4, 9, 22, 5); c.quadraticCurveTo(44, 1, 55, 13); c.quadraticCurveTo(55, 22, 46, 21); c.quadraticCurveTo(28, 14, 11, 21); c.closePath();
    c.fillStyle = '#2b2f77'; c.fill(); c.stroke();
    blob(c, 34, 6, 3, 3, '#c9b6ff');
    eyes(c, 31, 30, 6.5, false);
  });
  // Faucheuse : longue cape violette à capuche, mèches blanches, fermoir en tête de mort.
  make(scene, 'hero_faucheuse', 60, 72, (c) => {
    blob(c, 23, 66, 6, 4, '#2b1d3a');
    blob(c, 37, 66, 6, 4, '#2b1d3a');
    shape(c, '#5b3c96', () => { c.moveTo(20, 38); c.lineTo(40, 38); c.quadraticCurveTo(48, 52, 52, 64); c.lineTo(45, 61); c.lineTo(40, 67); c.lineTo(34, 62); c.lineTo(29, 67); c.lineTo(22, 62); c.lineTo(16, 66); c.lineTo(8, 63); c.quadraticCurveTo(12, 52, 20, 38); });
    blob(c, 30, 27, 16, 15, '#f8e4ee');
    hood(c);
    eyes(c, 31, 30, 6, false);
  });
  make(scene, 'plume', 74, 28, (c) => {
    c.lineWidth = 6; c.beginPath(); c.moveTo(4, 14); c.lineTo(30, 14); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#fff3d6'; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(18, 14); c.quadraticCurveTo(30, -2, 56, 6); c.lineTo(72, 14); c.lineTo(54, 20); c.lineTo(48, 17); c.lineTo(42, 24); c.quadraticCurveTo(26, 25, 18, 14); c.closePath();
    c.fillStyle = '#c9b6ff'; c.fill(); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(22, 14); c.lineTo(64, 14); c.stroke();
  });
  // Encre : bleu nuit bordé de lilas, pour rester lisible sur l'herbe comme sur les ennemis.
  make(scene, 'goutte', 44, 26, (c) => {
    c.beginPath(); c.moveTo(2, 13); c.quadraticCurveTo(20, 1, 32, 3); c.quadraticCurveTo(43, 6, 42, 14); c.quadraticCurveTo(40, 24, 30, 23); c.quadraticCurveTo(18, 24, 2, 13); c.closePath();
    c.fillStyle = '#3d4194'; c.fill(); c.strokeStyle = '#d8ccff'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(32, 9, 4, 2.5, -0.3, 0, Math.PI * 2); c.fill();
  });
  make(scene, 'rature', 60, 120, (c) => {
    c.beginPath(); c.moveTo(8, 4); c.quadraticCurveTo(66, 60, 8, 116); c.lineTo(20, 92); c.lineTo(6, 84); c.lineTo(24, 66); c.lineTo(10, 54); c.lineTo(24, 40); c.lineTo(4, 26); c.closePath();
    c.fillStyle = '#2b2f77'; c.fill(); c.strokeStyle = '#d8ccff'; c.lineWidth = 4; c.stroke();
  });
  make(scene, 'rune', 132, 70, (c) => {
    c.save(); c.translate(66, 35); c.scale(1, 0.5);
    c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.fillStyle = 'rgba(43,47,119,0.72)'; c.fill();
    const lines = () => {
      for (const r of [58, 44]) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); }
      c.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; c.lineTo(Math.cos(a) * 40, Math.sin(a) * 40); } c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 30); c.moveTo(-11, 2); c.lineTo(11, 2); c.stroke();
    };
    c.strokeStyle = '#2b2f77'; c.lineWidth = 9; lines();
    c.strokeStyle = '#e6deff'; c.lineWidth = 4.5; lines();
    c.restore();
  });
  // Gribouillis : un chat dessiné d'un trait nerveux.
  make(scene, 'gribouillis', 58, 58, (c) => {
    const body = () => { c.beginPath(); c.moveTo(12, 50); c.quadraticCurveTo(5, 30, 12, 20); c.lineTo(13, 6); c.lineTo(24, 14); c.lineTo(35, 14); c.lineTo(45, 6); c.lineTo(46, 20); c.quadraticCurveTo(54, 32, 46, 50); c.lineTo(40, 45); c.lineTo(34, 52); c.lineTo(28, 46); c.lineTo(20, 52); c.closePath(); };
    body(); c.strokeStyle = '#d8ccff'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#23265f'; c.fill();
    c.strokeStyle = '#5a5fc0'; c.lineWidth = 2; c.beginPath(); c.moveTo(14, 38); c.lineTo(42, 30); c.lineTo(17, 32); c.lineTo(44, 40); c.lineTo(20, 44); c.stroke();
    c.fillStyle = '#ffffff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(29 + s * 8, 25, 5, 6, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.arc(30 + s * 8, 26, 2.4, 0, Math.PI * 2); c.fill(); }
  });
  // Geyser d'encre : l'origine de l'image est à son pied.
  make(scene, 'geyser', 130, 230, (c) => {
    c.beginPath(); c.moveTo(34, 222);
    c.quadraticCurveTo(50, 150, 40, 96); c.quadraticCurveTo(20, 84, 8, 56); c.quadraticCurveTo(32, 66, 42, 58); c.quadraticCurveTo(38, 26, 50, 8);
    c.quadraticCurveTo(58, 34, 68, 40); c.quadraticCurveTo(76, 18, 92, 14); c.quadraticCurveTo(84, 44, 90, 60); c.quadraticCurveTo(108, 62, 122, 50); c.quadraticCurveTo(114, 86, 90, 98);
    c.quadraticCurveTo(80, 150, 98, 222); c.quadraticCurveTo(66, 234, 34, 222); c.closePath();
    c.fillStyle = '#2b2f77'; c.fill(); c.strokeStyle = '#d8ccff'; c.lineWidth = 6; c.stroke();
    c.beginPath(); c.moveTo(54, 212); c.quadraticCurveTo(66, 140, 56, 70); c.quadraticCurveTo(66, 80, 76, 70); c.quadraticCurveTo(66, 140, 80, 212); c.closePath();
    c.fillStyle = '#ffffff'; c.globalAlpha = 0.85; c.fill();
  });
  // Tache laissée par un éclatement.
  make(scene, 'tache', 180, 96, (c) => {
    c.save(); c.translate(90, 48); c.scale(1, 0.5); c.beginPath();
    const at = (i: number) => { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 58 : 74 + 9 * Math.sin((i % 22) * 2.3); return [Math.cos(a) * r, Math.sin(a) * r] as const; };
    for (let i = 0; i < 22; i++) { const [x, y] = at(i), [nx, ny] = at(i + 1); c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); }
    c.closePath(); c.fillStyle = '#2b2f77'; c.fill(); c.restore();
  });

  // Le parapluie de l'aventurier : sa première arme, fermé et noué.
  make(scene, 'parapluie', 74, 24, (c) => {
    c.lineWidth = 7; c.beginPath(); c.moveTo(20, 12); c.lineTo(9, 12); c.quadraticCurveTo(2, 12, 3, 18); c.quadraticCurveTo(5, 23, 11, 20); c.stroke();
    c.strokeStyle = '#c98a3c'; c.lineWidth = 3; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(18, 7); c.quadraticCurveTo(40, 1, 64, 11); c.lineTo(72, 12); c.lineTo(64, 13); c.quadraticCurveTo(40, 23, 18, 17); c.closePath(); c.fillStyle = '#f2c14e'; c.fill(); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(20, 12); c.quadraticCurveTo(42, 9, 62, 12); c.stroke();
    c.fillStyle = '#5a6fb0'; c.fillRect(30, 4.5, 5, 15); c.strokeRect(30, 4.5, 5, 15);
  });
  // Pouvoir de Bernard : une coquille en spirale, de la taille du héros.
  make(scene, 'coquille_heros', 96, 92, (c) => {
    c.lineWidth = 5; c.beginPath(); c.moveTo(8, 84); c.quadraticCurveTo(-2, 34, 40, 10); c.quadraticCurveTo(52, 2, 58, 12); c.quadraticCurveTo(96, 28, 90, 84); c.quadraticCurveTo(48, 94, 8, 84); c.closePath(); c.fillStyle = '#ffb37a'; c.fill(); c.stroke();
    c.save(); c.clip(); c.strokeStyle = '#fff3d6'; c.lineWidth = 7;
    for (const y of [32, 52, 72]) { c.beginPath(); c.moveTo(0, y + 10); c.quadraticCurveTo(48, y - 14, 96, y + 6); c.stroke(); }
    c.restore(); c.lineWidth = 3; c.beginPath(); c.arc(50, 50, 15, 0.5, 5.6); c.arc(49, 49, 7, 5.4, 9.6); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(26, 36, 5, 10, 0.6, 0, 7); c.fill();
  });

  make(scene, 'sword', 76, 22, (c) => {
    c.fillStyle = '#e8f1ff';
    c.beginPath();
    c.moveTo(20, 5);
    c.lineTo(62, 4);
    c.lineTo(73, 11);
    c.lineTo(62, 18);
    c.lineTo(20, 17);
    c.closePath();
    c.fill();
    c.stroke();
    blob(c, 18, 11, 4, 9, '#f2c14e');
    blob(c, 8, 11, 6, 4, '#5a3b2e');
  });


  make(scene, 'piece', 26, 26, (c) => { c.lineWidth = 3; blob(c, 13, 13, 9, 10, '#f7cf4a'); c.fillStyle = '#c98f1e'; c.fillRect(11, 8, 4, 10); });

  // Autel à pari : une tête de navet en pierre au sourire de joueur, deux dés dans sa coupe.
  for (const [key, gem, stone] of [['autel', '#ffe27a', '#a9a3c9'], ['autel_eteint', '#4b4270', '#8580a3']] as const) make(scene, key, 104, 124, (c) => {
    blob(c, 52, 108, 46, 13, '#6f688f');
    c.fillStyle = stone; c.beginPath(); c.roundRect(20, 84, 64, 24, 6); c.fill(); c.stroke();
    for (const x of [-1, 1]) { c.save(); c.translate(52 + x * 10, 17); c.rotate(x * 0.55); blob(c, 0, 0, 6, 13, '#7d9c86'); c.restore(); }
    blob(c, 52, 56, 34, 32, stone);
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(38, 40, 10, 7, -0.6, 0, Math.PI * 2); c.fill();
    for (const x of [38, 66]) { c.save(); c.lineWidth = 3; blob(c, x, 52, 7, 8, gem); c.restore(); c.beginPath(); c.moveTo(x - 9, x < 52 ? 38 : 43); c.lineTo(x + 9, x < 52 ? 43 : 38); c.stroke(); }
    c.fillStyle = INK; c.beginPath(); c.moveTo(33, 66); c.quadraticCurveTo(52, 90, 71, 66); c.closePath(); c.fill();
    c.fillStyle = '#efeaff'; for (const x of [40, 48, 56]) c.fillRect(x, 67, 7, 6);
    for (const [x, y, r] of [[36, 93, -0.2], [64, 95, 0.3]] as const) {
      c.save(); c.translate(x, y); c.rotate(r); c.lineWidth = 3; c.fillStyle = gem === '#ffe27a' ? '#ffffff' : '#b9b4cc'; c.beginPath(); c.roundRect(-8, -8, 16, 16, 3); c.fill(); c.stroke();
      c.fillStyle = INK; for (const [a, b] of [[-3, -3], [3, 3], [0, 0]] as const) { c.beginPath(); c.arc(a, b, 1.7, 0, 7); c.fill(); } c.restore();
    }
  });

  make(scene, 'rock', 100, 90, (c) => {
    blob(c, 50, 55, 46, 30, '#6f7f9c');
    blob(c, 46, 42, 34, 28, '#8b9cb8');
    blob(c, 36, 32, 11, 7, '#aebcd4');
  });







  // Rhubarbe Ière : tiges magenta, robe et chevelure de feuilles, couronne.
  makeParts(scene, 'rhubarbe', 200, 236, (c, on) => {
    const leaf = (x: number, y: number, rot: number, size: number, color: string) => {
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(size, size);
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(-34, -8, -38, -42, -20, -58); c.quadraticCurveTo(-14, -72, 0, -78);
      c.quadraticCurveTo(14, -72, 20, -58); c.bezierCurveTo(38, -42, 34, -8, 0, 0); c.closePath();
      c.fillStyle = color; c.fill(); c.stroke();
      c.strokeStyle = '#d98ab4'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -62); c.moveTo(0, -26); c.lineTo(-16, -42); c.moveTo(0, -26); c.lineTo(16, -42); c.stroke();
      c.restore();
    };
    on('f1', () => leaf(66, 74, -1.05, 0.95, '#3f8a52')); on('f2', () => leaf(134, 74, 1.05, 0.95, '#3f8a52'));
    on('f3', () => leaf(80, 64, -0.5, 0.85, '#4f9a5e')); on('f4', () => leaf(120, 64, 0.5, 0.85, '#4f9a5e'));
    // Bras : deux tiges terminées par un poing de feuilles.
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => {
      c.beginPath(); c.moveTo(100 + s * 34, 118); c.quadraticCurveTo(100 + s * 82, 118, 100 + s * 78, 162);
      c.lineWidth = 21; c.strokeStyle = INK; c.stroke(); c.lineWidth = 13; c.strokeStyle = '#b83a7e'; c.stroke();
      c.lineWidth = 4; c.strokeStyle = INK;
      blob(c, 100 + s * 78, 170, 17, 15, '#6fb872');
    });
    // Robe de tiges serrées.
    on('robe', () => {
    c.beginPath(); c.moveTo(66, 100); c.lineTo(134, 100); c.quadraticCurveTo(146, 180, 158, 216); c.quadraticCurveTo(100, 236, 42, 216); c.quadraticCurveTo(54, 180, 66, 100); c.closePath();
    c.fillStyle = '#c4478c'; c.fill(); c.stroke();
    c.lineWidth = 3;
    for (const [a, b] of [[84, 72], [100, 100], [116, 128]] as const) { c.beginPath(); c.moveTo(a, 128); c.lineTo(b, 222); c.stroke(); }
    c.lineWidth = 4;
    for (let i = 0; i < 6; i++) blob(c, 52 + i * 19.2, 216 + Math.sin((i / 5) * Math.PI) * 7, 12, 9, i % 2 ? '#6fb872' : '#4f9a5e');
    c.fillStyle = '#f2c14e'; c.beginPath(); c.roundRect(60, 124, 80, 12, 4); c.fill(); c.stroke();
    });
    // Tête.
    on('tete', () => {
    blob(c, 100, 78, 37, 33, '#f0c3da');
    blob(c, 74, 88, 7, 5, '#e08fbb'); blob(c, 126, 88, 7, 5, '#e08fbb');
    });
    on('yeux', () => {
    eyes(c, 100, 78, 14, true);
    });
    on('bouche', () => {
    c.beginPath(); c.moveTo(86, 97); c.quadraticCurveTo(100, 90, 114, 97); c.stroke();
    });
    // Couronne.
    lids(c, on, [[86, 78], [114, 78]], 9, '#f0c3da');
    on('cri', () => shout(c, 100, 98, 13, 11), true);
    on('couronne', () => {
    c.beginPath(); c.moveTo(68, 52); c.lineTo(62, 20); c.lineTo(82, 36); c.lineTo(100, 10); c.lineTo(118, 36); c.lineTo(138, 20); c.lineTo(132, 52); c.quadraticCurveTo(100, 60, 68, 52); c.closePath();
    c.fillStyle = '#f2c14e'; c.fill(); c.stroke();
    blob(c, 100, 42, 6, 7, '#6fc8ff');
    });
  });

  // Grand-Duc Taupin : velours prune, casque de mineur à couronne, larges pattes roses, écharpe et pelle.
  makeParts(scene, 'taupin', 196, 206, (c, on) => {
    // Pelle, tenue derrière l'épaule.
    on('pelle', () => {
    c.save(); c.translate(160, 96); c.rotate(0.22);
    c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(-5, -36, 10, 122, 4); c.fill(); c.stroke();
    c.fillStyle = '#b9c4d6'; c.beginPath(); c.moveTo(-17, -36); c.lineTo(17, -36); c.lineTo(17, -66); c.quadraticCurveTo(0, -96, -17, -66); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(0, -42); c.lineTo(0, -68); c.stroke(); c.lineWidth = 4;
    c.restore();
    });
    // Pattes arrière.
    on('pied1', () => blob(c, 66, 192, 20, 9, '#f2a7b5')); on('pied2', () => blob(c, 124, 192, 20, 9, '#f2a7b5'));
    // Corps en poire.
    on('corps', () => {
    c.beginPath(); c.moveTo(95, 40); c.bezierCurveTo(150, 40, 158, 110, 164, 146); c.bezierCurveTo(170, 188, 132, 196, 95, 196);
    c.bezierCurveTo(58, 196, 20, 188, 26, 146); c.bezierCurveTo(32, 110, 40, 40, 95, 40); c.closePath();
    c.fillStyle = '#6a4f7c'; c.fill(); c.stroke();
    blob(c, 95, 152, 44, 36, '#8a6d9c');
    // Écharpe de cérémonie et médaille.
    c.beginPath(); c.moveTo(37, 104); c.lineTo(52, 92); c.lineTo(150, 164); c.lineTo(140, 180); c.closePath(); c.fillStyle = '#3f8a78'; c.fill(); c.stroke();
    blob(c, 128, 164, 11, 11, '#f2c14e'); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(128, 164, 4, 0, Math.PI * 2); c.fill();
    });
    // Museau et moustaches.
    on('museau', () => {
    blob(c, 95, 98, 33, 24, '#b594c2');
    c.lineWidth = 3;
    for (const s of [-1, 1]) for (const d of [-7, 1, 9]) { c.beginPath(); c.moveTo(95 + s * 24, 101 + d * 0.5); c.lineTo(95 + s * 52, 98 + d * 1.7); c.stroke(); }
    c.lineWidth = 4;
    blob(c, 95, 86, 15, 12, '#f27f9a');
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(90, 82, 4, 3, -0.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(86, 111, 18, 14, 3); c.fill(); c.stroke(); c.beginPath(); c.moveTo(95, 112); c.lineTo(95, 124); c.stroke();
    });
    // Bésicles : il ne voit presque rien.
    on('yeux', () => {
    for (const s of [-1, 1]) {
      blob(c, 95 + s * 21, 68, 13, 13, '#e6f6ff');
    }
    });
    on('pupilles', () => {
    for (const s of [-1, 1]) { c.fillStyle = INK; c.beginPath(); c.arc(95 + s * 19, 70, 4, 0, Math.PI * 2); c.fill(); }
    });
    lids(c, on, [[74, 68], [116, 68]], 9, '#e6f6ff');
    on('cri', () => { shout(c, 95, 120, 17, 13); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(87, 108, 16, 9, 3); c.fill(); c.stroke(); }, true);
    on('sourcils', () => {
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(95 + s * 9, 53); c.lineTo(95 + s * 34, 46); c.stroke(); }
    });
    // Casque, lampe et petite couronne.
    on('casque', () => {
    c.beginPath(); c.moveTo(46, 50); c.quadraticCurveTo(50, 14, 95, 14); c.quadraticCurveTo(140, 14, 144, 50); c.quadraticCurveTo(95, 36, 46, 50); c.closePath();
    c.fillStyle = '#e8b955'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(70, 18); c.lineTo(66, 1.5); c.lineTo(80, 9); c.lineTo(95, 1.5); c.lineTo(110, 9); c.lineTo(124, 1.5); c.lineTo(120, 18); c.quadraticCurveTo(95, 11, 70, 18); c.closePath();
    c.fillStyle = '#fff3c4'; c.fill(); c.stroke();
    blob(c, 95, 30, 11, 10, '#dff6ff');
    });
    // Mains de terrassier.
    for (const s of [-1, 1]) on(s < 0 ? 'mainG' : 'mainD', () => {
      const x = 95 + s * 66;
      c.lineWidth = 27; c.beginPath(); c.moveTo(95 + s * 54, 108); c.lineTo(x, 138); c.stroke(); c.lineWidth = 19; c.strokeStyle = '#6a4f7c'; c.stroke(); c.lineWidth = 4; c.strokeStyle = INK;
      blob(c, x, 142, 21, 19, '#f2a7b5');
      c.fillStyle = '#fff3e0';
      for (const d of [-13, 0, 13]) { c.beginPath(); c.moveTo(x + d - 6, 155); c.lineTo(x + d + 6, 155); c.lineTo(x + d + s * 2, 173); c.closePath(); c.fill(); c.stroke(); }
    });
  });

  // Motte : ce qu'on voit de lui quand il creuse.
  make(scene, 'motte', 128, 66, (c) => {
    c.beginPath(); c.moveTo(4, 56); c.quadraticCurveTo(22, 22, 44, 26); c.quadraticCurveTo(62, 0, 84, 22); c.quadraticCurveTo(110, 22, 124, 56); c.quadraticCurveTo(64, 72, 4, 56); c.closePath();
    c.fillStyle = '#8a5d3b'; c.fill(); c.stroke();
    blob(c, 40, 44, 9, 7, '#a97b52'); blob(c, 78, 36, 10, 8, '#a97b52'); blob(c, 98, 52, 7, 5, '#6e472b'); blob(c, 60, 54, 6, 4, '#6e472b');
    c.fillStyle = '#6fb872'; for (const [x, y] of [[26, 34], [66, 16], [104, 34]] as const) { c.beginPath(); c.ellipse(x, y, 8, 4, 0.3, 0, Math.PI * 2); c.fill(); }
  });

  // Haie : un cube isométrique bas, feuillu.
  make(scene, 'haie', 128, 104, (c) => {
    const top = (y: number) => { c.beginPath(); c.moveTo(64, y - 31); c.lineTo(126, y); c.lineTo(64, y + 31); c.lineTo(2, y); c.closePath(); };
    c.beginPath(); c.moveTo(2, 35); c.lineTo(64, 66); c.lineTo(126, 35); c.lineTo(126, 71); c.lineTo(64, 102); c.lineTo(2, 71); c.closePath();
    c.fillStyle = '#2f6b4f'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(64, 66); c.lineTo(126, 35); c.lineTo(126, 71); c.lineTo(64, 102); c.closePath();
    c.fillStyle = '#275a45'; c.fill();
    top(35); c.fillStyle = '#4f9a5e'; c.fill(); c.stroke();
    c.fillStyle = '#6fb872';
    for (const [x, y] of [[40, 32], [64, 20], [84, 36], [62, 46], [98, 34], [28, 38]] as const) { c.beginPath(); c.ellipse(x, y, 7, 3.5, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f7b7d2';
    for (const [x, y] of [[50, 26], [90, 42], [72, 34]] as const) { c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill(); }
  });

  make(scene, 'coffre', 72, 62, (c) => {
    c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(6, 26, 60, 32, 5); c.fill(); c.stroke();
    c.fillStyle = '#b98149'; c.beginPath(); c.roundRect(6, 8, 60, 22, 9); c.fill(); c.stroke();
    c.fillStyle = '#f2c14e'; c.fillRect(16, 10, 6, 46); c.fillRect(50, 10, 6, 46);
    blob(c, 36, 31, 6, 7, '#f2c14e');
  });
  make(scene, 'coffre_ouvert', 72, 62, (c) => {
    c.fillStyle = '#7b5230'; c.beginPath(); c.roundRect(6, 3, 60, 18, 7); c.fill(); c.stroke();
    c.fillStyle = '#2b1d3a'; c.beginPath(); c.roundRect(6, 18, 60, 16, 3); c.fill(); c.stroke();
    c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(6, 30, 60, 28, 5); c.fill(); c.stroke();
  });

  // Portail : un cercle de pierres. La lueur, séparée, s'allume quand il s'ouvre.
  make(scene, 'portail', 132, 72, (c) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      blob(c, 66 + Math.cos(a) * 54, 36 + Math.sin(a) * 26, 9, 7, '#8b9cb8');
    }
  });
  make(scene, 'lueur', 112, 56, (c) => {
    const g = c.createRadialGradient(56, 56, 4, 56, 56, 54);
    g.addColorStop(0, 'rgba(235,250,255,0.95)');
    g.addColorStop(1, 'rgba(90,190,255,0.25)');
    c.scale(1, 0.5);
    c.fillStyle = g;
    c.beginPath(); c.arc(56, 56, 52, 0, Math.PI * 2); c.fill();
  });

  // Tir ennemi : couleur de danger et rayure, jamais la couleur seule.
  // Tir ennemi : toujours orangé et hachuré. Un cœur de couleur dit son élément.
  for (const [type, core] of [['', ''], ['_cold', ELEMENT_CSS.cold], ['_lightning', ELEMENT_CSS.lightning], ['_poison', ELEMENT_CSS.poison]] as const) {
    make(scene, `boulet${type}`, 36, 36, (c) => {
      blob(c, 18, 18, 14, 14, DANGER_CSS);
      c.strokeStyle = '#8a1c00'; c.lineWidth = 3;
      for (const d of [-7, 0, 7]) { c.beginPath(); c.moveTo(18 + d - 6, 18 + 8); c.lineTo(18 + d + 6, 18 - 8); c.stroke(); }
      if (core) { c.lineWidth = 2.5; c.strokeStyle = INK; blob(c, 18, 18, 7, 7, core); }
    });
  }
  // Signe d'élément, posé au centre des annonces de danger.
  const sign = (key: string, color: string, path: (c: CanvasRenderingContext2D) => void) => make(scene, key, 56, 40, (c) => {
    c.translate(28, 20);
    for (const [w, tone] of [[9, INK], [4.5, color]] as const) { c.lineWidth = w; c.strokeStyle = tone; path(c); c.stroke(); }
  });
  sign('signe_cold', ELEMENT_CSS.cold, (c) => { c.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.moveTo(Math.cos(a) * 20, Math.sin(a) * 13); c.lineTo(-Math.cos(a) * 20, -Math.sin(a) * 13); } });
  sign('signe_lightning', ELEMENT_CSS.lightning, (c) => { c.beginPath(); c.moveTo(8, -15); c.lineTo(-7, 2); c.lineTo(6, 1); c.lineTo(-7, 15); });
  sign('signe_poison', ELEMENT_CSS.poison, (c) => { c.beginPath(); for (const [x, y, r] of [[-9, 4, 7], [8, 5, 5], [2, -8, 5]] as const) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); } });
  // Bloc de glace : translucide, l'ennemi se voit au travers.
  make(scene, 'glace', 90, 100, (c) => {
    c.beginPath(); c.moveTo(12, 92); c.lineTo(5, 46); c.lineTo(24, 14); c.lineTo(50, 5); c.lineTo(76, 20); c.lineTo(86, 54); c.lineTo(76, 93); c.closePath();
    c.fillStyle = 'rgba(155,231,255,0.5)'; c.fill(); c.strokeStyle = '#e9fbff'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(24, 14); c.lineTo(34, 40); c.lineTo(5, 46); c.moveTo(34, 40); c.lineTo(76, 20); c.moveTo(34, 40); c.lineTo(28, 92); c.stroke();
  });
  // Pointe de glace qui sort du sol, givre et flaque au sol, étincelle, nuage de poison.
  make(scene, 'pic_glace', 46, 90, (c) => {
    c.beginPath(); c.moveTo(6, 84); c.lineTo(3, 58); c.lineTo(12, 48); c.lineTo(22, 4); c.lineTo(33, 40); c.lineTo(43, 62); c.lineTo(39, 85); c.closePath();
    c.fillStyle = '#7fd6f7'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#e9fbff'; c.beginPath(); c.moveTo(22, 12); c.lineTo(16, 50); c.lineTo(20, 80); c.lineTo(26, 48); c.closePath(); c.fill();
  });
  make(scene, 'givre_sol', 200, 110, (c) => {
    c.translate(100, 55);
    c.fillStyle = 'rgba(200,242,255,0.55)';
    c.beginPath();
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 0.66 : i % 4 ? 0.85 : 1; c.lineTo(Math.cos(a) * 96 * r, Math.sin(a) * 50 * r); }
    c.closePath(); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke();
    c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 70, Math.sin(a) * 36); } c.stroke();
  });
  make(scene, 'flaque_poison', 170, 100, (c) => {
    c.fillStyle = 'rgba(110,190,50,0.6)'; c.strokeStyle = 'rgba(47,90,30,0.8)'; c.lineWidth = 3;
    c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 0.86 + Math.sin(a * 5) * 0.09 + Math.sin(a * 3 + 1) * 0.05; c.lineTo(85 + Math.cos(a) * 78 * r, 50 + Math.sin(a) * 44 * r); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(214,255,150,0.8)'; for (const [x, y, r] of [[60, 40, 6], [104, 58, 8], [92, 32, 4]] as const) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  });
  make(scene, 'etincelle', 34, 34, (c) => {
    for (const [w, tone] of [[8, INK], [4, ELEMENT_CSS.lightning]] as const) { c.lineWidth = w; c.strokeStyle = tone; c.beginPath(); c.moveTo(22, 4); c.lineTo(11, 17); c.lineTo(21, 17); c.lineTo(12, 30); c.stroke(); }
  });
  make(scene, 'nuage', 90, 90, (c) => {
    const puffs = [[45, 45, 24], [26, 40, 16], [62, 34, 17], [60, 58, 18], [34, 62, 16], [44, 24, 14]] as const;
    c.fillStyle = 'rgba(47,90,30,0.75)'; for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x, y, r + 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#8ed63f'; for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#c9f58a'; for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x - r * 0.2, y - r * 0.25, r * 0.5, 0, Math.PI * 2); c.fill(); }
  });
  make(scene, 'cristal', 18, 34, (c) => {
    c.beginPath(); c.moveTo(9, 2); c.lineTo(16, 13); c.lineTo(9, 32); c.lineTo(2, 13); c.closePath();
    c.fillStyle = ELEMENT_CSS.cold; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke();
  });
  make(scene, 'bulle', 22, 22, (c) => {
    c.beginPath(); c.arc(11, 11, 8, 0, Math.PI * 2); c.fillStyle = ELEMENT_CSS.poison; c.fill(); c.strokeStyle = '#2f5a1e'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#f0ffd8'; c.beginPath(); c.arc(8, 8, 2.4, 0, Math.PI * 2); c.fill();
  });
  make(scene, 'sillon', 60, 90, (c) => {
    c.beginPath(); c.moveTo(8, 4); c.quadraticCurveTo(74, 45, 8, 86); c.quadraticCurveTo(38, 45, 8, 4); c.closePath();
    c.fillStyle = '#ffe27a'; c.fill(); c.strokeStyle = '#fff8d8'; c.lineWidth = 3; c.stroke();
  });
  // Éclat d'impact : une étoile à branches inégales, sans contour pour rester lumineuse.
  make(scene, 'eclat', 96, 96, (c) => {
    c.translate(48, 48);
    for (const [size, color] of [[1, '#ffe27a'], [0.62, '#ffffff']] as const) {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = (i % 2 ? 13 : i % 4 ? 30 : 46) * size;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    }
  });
  make(scene, 'poussiere', 40, 40, (c) => {
    c.fillStyle = '#efe6cf';
    c.beginPath(); c.arc(16, 22, 13, 0, Math.PI * 2); c.arc(26, 18, 11, 0, Math.PI * 2); c.fill();
  });

  make(scene, 'objet', 26, 26, (c) => {
    c.beginPath(); c.moveTo(13, 2); c.lineTo(24, 13); c.lineTo(13, 24); c.lineTo(2, 13); c.closePath();
    c.fillStyle = '#ffffff'; c.fill(); c.stroke();
  });

  make(scene, 'gemme', 34, 34, (c) => {
    c.beginPath(); c.moveTo(9, 5); c.lineTo(25, 5); c.lineTo(31, 14); c.lineTo(17, 31); c.lineTo(3, 14); c.closePath();
    c.fillStyle = '#8fe8ff'; c.fill(); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(3, 14); c.lineTo(31, 14); c.moveTo(12, 14); c.lineTo(17, 30); c.lineTo(22, 14); c.stroke();
  });

  // Fissure du Casse-Montagne : or et brun, sans hachures, pour ne pas ressembler à un danger.
  make(scene, 'fissure', 150, 76, (c) => {
    c.translate(75, 38); c.scale(1, 0.5);
    const arms = [[0.2, 64], [1.15, 46], [2.1, 66], [3.0, 52], [3.9, 68], [4.75, 44], [5.55, 62]] as const;
    for (const [width, color] of [[15, '#3a2b2a'], [6, '#ffd75e'], [2.5, '#fffbe0']] as const) {
      c.lineWidth = width; c.strokeStyle = color;
      for (const [a, r] of arms) {
        const k = width > 10 ? 1 : 0.86;
        c.beginPath(); c.moveTo(0, 0);
        c.lineTo(Math.cos(a + 0.22) * r * 0.5, Math.sin(a + 0.22) * r * 0.5);
        c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
        c.stroke();
      }
    }
  });
  make(scene, 'fleur', 34, 34, (c) => {
    c.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      blob(c, 17 + Math.cos(a) * 8.5, 17 + Math.sin(a) * 8.5, 6, 6, '#ffffff');
    }
    blob(c, 17, 17, 5, 5, '#ffe27a');
  });

  make(scene, 'bolt', 16, 16, (c) => blob(c, 8, 8, 5, 5, '#ffe27a'));
  make(scene, 'chunk', 12, 12, (c) => {
    c.lineWidth = 2;
    blob(c, 6, 6, 4, 4, '#ffffff');
  });
}
