import type Phaser from 'phaser';
import { blob, INK, make, shape } from './textures';

/** Dessins des situations : tambour, nids, cachettes, panier et barrages. */
export function makeSceneTextures(scene: Phaser.Scene): void {



  // Cachettes : feuilles, neige ou sable. Seuls les yeux dépassent.
  const pile = (id: string, body: string, light: string, bits: string) => { for (const key of [id, `${id}_vide`]) make(scene, key, 74, 48, (c) => {
    shape(c, body, () => { c.moveTo(3, 42); c.quadraticCurveTo(10, 20, 24, 18); c.quadraticCurveTo(36, 4, 50, 16); c.quadraticCurveTo(66, 20, 71, 42); c.quadraticCurveTo(37, 52, 3, 42); });
    c.fillStyle = light; for (const [x, y, a] of [[18, 32, 0.4], [54, 24, -0.4], [60, 36, 0.3], [32, 40, 0], [40, 14, -0.2]] as const) { c.beginPath(); c.ellipse(x, y, 7, 4, a, 0, 7); c.fill(); }
    c.fillStyle = bits; for (const [x, y] of [[12, 38], [48, 40], [26, 20], [64, 30]] as const) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
    if (key !== id) return;
    c.fillStyle = '#2b1d3a'; c.beginPath(); c.ellipse(37, 29, 15, 7.5, 0, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; for (const x of [31, 43]) { c.beginPath(); c.ellipse(x, 29, 4.2, 5, 0, 0, 7); c.fill(); }
    c.fillStyle = '#2b1d3a'; for (const x of [32, 44]) { c.beginPath(); c.arc(x, 30, 1.9, 0, 7); c.fill(); }
  }); };
  pile('cachette_potager', '#5c9a5a', '#86c274', '#d99a4a');
  pile('cachette_neiges', '#dbe8f8', '#ffffff', '#9fb7d8');
  pile('cachette_plage', '#dcb67c', '#f3dba9', '#b0824a');

  // Panier de pique-nique, nappe à carreaux et baguette.
  make(scene, 'panier', 82, 74, (c) => {
    c.lineWidth = 9; c.beginPath(); c.arc(41, 40, 27, Math.PI, 0); c.stroke(); c.strokeStyle = '#c08a52'; c.lineWidth = 4; c.beginPath(); c.arc(41, 40, 27, Math.PI, 0); c.stroke(); c.strokeStyle = INK;
    c.save(); c.translate(56, 24); c.rotate(0.5); blob(c, 0, 0, 7, 22, '#e8b36a'); c.restore();
    blob(c, 28, 32, 10, 10, '#7fb8e8');
    shape(c, '#d9a562', () => { c.moveTo(8, 40); c.lineTo(74, 40); c.lineTo(66, 68); c.quadraticCurveTo(41, 74, 16, 68); });
    c.strokeStyle = '#a8763c'; c.lineWidth = 2.5; for (const y of [50, 59]) { c.beginPath(); c.moveTo(12, y); c.lineTo(70, y); c.stroke(); } for (const x of [24, 36, 48, 60]) { c.beginPath(); c.moveTo(x, 44); c.lineTo(41 + (x - 41) * 0.8, 68); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 4;
    shape(c, '#ffffff', () => { c.moveTo(6, 38); c.lineTo(48, 38); c.lineTo(44, 54); c.lineTo(30, 48); c.lineTo(20, 56); });
    c.fillStyle = '#7fb8e8'; for (const [x, y] of [[13, 40], [27, 40], [41, 40], [20, 46], [35, 45]] as const) c.fillRect(x, y, 6, 5);
  });

  // Gâteau d'anniversaire sur son plateau : l'autre appât.
  make(scene, 'gateau', 82, 78, (c) => {
    blob(c, 41, 64, 36, 11, '#cfd8ea');
    shape(c, '#e8b36a', () => { c.moveTo(13, 38); c.lineTo(14, 58); c.quadraticCurveTo(41, 72, 68, 58); c.lineTo(69, 38); });
    shape(c, '#ffc4da', () => { c.moveTo(12, 34); c.quadraticCurveTo(14, 54, 23, 48); c.quadraticCurveTo(30, 60, 38, 51); c.quadraticCurveTo(46, 60, 54, 50); c.quadraticCurveTo(64, 56, 70, 34); });
    blob(c, 41, 34, 29, 12, '#ffe0ec');
    for (const [x, y] of [[27, 32], [41, 37], [55, 32]] as const) { c.lineWidth = 3; c.fillStyle = '#8fc6ef'; c.fillRect(x - 3, y - 17, 6, 17); c.strokeRect(x - 3, y - 17, 6, 17); blob(c, x, y - 23, 3.5, 5, '#ffe27a'); }
  });

  // Barrages : ronces, glaçons, bouées empilées.
  make(scene, 'barrage_potager', 112, 112, (c) => {
    const vine = (path: () => void) => { c.strokeStyle = INK; c.lineWidth = 14; c.beginPath(); path(); c.stroke(); c.strokeStyle = '#4f7f4a'; c.lineWidth = 7; c.beginPath(); path(); c.stroke(); c.strokeStyle = INK; c.lineWidth = 4; };
    vine(() => { c.moveTo(12, 104); c.bezierCurveTo(0, 40, 60, 90, 50, 26); }); vine(() => { c.moveTo(100, 104); c.bezierCurveTo(112, 30, 40, 70, 74, 18); }); vine(() => { c.moveTo(14, 70); c.bezierCurveTo(40, 30, 70, 110, 102, 60); });
    c.fillStyle = '#e9dff5'; for (const [x, y, a] of [[18, 78, 2.6], [40, 60, -0.6], [54, 40, 0.3], [96, 78, 0.2], [70, 54, 2.8], [66, 30, -0.4], [44, 78, 1.4], [82, 80, 1.4], [28, 52, -1.6]] as const) { c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = 3; c.beginPath(); c.moveTo(0, -5); c.lineTo(15, 0); c.lineTo(0, 5); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    blob(c, 50, 24, 9, 8, '#c26bb0'); blob(c, 76, 17, 8, 7, '#c26bb0'); blob(c, 100, 60, 7, 6, '#c26bb0');
  });
  make(scene, 'barrage_neiges', 112, 116, (c) => {
    for (const [x, w, h, k] of [[26, 17, 78, '#a9cdee'], [88, 17, 72, '#a9cdee'], [56, 22, 104, '#c4e0f8'], [40, 12, 48, '#dcefff'], [76, 12, 42, '#dcefff']] as const) {
      shape(c, k, () => { c.moveTo(x - w, 110); c.lineTo(x - w * 0.5, 110 - h * 0.75); c.lineTo(x + 2, 110 - h); c.lineTo(x + w * 0.7, 110 - h * 0.6); c.lineTo(x + w, 110); });
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.moveTo(x - w * 0.5, 104); c.lineTo(x - w * 0.28, 110 - h * 0.7); c.lineTo(x, 110 - h * 0.86); c.lineTo(x - w * 0.1, 104); c.fill();
    }
  });
  make(scene, 'barrage_plage', 112, 116, (c) => {
    for (const [y, a, b] of [[92, '#f2785c', '#fff4dc'], [64, '#58b8b4', '#fff4dc'], [36, '#ffd94f', '#ffffff']] as const) {
      blob(c, 56, y, 46, 21, a);
      c.save(); c.beginPath(); c.ellipse(56, y, 44, 19, 0, 0, 7); c.clip(); c.fillStyle = b; for (const x of [18, 48, 78]) c.fillRect(x, y - 24, 14, 48); c.restore();
      c.beginPath(); c.ellipse(56, y, 46, 21, 0, 0, 7); c.stroke();
    }
    blob(c, 56, 28, 20, 8, '#7a5a86');
    c.lineWidth = 7; c.beginPath(); c.moveTo(56, 28); c.lineTo(56, 4); c.stroke(); c.lineWidth = 4; shape(c, '#ffffff', () => { c.moveTo(57, 3); c.lineTo(84, 10); c.lineTo(57, 18); });
  });

  // Note de musique, dite par le tambour.
  make(scene, 'note', 34, 40, (c) => {
    c.lineWidth = 8; c.beginPath(); c.moveTo(20, 30); c.lineTo(20, 6); c.quadraticCurveTo(24, 14, 30, 14); c.stroke();
    c.strokeStyle = '#a9baff'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(20, 30); c.lineTo(20, 6); c.quadraticCurveTo(24, 14, 30, 14); c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; blob(c, 14, 31, 8, 6, '#a9baff');
  });
}
