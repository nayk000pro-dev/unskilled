import type Phaser from 'phaser';
import { INK, blob, make, shape } from './textures';

export const REGIONS = ['potager', 'neiges', 'plage'] as const;
type Region = (typeof REGIONS)[number];
const WALL: Record<Region, { key: string; h: number; top: number }> = { potager: { key: 'haie', h: 104, top: 0 }, neiges: { key: 'haie_neiges', h: 116, top: 12 }, plage: { key: 'haie_plage', h: 112, top: 8 } };
/** Une couleur et un signe par cloche : la couleur seule ne suffit pas à tout le monde. */
export const BELLS = [0xffe27a, 0x86b9f5, 0xf5a6d6, 0x93dc90] as const;
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Secrets : haies fendues, mobilier des salles cachées, cloches et nains de jardin. À dessiner après les haies. */
export function makeSecretTextures(scene: Phaser.Scene): void {
  for (const id of REGIONS) {
    const { key, h, top } = WALL[id];
    make(scene, `faille_${id}`, 128, h, (c) => {
      c.drawImage(scene.textures.get(key).getSourceImage() as HTMLCanvasElement, 0, 0);
      c.translate(0, top);
      // La fente descend des deux côtés, avec un peu de lumière au fond.
      const crack = (side: -1 | 1) => { const x = (d: number) => 64 + side * d; c.moveTo(x(14), 50); c.lineTo(x(26), 40); c.lineTo(x(33), 47); c.lineTo(x(45), 40); c.lineTo(x(42), 54); c.lineTo(x(52), 60); c.lineTo(x(44), 69); c.lineTo(x(49), 77); c.lineTo(x(19), 92); c.lineTo(x(23), 80); c.lineTo(x(10), 74); c.lineTo(x(20), 64); };
      for (const s of [-1, 1] as const) {
        shape(c, '#2b1d3a', () => crack(s));
        c.fillStyle = '#ffe9a0'; c.beginPath(); c.ellipse(64 + s * 32, 66, 8, 17, s * -0.12, 0, 7); c.fill(); c.fillStyle = '#fffbe6'; c.beginPath(); c.ellipse(64 + s * 32, 68, 3.5, 10, s * -0.12, 0, 7); c.fill();
        c.lineWidth = 2.5; c.beginPath(); c.moveTo(64 + s * 51, 60); c.lineTo(64 + s * 60, 54); c.moveTo(64 + s * 11, 74); c.lineTo(64 + s * 3, 79); c.stroke(); c.lineWidth = 4;
      }
      c.lineWidth = 3; c.beginPath(); c.moveTo(35, 46); c.lineTo(46, 38); c.lineTo(56, 43); c.lineTo(68, 33); c.lineTo(80, 40); c.lineTo(93, 46); c.stroke();
    });
  }

  // Source : une vasque de pierre, l'eau déborde.
  for (const [key, water, foam] of [['source', '#7fe0ee', '#ffffff'], ['source_vide', '#6c7a98', '#8c98b4']] as const) make(scene, key, 116, 100, (c) => {
    blob(c, 58, 74, 54, 22, '#8b86ab'); blob(c, 58, 68, 46, 17, water);
    c.fillStyle = '#a9a3c9'; c.beginPath(); c.roundRect(46, 34, 24, 36, 6); c.fill(); c.stroke();
    blob(c, 58, 34, 27, 11, '#bdb7dc'); blob(c, 58, 31, 19, 6.5, water);
    if (key === 'source') { c.strokeStyle = water; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(58 + s * 18, 32); c.quadraticCurveTo(58 + s * 36, 38, 58 + s * 33, 64); c.stroke(); } blob(c, 58, 18, 5, 9, water); c.strokeStyle = INK; c.lineWidth = 3; }
    c.fillStyle = foam; for (const [x, y] of [[28, 68], [88, 70], [44, 78], [72, 60]] as const) { c.beginPath(); c.ellipse(x, y, 6, 2.2, 0, 0, 7); c.fill(); }
  });

  // Petit tas de pièces.
  make(scene, 'tas_or', 84, 48, (c) => {
    shape(c, '#e0a52e', () => { c.moveTo(4, 42); c.quadraticCurveTo(18, 18, 34, 20); c.quadraticCurveTo(44, 2, 56, 18); c.quadraticCurveTo(74, 22, 80, 42); c.quadraticCurveTo(42, 52, 4, 42); });
    c.lineWidth = 2.5; for (const [x, y] of [[22, 34], [38, 26], [54, 32], [66, 38], [44, 40], [30, 42], [50, 16]] as const) blob(c, x, y, 7, 4.5, '#ffd95e');
  });

  // Table du goûter : nappe, théière, gâteau, tasses.
  make(scene, 'table_gouter', 132, 100, (c) => {
    shape(c, '#e9dfff', () => { c.moveTo(8, 42); c.lineTo(14, 78); c.quadraticCurveTo(24, 70, 34, 86); c.quadraticCurveTo(46, 78, 58, 94); c.quadraticCurveTo(70, 80, 82, 92); c.quadraticCurveTo(94, 76, 106, 84); c.quadraticCurveTo(114, 68, 119, 76); c.lineTo(124, 42); });
    blob(c, 66, 42, 59, 24, '#fbf6ff');
    c.save(); c.globalAlpha = 0.5; c.fillStyle = '#c3a9f0'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(22 + i * 11, 40 + Math.sin(i * 2.4) * 13, 3, 0, 7); c.fill(); } c.restore();
    blob(c, 40, 36, 17, 6, '#cfd8ea'); shape(c, '#ffc4da', () => { c.moveTo(27, 22); c.lineTo(28, 34); c.quadraticCurveTo(40, 41, 52, 34); c.lineTo(53, 22); }); blob(c, 40, 22, 13, 5, '#fff3e0'); blob(c, 40, 15, 4, 4, '#a66bd1');
    c.lineWidth = 3.5; c.beginPath(); c.arc(99, 28, 8, -1.2, 1.4); c.stroke(); blob(c, 82, 28, 16, 13, '#8fcfd6'); blob(c, 82, 15, 5, 3.5, '#5fa9b4');
    c.beginPath(); c.moveTo(67, 28); c.quadraticCurveTo(58, 26, 57, 17); c.stroke();
    for (const [x, y] of [[58, 52], [96, 50], [24, 46], [76, 56]] as const) { blob(c, x, y + 4, 9, 3.5, '#cfd8ea'); shape(c, '#ffffff', () => { c.moveTo(x - 6, y - 5); c.lineTo(x - 4, y + 4); c.lineTo(x + 4, y + 4); c.lineTo(x + 6, y - 5); }); }
  });

  // Pupitre du carillon.
  make(scene, 'pupitre', 70, 84, (c) => {
    blob(c, 35, 74, 24, 8, '#6f688f'); c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(30, 38, 10, 36, 3); c.fill(); c.stroke();
    shape(c, '#c08a52', () => { c.moveTo(6, 16); c.lineTo(64, 16); c.lineTo(58, 46); c.lineTo(12, 46); });
    shape(c, '#fff8e6', () => { c.moveTo(13, 9); c.lineTo(35, 14); c.lineTo(57, 9); c.lineTo(54, 39); c.lineTo(35, 43); c.lineTo(16, 39); });
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(35, 14); c.lineTo(35, 43); c.stroke();
    c.fillStyle = INK; for (const [x, y] of [[21, 28], [28, 24], [42, 31], [49, 22]] as const) { c.beginPath(); c.ellipse(x, y, 3.4, 2.6, -0.4, 0, 7); c.fill(); c.fillRect(x + 2, y - 10, 2, 10); }
  });

  // Cloches : campanule, clochette givrée, coquillage. Un signe sur chacune.
  const sign = (c: CanvasRenderingContext2D, i: number, x: number, y: number) => {
    c.fillStyle = INK; c.beginPath();
    if (i === 0) c.arc(x, y, 5.5, 0, 7);
    if (i === 1) { c.moveTo(x, y - 7); c.lineTo(x + 7, y + 5); c.lineTo(x - 7, y + 5); }
    if (i === 2) c.rect(x - 5, y - 5, 10, 10);
    if (i === 3) { for (const [a, b] of [[-2, -7], [2, -7], [2, -2], [7, -2], [7, 2], [2, 2], [2, 7], [-2, 7], [-2, 2], [-7, 2], [-7, -2], [-2, -2]] as const) c.lineTo(x + a, y + b); }
    c.closePath(); c.fill();
  };
  BELLS.forEach((n, i) => {
    const color = css(n);
    make(scene, `cloche_potager_${i}`, 76, 116, (c) => {
      c.lineWidth = 10; c.beginPath(); c.moveTo(20, 110); c.quadraticCurveTo(12, 20, 44, 18); c.stroke(); c.strokeStyle = '#5d9a5f'; c.lineWidth = 5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      shape(c, '#6fb872', () => { c.moveTo(18, 88); c.quadraticCurveTo(44, 70, 58, 92); c.quadraticCurveTo(36, 100, 18, 88); });
      shape(c, color, () => { c.moveTo(44, 18); c.quadraticCurveTo(62, 22, 62, 46); c.lineTo(72, 64); c.lineTo(58, 60); c.lineTo(46, 70); c.lineTo(34, 60); c.lineTo(20, 64); c.lineTo(28, 46); c.quadraticCurveTo(28, 22, 44, 18); });
      blob(c, 45, 17, 9, 5, '#5d9a5f'); sign(c, i, 45, 43); blob(c, 46, 72, 4.5, 4.5, '#fff3c4');
    });
    make(scene, `cloche_neiges_${i}`, 76, 116, (c) => {
      c.lineWidth = 9; c.beginPath(); c.moveTo(14, 110); c.lineTo(14, 12); c.lineTo(54, 12); c.stroke(); c.strokeStyle = '#8a5d3b'; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      blob(c, 18, 108, 16, 6, '#f2f8ff'); c.beginPath(); c.moveTo(46, 14); c.lineTo(46, 24); c.stroke();
      shape(c, color, () => { c.moveTo(46, 22); c.quadraticCurveTo(63, 24, 63, 48); c.quadraticCurveTo(64, 60, 71, 66); c.lineTo(21, 66); c.quadraticCurveTo(28, 60, 29, 48); c.quadraticCurveTo(29, 24, 46, 22); });
      blob(c, 46, 71, 5, 5, '#fff3c4'); sign(c, i, 46, 48);
      shape(c, '#ffffff', () => { c.moveTo(28, 34); c.quadraticCurveTo(34, 16, 46, 17); c.quadraticCurveTo(58, 16, 64, 34); c.quadraticCurveTo(55, 40, 50, 32); c.quadraticCurveTo(42, 42, 36, 33); });
    });
    make(scene, `cloche_plage_${i}`, 76, 116, (c) => {
      c.lineWidth = 9; c.beginPath(); c.moveTo(38, 110); c.lineTo(38, 62); c.stroke(); c.strokeStyle = '#d9b98a'; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      blob(c, 38, 108, 17, 6, '#e6cd9c');
      shape(c, color, () => { c.moveTo(30, 70); c.quadraticCurveTo(4, 58, 8, 32); c.quadraticCurveTo(14, 26, 20, 28); c.quadraticCurveTo(20, 14, 30, 16); c.quadraticCurveTo(38, 6, 46, 16); c.quadraticCurveTo(56, 14, 56, 28); c.quadraticCurveTo(62, 26, 68, 32); c.quadraticCurveTo(72, 58, 46, 70); });
      c.lineWidth = 2; for (const x of [16, 27, 49, 60]) { c.beginPath(); c.moveTo(38 + (x - 38) * 0.35, 66); c.lineTo(x, 30); c.stroke(); } c.lineWidth = 4;
      blob(c, 38, 40, 11, 11, 'rgba(255,255,255,.7)'); sign(c, i, 38, 40);
    });
  });

  // Nains de jardin. Regard : devant, à gauche, à droite, vers le haut, fermé.
  const HATS: Record<Region, [hat: string, coat: string]> = { potager: ['#d9534f', '#5a8fc4'], neiges: ['#5a6fc0', '#d9786a'], plage: ['#f0c95a', '#58b8b4'] };
  for (const id of REGIONS) {
    const [hat, coat] = HATS[id];
    for (let look = 0; look < 5; look++) make(scene, `nain_${id}_${look}`, 72, 104, (c) => {
      blob(c, 25, 97, 11, 6, '#5a3b2e'); blob(c, 47, 97, 11, 6, '#5a3b2e');
      shape(c, coat, () => { c.moveTo(14, 94); c.quadraticCurveTo(10, 58, 36, 54); c.quadraticCurveTo(62, 58, 58, 94); });
      c.fillStyle = '#4b3048'; c.fillRect(14, 80, 44, 7); c.fillStyle = '#f2c14e'; c.fillRect(31, 79, 10, 9);
      blob(c, 36, 48, 21, 18, '#f6c9a0');
      shape(c, '#ffffff', () => { c.moveTo(15, 52); c.quadraticCurveTo(14, 82, 36, 86); c.quadraticCurveTo(58, 82, 57, 52); c.quadraticCurveTo(48, 62, 36, 58); c.quadraticCurveTo(24, 62, 15, 52); });
      const [dx, dy] = [[0, 0.5], [-3.2, 0.5], [3.2, 0.5], [0, -3], [0, 0]][look]!;
      for (const x of [27, 45]) {
        if (look === 4) { c.lineWidth = 3; c.beginPath(); c.moveTo(x - 6, 45); c.quadraticCurveTo(x, 49, x + 6, 45); c.stroke(); c.lineWidth = 4; continue; }
        c.lineWidth = 2.5; blob(c, x, 45, 7.5, 8, '#ffffff'); c.lineWidth = 4;
        c.fillStyle = INK; c.beginPath(); c.arc(x + dx!, 45 + dy!, 3.7, 0, 7); c.fill();
      }
      blob(c, 36, 55, 6.5, 5.5, '#eea27e');
      if (id === 'plage') { shape(c, hat, () => { c.moveTo(16, 34); c.quadraticCurveTo(18, 10, 36, 10); c.quadraticCurveTo(54, 10, 56, 34); }); blob(c, 36, 35, 31, 7, hat); c.fillStyle = '#58b8b4'; c.fillRect(17, 24, 38, 5); } else {
        shape(c, hat, () => { c.moveTo(12, 38); c.quadraticCurveTo(24, 10, 42, 3); c.quadraticCurveTo(50, 18, 60, 38); c.quadraticCurveTo(36, 28, 12, 38); });
        if (id === 'neiges') { blob(c, 43, 6, 7, 6, '#ffffff'); c.lineWidth = 9; c.beginPath(); c.moveTo(14, 37); c.quadraticCurveTo(36, 27, 58, 37); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = INK; }
      }
    });
  }
  make(scene, 'nain_debris', 76, 44, (c) => {
    shape(c, '#e7ddd0', () => { c.moveTo(8, 32); c.lineTo(20, 14); c.lineTo(32, 34); }); shape(c, '#d3c5b4', () => { c.moveTo(34, 38); c.lineTo(42, 18); c.lineTo(60, 26); c.lineTo(54, 40); });
    shape(c, '#c8b7d8', () => { c.moveTo(58, 36); c.lineTo(68, 26); c.lineTo(72, 38); }); blob(c, 28, 38, 5, 4, '#ffffff');
  });

  // Jeu des pots : un pot de fleurs renversé, un navet hilare dessous.
  make(scene, 'pot_retourne', 78, 84, (c) => {
    shape(c, '#c9774a', () => { c.moveTo(18, 14); c.lineTo(60, 14); c.lineTo(68, 60); c.lineTo(10, 60); });
    c.fillStyle = '#dd8d5e'; c.beginPath(); c.roundRect(4, 56, 70, 19, 6); c.fill(); c.stroke();
    c.strokeStyle = '#ffe9c4'; c.lineWidth = 4; c.beginPath(); for (let k = 0; k <= 8; k++) c.lineTo(17 + k * 5.6, 40 + (k % 2 ? -5 : 5)); c.stroke(); c.strokeStyle = INK;
    c.lineWidth = 3; blob(c, 39, 14, 21, 6, '#b5673d'); blob(c, 39, 14, 5, 2.5, '#4b3048');
  });
  // Lanternes des Neiges, éteinte puis allumée.
  for (const on of [0, 1]) make(scene, `lanterne_${on}`, 64, 104, (c) => {
    blob(c, 32, 95, 23, 8, '#eaf3ff'); c.fillStyle = '#6a7bb0'; c.beginPath(); c.roundRect(27, 64, 10, 32, 3); c.fill(); c.stroke();
    c.fillStyle = on ? '#ffe27a' : '#46507c'; c.beginPath(); c.roundRect(12, 28, 40, 40, 6); c.fill(); c.stroke();
    if (on) { shape(c, '#ffffff', () => { c.moveTo(32, 34); c.quadraticCurveTo(45, 52, 32, 62); c.quadraticCurveTo(19, 52, 32, 34); }); } else { c.lineWidth = 3; c.beginPath(); c.moveTo(32, 60); c.quadraticCurveTo(29, 52, 34, 47); c.stroke(); c.lineWidth = 4; }
    c.lineWidth = 3; for (const x of [22, 42]) { c.beginPath(); c.moveTo(x, 28); c.lineTo(x, 68); c.stroke(); } c.lineWidth = 4;
    shape(c, '#ffffff', () => { c.moveTo(6, 30); c.quadraticCurveTo(14, 10, 32, 7); c.quadraticCurveTo(50, 10, 58, 30); c.quadraticCurveTo(50, 36, 44, 29); c.quadraticCurveTo(32, 38, 22, 29); c.quadraticCurveTo(13, 36, 6, 30); });
  });
  // Seaux de plage retournés, et ce qu'ils cachent : étoile, coquillage, poisson.
  make(scene, 'seau_retourne', 78, 78, (c) => {
    shape(c, '#58b8e0', () => { c.moveTo(18, 12); c.lineTo(60, 12); c.lineTo(69, 64); c.quadraticCurveTo(39, 76, 9, 64); });
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(14, 38); c.lineTo(64, 38); c.lineTo(66, 48); c.lineTo(12, 48); c.fill();
    blob(c, 39, 12, 21, 6, '#3f98c4'); c.strokeStyle = '#ffe27a'; c.lineWidth = 5; c.beginPath(); c.moveTo(10, 62); c.quadraticCurveTo(39, 76, 68, 62); c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
  });
  make(scene, 'cache_0', 56, 52, (c) => {
    shape(c, '#ffb35c', () => { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, d = k % 2 ? 11 : 24; c.lineTo(28 + Math.cos(a) * d, 27 + Math.sin(a) * d); } });
    c.fillStyle = INK; for (const x of [23, 33]) { c.beginPath(); c.arc(x, 26, 2.6, 0, 7); c.fill(); }
  });
  make(scene, 'cache_1', 56, 52, (c) => {
    shape(c, '#f5a6d6', () => { c.moveTo(20, 47); c.quadraticCurveTo(-2, 30, 10, 14); c.quadraticCurveTo(28, -3, 46, 14); c.quadraticCurveTo(58, 30, 36, 47); });
    c.lineWidth = 2.5; for (const x of [15, 28, 41]) { c.beginPath(); c.moveTo(28, 45); c.lineTo(x, 12); c.stroke(); }
  });
  make(scene, 'cache_2', 56, 52, (c) => {
    shape(c, '#86b9f5', () => { c.moveTo(4, 26); c.quadraticCurveTo(20, 6, 38, 24); c.lineTo(52, 13); c.lineTo(52, 39); c.lineTo(38, 29); c.quadraticCurveTo(20, 46, 4, 26); });
    c.fillStyle = INK; c.beginPath(); c.arc(15, 23, 2.8, 0, 7); c.fill();
  });

  // Vitrine : un socle de velours.
  make(scene, 'socle', 84, 62, (c) => {
    shape(c, '#8580a3', () => { c.moveTo(14, 22); c.lineTo(18, 52); c.quadraticCurveTo(42, 62, 66, 52); c.lineTo(70, 22); });
    blob(c, 42, 21, 33, 13, '#a9a3c9'); blob(c, 42, 18, 24, 8.5, '#7d4fb0'); c.strokeStyle = '#ffe27a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(42, 18, 20, 6.5, 0, 0, 7); c.stroke();
  });

  // Bibliothèque : rayons de travers, et le livre ouvert sur son lutrin.
  make(scene, 'rayons', 132, 132, (c) => {
    c.fillStyle = '#8a5d3b'; c.beginPath(); c.roundRect(6, 8, 120, 118, 6); c.fill(); c.stroke();
    const tints = ['#d9534f', '#5a8fc4', '#f2c14e', '#6fb872', '#a66bd1', '#58b8b4'];
    for (let row = 0; row < 3; row++) {
      c.fillStyle = '#4b3048'; c.fillRect(14, 16 + row * 37, 104, 29);
      for (let k = 0; k < 8; k++) { if ((row * 3 + k) % 7 === 4) continue; const h = 19 + ((k * 5 + row * 3) % 4) * 2.6; c.save(); c.translate(17 + k * 12.4, 45 + row * 37); if ((k + row) % 5 === 3) c.rotate(0.2); c.fillStyle = tints[(k * 2 + row) % 6]!; c.lineWidth = 2.5; c.fillRect(0, -h, 10, h); c.strokeRect(0, -h, 10, h); c.restore(); }
      c.lineWidth = 4; c.beginPath(); c.moveTo(8, 46 + row * 37); c.lineTo(124, 46 + row * 37); c.stroke();
    }
  });
  for (const [key, page] of [['grimoire', '#fff8e6'], ['grimoire_lu', '#cfc6b4']] as const) make(scene, key, 84, 92, (c) => {
    blob(c, 42, 82, 25, 8, '#6f688f'); c.fillStyle = '#9b6a3c'; c.beginPath(); c.roundRect(36, 44, 12, 38, 3); c.fill(); c.stroke();
    shape(c, '#7d4fb0', () => { c.moveTo(4, 18); c.lineTo(80, 18); c.lineTo(74, 52); c.lineTo(10, 52); });
    shape(c, page, () => { c.moveTo(42, 18); c.quadraticCurveTo(24, 4, 9, 12); c.lineTo(14, 44); c.quadraticCurveTo(28, 38, 42, 48); c.quadraticCurveTo(56, 38, 70, 44); c.lineTo(75, 12); c.quadraticCurveTo(60, 4, 42, 18); });
    c.lineWidth = 2; c.beginPath(); c.moveTo(42, 18); c.lineTo(42, 47); for (const y of [20, 27, 34]) { c.moveTo(18, y - 3); c.lineTo(35, y); c.moveTo(49, y); c.lineTo(66, y - 3); } c.stroke();
  });

  // Piñata : un âne en papier pendu à sa potence.
  make(scene, 'potence', 120, 176, (c) => {
    blob(c, 20, 167, 17, 7, '#6f688f'); c.lineWidth = 13; c.beginPath(); c.moveTo(20, 164); c.lineTo(20, 12); c.lineTo(92, 12); c.stroke(); c.strokeStyle = '#b98149'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(22, 44); c.lineTo(50, 14); c.stroke(); c.strokeStyle = '#9b6a3c'; c.lineWidth = 4; c.stroke();
  });
  make(scene, 'pinata', 112, 132, (c) => {
    c.beginPath(); c.moveTo(56, 0); c.lineTo(56, 50); c.stroke();
    const bands = ['#f5a6d6', '#ffe27a', '#93dc90', '#86b9f5'];
    for (const x of [28, 42, 66, 80]) { c.fillStyle = bands[(x / 14 | 0) % 4]!; c.beginPath(); c.roundRect(x - 6, 86, 13, 36, 4); c.fill(); c.stroke(); }
    c.save(); c.beginPath(); c.roundRect(18, 46, 72, 48, 18); c.clip(); bands.forEach((b, k) => { c.fillStyle = b; c.fillRect(16, 46 + k * 12, 80, 12); });
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; for (let y = 57; y < 96; y += 12) { c.beginPath(); for (let x = 16; x <= 94; x += 6) c.lineTo(x, y + (x / 6 % 2 ? 3 : -1)); c.stroke(); } c.restore();
    c.beginPath(); c.roundRect(18, 46, 72, 48, 18); c.stroke();
    shape(c, '#86b9f5', () => { c.moveTo(78, 60); c.lineTo(76, 28); c.quadraticCurveTo(88, 20, 98, 32); c.lineTo(110, 46); c.quadraticCurveTo(108, 60, 94, 56); });
    for (const x of [78, 88]) shape(c, '#f5a6d6', () => { c.moveTo(x, 32); c.lineTo(x - 3, 8); c.lineTo(x + 8, 28); });
    c.fillStyle = INK; c.beginPath(); c.arc(92, 38, 3.4, 0, 7); c.fill(); c.lineWidth = 3; c.beginPath(); c.arc(103, 48, 4, 0.4, 2.4); c.stroke();
    shape(c, '#ffe27a', () => { c.moveTo(20, 62); c.lineTo(4, 74); c.lineTo(8, 90); c.lineTo(20, 76); });
  });
}
