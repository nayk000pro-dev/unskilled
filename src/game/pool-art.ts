import type Phaser from 'phaser';
import { INK, blob, lids, make, makeParts, shape, shout, type Layer } from './textures';

/** Poste de Maurice : le maître-nageur, sa bouée, sa chaise et ses drapeaux. */
const SKIN = '#8296b4', DEEP = '#64779a', PALE = '#b9c8de', TEAL = '#58b8b4', LEMON = '#ffe27a', CREAM = '#fff4dc', ROSE = '#e58ab5';

/** Trois humeurs : tranquille, équipé, furieux. `hide` : il se cache les yeux et compte. */
function maurice(c: CanvasRenderingContext2D, mood: 0 | 1 | 2, hide: boolean, on: Layer): void {
  c.lineWidth = 5;
  const face = mood === 2 ? '#c98aa6' : SKIN;
  // Queue et nageoires arrière, dans des claquettes.
    on('queue', () => {
  shape(c, DEEP, () => { c.moveTo(70, 206); c.quadraticCurveTo(24, 206, 8, 178); c.quadraticCurveTo(34, 178, 44, 190); c.quadraticCurveTo(40, 170, 54, 160); c.quadraticCurveTo(74, 178, 92, 198); });
    });
  for (const [x, w] of [[100, 32], [172, 34]] as const) on(x < 120 ? 'pied1' : 'pied2', () => { blob(c, x, 232, w, 11, DEEP); c.lineWidth = 11; c.beginPath(); c.moveTo(x - 17, 229); c.quadraticCurveTo(x, 216, x + 18, 229); c.stroke(); c.lineWidth = 5; c.strokeStyle = TEAL; c.stroke(); c.strokeStyle = INK; });
  // Nageoire du fond, sur la hanche.
    on('brasD', () => {
  shape(c, DEEP, () => { c.moveTo(192, 128); c.quadraticCurveTo(238, 134, 240, 166); c.quadraticCurveTo(232, 186, 204, 182); c.quadraticCurveTo(212, 164, 190, 158); });
    });
  // Corps en poire.
    on('corps', () => {
  shape(c, SKIN, () => { c.moveTo(76, 108); c.quadraticCurveTo(84, 66, 138, 66); c.quadraticCurveTo(192, 66, 200, 112); c.quadraticCurveTo(224, 160, 212, 200); c.quadraticCurveTo(200, 232, 136, 232); c.quadraticCurveTo(66, 232, 58, 196); c.quadraticCurveTo(52, 156, 76, 108); });
  // Débardeur de surveillance, trop court : le ventre dépasse.
  const shirt = () => { c.moveTo(78, 112); c.quadraticCurveTo(138, 136, 198, 112); c.quadraticCurveTo(212, 146, 214, 170); c.quadraticCurveTo(138, 196, 57, 172); c.quadraticCurveTo(60, 142, 78, 112); };
  c.fillStyle = PALE; c.beginPath(); c.ellipse(146, 194, 58, 28, 0, 0, 7); c.fill();
  c.lineWidth = 3; c.beginPath(); c.arc(156, 200, 4, 0.3, 3); c.stroke(); c.lineWidth = 5;
  shape(c, LEMON, shirt);
  c.save(); c.beginPath(); shirt(); c.closePath(); c.clip(); c.fillStyle = '#f0c24e'; c.fillRect(50, 164, 180, 9); c.restore();
  c.fillStyle = TEAL; c.fillRect(156, 140, 24, 8); c.fillRect(164, 132, 8, 24);
  // Slip de bain rayé.
  shape(c, TEAL, () => { c.moveTo(60, 204); c.quadraticCurveTo(136, 232, 212, 202); c.quadraticCurveTo(204, 226, 176, 230); c.quadraticCurveTo(138, 218, 98, 230); c.quadraticCurveTo(70, 226, 60, 204); });
  if (mood === 1) {
    // Bouée canard autour du ventre.
    c.save(); c.translate(138, 186); c.beginPath(); c.ellipse(0, 0, 92, 26, 0, -0.35, Math.PI + 0.35); c.strokeStyle = INK; c.lineWidth = 36; c.stroke(); c.strokeStyle = CREAM; c.lineWidth = 27; c.stroke(); c.setLineDash([26, 30]); c.strokeStyle = ROSE; c.lineCap = 'butt'; c.stroke(); c.setLineDash([]); c.restore();
    c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round';
  }
    });
  // Tête, deux grosses joues, défenses.
    on('tete', () => {
  shape(c, face, () => { c.moveTo(82, 82); c.quadraticCurveTo(78, 24, 140, 20); c.quadraticCurveTo(200, 22, 200, 78); c.quadraticCurveTo(196, 118, 142, 118); c.quadraticCurveTo(88, 116, 82, 82); });
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.ellipse(112, 44, 18, 9, -0.6, 0, 7); c.fill();
  for (const [x, turn] of [[138, 0.1], [170, -0.06]] as const) { c.save(); c.translate(x, 100); c.rotate(turn); shape(c, '#fffdf5', () => { c.moveTo(-9, 0); c.lineTo(9, 0); c.quadraticCurveTo(8, 34, 0, 50); c.quadraticCurveTo(-9, 34, -9, 0); }); c.fillStyle = '#e6dcc4'; c.beginPath(); c.moveTo(3, 8); c.quadraticCurveTo(4, 30, 0, 44); c.quadraticCurveTo(8, 28, 7, 8); c.fill(); c.restore(); }
  for (const x of [134, 174]) blob(c, x, 91, 25, 19, mood === 2 ? '#efc3d3' : '#d5dfee');
    });
  on('cri', () => shout(c, 154, 116, 17, 15), true);
  // Moustache en balai-brosse.
    on('moustache', () => {
  c.lineWidth = 3.5; for (const s of [-1, 1]) for (const [k, y] of [[0, 84], [1, 91], [2, 98]] as const) { const x = s < 0 ? 122 : 186; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 18, y + 1 + k * 2, x + s * (33 - k * 3), y + 8 + k * 7); c.stroke(); }
  c.fillStyle = INK; for (const [x, y] of [[126, 90], [134, 97], [142, 90], [166, 90], [174, 97], [182, 90]] as const) { c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); }
  c.lineWidth = 5; blob(c, 154, 74, 14, 10, '#4f5f80'); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(154, 69, 11, 4, 0, 0, 7); c.fill();
    });
  // Yeux.
  const pair = [[130, -1], [176, 1]] as const;
  if (!hide) {
    on('yeux', () => { for (const [x] of pair) { if (mood === 1) blob(c, x, 55, 21, 17, '#4fa8d8'); blob(c, x, 56, 12, 13, '#ffffff'); } if (mood === 1) { c.beginPath(); c.moveTo(150, 54); c.lineTo(156, 54); c.moveTo(110, 54); c.lineTo(88, 60); c.stroke(); } });
    on('pupilles', () => { for (const [x] of pair) { c.fillStyle = INK; c.beginPath(); c.arc(x + 3, 58, 5.4, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 5, 55, 1.9, 0, 7); c.fill(); } });
    lids(c, on, [[130, 56], [176, 56]], 13, mood === 1 ? '#4fa8d8' : face);
    on('sourcils', () => { c.lineWidth = 8; for (const [x, s] of pair) { c.beginPath(); c.moveTo(x + s * 15, mood === 2 ? 34 : 38); c.lineTo(x - s * 11, mood === 0 ? 40 : 46); c.stroke(); } });
  }
    on('casquette', () => {
  if (mood === 2) {
    // Casquette perdue : une bosse, un pansement, de la vapeur.
    blob(c, 142, 20, 15, 11, '#dba0b8'); c.save(); c.translate(142, 18); c.rotate(0.5); c.fillStyle = CREAM; c.beginPath(); c.roundRect(-12, -4, 24, 8, 3); c.fill(); c.lineWidth = 3; c.stroke(); c.restore();
    c.lineWidth = 4; c.strokeStyle = '#8c3f63'; c.beginPath(); c.moveTo(98, 34); c.lineTo(106, 42); c.lineTo(98, 48); c.lineTo(108, 54); c.stroke(); c.strokeStyle = INK; c.lineWidth = 5;
  } else {
    shape(c, '#ffffff', () => { c.moveTo(90, 38); c.quadraticCurveTo(94, 2, 142, 0); c.quadraticCurveTo(188, 2, 192, 34); c.quadraticCurveTo(142, 18, 90, 38); });
    shape(c, TEAL, () => { c.moveTo(128, 25); c.quadraticCurveTo(176, 14, 194, 34); c.quadraticCurveTo(220, 36, 224, 45); c.quadraticCurveTo(180, 45, 130, 34); });
    c.save(); c.translate(136, 13); blob(c, 0, 0, 8, 8, CREAM); c.strokeStyle = ROSE; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 4.5, 0, 7); c.stroke(); c.restore(); c.strokeStyle = INK; c.lineWidth = 5;
  }
    });
  // Sifflet au cou.
    on('sifflet', () => {
  c.lineWidth = 4; c.beginPath(); c.moveTo(98, 120); c.quadraticCurveTo(112, 150, 122, 152); c.stroke();
  blob(c, 124, 160, 11, 10, '#f2f5fa'); c.fillStyle = '#f2f5fa'; c.beginPath(); c.roundRect(124, 150, 22, 9, 3); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(124, 160, 3.5, 0, 7); c.fill();
    });
  c.lineWidth = 5;
  if (hide) {
    // Les deux nageoires sur les yeux : il compte, sans tricher.
    for (const [x, s] of [[130, -1], [178, 1]] as const) shape(c, s < 0 ? SKIN : DEEP, () => { c.moveTo(x + s * 58, 138); c.quadraticCurveTo(x + s * 62, 88, x + s * 24, 50); c.quadraticCurveTo(x, 34, x - s * 20, 48); c.quadraticCurveTo(x - s * 22, 66, x + s * 4, 72); c.quadraticCurveTo(x + s * 28, 92, x + s * 32, 142); });
  } else {
    // Nageoire de devant, qui tient sa bouée.
    on('brasG', () => {
    c.save(); c.translate(54, 168); c.rotate(-0.25); ring(c, 0, 0, 40, 40, 17); c.restore();
    shape(c, SKIN, () => { c.moveTo(74, 118); c.quadraticCurveTo(34, 132, 36, 168); c.quadraticCurveTo(44, 188, 62, 180); c.quadraticCurveTo(66, 160, 92, 152); });
    });
  }
}

/** Anneau rayé vu de face ou couché. */
function ring(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, wide: number): void {
  const path = () => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
  c.save(); c.lineCap = 'butt';
  path(); c.strokeStyle = INK; c.lineWidth = wide + 9; c.stroke();
  path(); c.strokeStyle = CREAM; c.lineWidth = wide; c.stroke();
  c.strokeStyle = TEAL; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, i * 1.571 + 0.3, i * 1.571 + 0.98); c.stroke(); }
  c.restore();
}

export function makePoolTextures(scene: Phaser.Scene): void {
  for (const mood of [0, 1, 2] as const) for (const hide of [false, true]) (hide ? make : makeParts)(scene, `maurice${mood || ''}${hide ? '_compte' : ''}`, 250, 250, (c, on: Layer = (_id, piece, extra) => { if (!extra) piece(); }) => maurice(c, mood, hide, on));
  make(scene, 'bouee_maurice', 112, 74, (c) => ring(c, 56, 37, 40, 23, 17));
  // Chaise haute, perchée sur le paravent du fond.
  make(scene, 'chaise_mns', 120, 190, (c) => {
    c.lineWidth = 13; for (const [a, b] of [[34, 14], [86, 106]] as const) { c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.moveTo(a, 82); c.lineTo(b, 184); c.stroke(); c.strokeStyle = '#fffaf0'; c.lineWidth = 6; c.stroke(); }
    for (const [y, k] of [[112, 0], [140, 5], [166, 10]] as const) { c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.moveTo(30 - k, y); c.lineTo(90 + k, y); c.stroke(); c.strokeStyle = '#fffaf0'; c.lineWidth = 5; c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 4;
    c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(24, 18, 72, 50, 8); c.fill(); c.stroke(); c.fillStyle = TEAL; c.fillRect(54, 28, 11, 30); c.fillRect(44, 37, 31, 11);
    c.fillStyle = LEMON; c.beginPath(); c.roundRect(18, 68, 84, 18, 6); c.fill(); c.stroke();
  });
  // Le drapeau change avec son humeur : vert, jaune, framboise.
  for (const [i, color] of ['#63b57c', '#ffd94f', '#d8406f'].entries()) make(scene, `drapeau${i}`, 100, 170, (c) => {
    c.lineWidth = 11; c.beginPath(); c.moveTo(14, 8); c.lineTo(14, 164); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#fffaf0'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    shape(c, color, () => { c.moveTo(16, 12); c.quadraticCurveTo(40, 2, 58, 14); c.quadraticCurveTo(76, 24, 94, 14); c.lineTo(92, 58); c.quadraticCurveTo(74, 68, 56, 58); c.quadraticCurveTo(38, 48, 16, 58); });
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(36, 24, 13, 5, -0.2, 0, 7); c.fill();
  });
}
