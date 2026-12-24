import type Phaser from 'phaser';
import { shape } from './village-art';
import { blob, INK, make } from './textures';

/** Plantes de chaque région : `tall` contre les haies, `low` un peu partout. `flex` : souplesse au vent. */
export const PLANTS: Record<string, { key: string; flex: number; tall: boolean }[]> = {
  potager: [
    { key: 'pl_herbe', flex: 1.2, tall: true }, { key: 'pl_tournesol', flex: 0.8, tall: true }, { key: 'pl_fanes', flex: 1, tall: true },
    { key: 'pl_marguerites', flex: 1.1, tall: false }, { key: 'pl_touffe', flex: 1.2, tall: false },
  ],
  neiges: [
    { key: 'pl_sapin', flex: 0.35, tall: true }, { key: 'pl_roseaux', flex: 1.1, tall: true }, { key: 'pl_houx', flex: 0.4, tall: true },
    { key: 'pl_perce_neige', flex: 1.1, tall: false }, { key: 'pl_brindilles', flex: 0.9, tall: false },
  ],
  plage: [
    { key: 'pl_oyat', flex: 1.3, tall: true }, { key: 'pl_palme', flex: 0.8, tall: true }, { key: 'pl_fanion', flex: 0.5, tall: true },
    { key: 'pl_hibiscus', flex: 0.9, tall: false }, { key: 'pl_oyat_petit', flex: 1.3, tall: false },
  ],
};

type C = CanvasRenderingContext2D;

/** Brins d'herbe en éventail, depuis un même pied. */
function blades(c: C, x: number, y: number, list: readonly (readonly [number, number])[], width: number, colors: readonly string[]): void {
  // Un seul contour autour de la touffe, et des brins clairs par-dessus : de l'encre partout la rendrait noire.
  for (const ink of [true, false]) list.forEach(([dx, h], i) => {
    c.beginPath();
    c.moveTo(x - width + dx * 0.12, y);
    c.quadraticCurveTo(x + dx * 0.25 - width * 0.6, y - h * 0.6, x + dx, y - h);
    c.quadraticCurveTo(x + dx * 0.35 + width * 0.7, y - h * 0.5, x + width + dx * 0.12, y);
    c.closePath();
    if (ink) { c.lineWidth = 5; c.stroke(); } else { c.fillStyle = colors[i % colors.length]!; c.fill(); }
  });
}

function daisy(c: C, x: number, y: number, r: number, petal: string, heart: string, n = 8): void {
  for (const ink of [true, false]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.7, r * 0.52, r * 0.48, 0, 0, 7);
    if (ink) { c.lineWidth = 5; c.stroke(); } else { c.fillStyle = petal; c.fill(); }
  }
  c.beginPath(); c.ellipse(x, y, r * 0.5, r * 0.45, 0, 0, 7); c.fillStyle = heart; c.fill();
}

export function makeNatureTextures(scene: Phaser.Scene): void {
  // --- Potager
  make(scene, 'pl_herbe', 64, 62, (c) => { c.lineWidth = 3; blades(c, 32, 58, [[-25, 30], [24, 32], [-15, 44], [16, 47], [0, 53]], 7, ['#4f9a5e', '#4f9a5e', '#6fb872', '#6fb872', '#8ccf86']); });
  make(scene, 'pl_touffe', 40, 30, (c) => { c.lineWidth = 2.5; blades(c, 20, 27, [[-14, 14], [14, 15], [0, 22]], 6, ['#4f9a5e', '#6fb872', '#8ccf86']); });
  make(scene, 'pl_tournesol', 60, 98, (c) => {
    c.lineWidth = 8; c.beginPath(); c.moveTo(30, 94); c.quadraticCurveTo(26, 64, 31, 34); c.stroke();
    c.strokeStyle = '#5aa664'; c.lineWidth = 4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3;
    shape(c, [[29, 72], [8, 60], [10, 76]], '#6fb872'); shape(c, [[30, 62], [52, 52], [49, 67]], '#6fb872');
    daisy(c, 31, 24, 16, '#ffd84f', '#8a5a3a', 11);
    c.fillStyle = INK; for (const x of [27, 35]) { c.beginPath(); c.arc(x, 23, 1.8, 0, 7); c.fill(); }
    c.lineWidth = 2; c.beginPath(); c.arc(31, 26, 4, 0.3, 2.8); c.stroke();
  });
  make(scene, 'pl_fanes', 58, 60, (c) => {
    blob(c, 29, 53, 13, 7, '#f0954a'); c.lineWidth = 3;
    for (const [dx, h] of [[-20, 32], [20, 34], [-8, 45], [9, 46]] as const) {
      c.lineWidth = 3; c.beginPath(); c.moveTo(29, 49); c.quadraticCurveTo(29 + dx * 0.3, 50 - h * 0.7, 29 + dx, 52 - h); c.stroke();
      c.lineWidth = 2.5; for (const k of [0.55, 0.78, 1]) blob(c, 29 + dx * k, 52 - h * k, 6.5, 5, k === 1 ? '#8ccf86' : '#5aa664');
    }
  });
  make(scene, 'pl_marguerites', 50, 42, (c) => {
    c.lineWidth = 3; for (const [x, y] of [[13, 16], [34, 11], [26, 25]] as const) { c.beginPath(); c.moveTo(25, 40); c.quadraticCurveTo(x, 34, x, y); c.stroke(); }
    daisy(c, 13, 14, 6.5, '#ffffff', '#ffd84f', 6); daisy(c, 35, 10, 6.5, '#f7b7d2', '#ffd84f', 6); daisy(c, 26, 24, 6, '#ffffff', '#ffd84f', 6);
  });
  // --- Neiges
  make(scene, 'pl_sapin', 66, 92, (c) => {
    c.fillStyle = '#8a6248'; c.fillRect(28, 76, 10, 14); c.strokeRect(28, 76, 10, 14);
    for (const [y, w, h] of [[80, 29, 30], [60, 23, 28], [40, 17, 28]] as const) {
      c.beginPath(); c.moveTo(33, y - h); c.lineTo(33 + w, y); c.quadraticCurveTo(33, y + 7, 33 - w, y); c.closePath(); c.fillStyle = '#3f8a80'; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(33, y - h + 2); c.lineTo(33 + w * 0.62, y - h * 0.36); c.quadraticCurveTo(33 + w * 0.3, y - h * 0.2, 33 + w * 0.18, y - h * 0.42); c.quadraticCurveTo(33, y - h * 0.1, 33 - w * 0.24, y - h * 0.4); c.quadraticCurveTo(33 - w * 0.4, y - h * 0.2, 33 - w * 0.62, y - h * 0.36); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2.5; c.stroke(); c.lineWidth = 4;
    }
  });
  make(scene, 'pl_roseaux', 56, 74, (c) => {
    for (const [dx, h] of [[-18, 44], [17, 50], [-6, 62], [6, 40]] as const) {
      c.lineWidth = 3.5; c.beginPath(); c.moveTo(28 + dx * 0.2, 70); c.quadraticCurveTo(28 + dx * 0.4, 70 - h * 0.6, 28 + dx, 72 - h); c.stroke();
      c.lineWidth = 2.5; c.save(); c.translate(28 + dx, 70 - h); c.rotate(dx * 0.012); blob(c, 0, 0, 4.5, 10, '#a98a78'); blob(c, 0, -7, 4.8, 4, '#ffffff'); c.restore();
    }
    blob(c, 28, 70, 17, 4, '#ffffff');
  });
  make(scene, 'pl_houx', 68, 54, (c) => {
    c.lineWidth = 3.5; blob(c, 20, 36, 17, 14, '#3f8a80'); blob(c, 48, 36, 17, 14, '#3f8a80'); blob(c, 34, 28, 19, 17, '#4d9d90');
    c.beginPath(); c.moveTo(14, 25); c.quadraticCurveTo(18, 6, 34, 7); c.quadraticCurveTo(50, 6, 54, 25); c.quadraticCurveTo(46, 19, 42, 26); c.quadraticCurveTo(34, 17, 27, 26); c.quadraticCurveTo(21, 19, 14, 25); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3; c.stroke();
    c.lineWidth = 2; for (const [x, y] of [[19, 38], [25, 42], [46, 40], [38, 34]] as const) blob(c, x, y, 3.6, 3.6, '#c4478c');
  });
  make(scene, 'pl_perce_neige', 44, 38, (c) => {
    c.lineWidth = 2.5; blob(c, 22, 34, 15, 4, '#ffffff');
    for (const [dx, h] of [[-11, 20], [11, 23], [0, 28]] as const) {
      c.lineWidth = 3; c.strokeStyle = '#4d9d90'; c.beginPath(); c.moveTo(22, 34); c.quadraticCurveTo(22 + dx * 0.5, 30 - h, 22 + dx, 36 - h); c.stroke(); c.strokeStyle = INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(22 + dx, 34 - h); c.quadraticCurveTo(28 + dx, 40 - h, 25 + dx, 45 - h); c.lineTo(22 + dx, 42 - h); c.lineTo(19 + dx, 45 - h); c.quadraticCurveTo(16 + dx, 40 - h, 22 + dx, 34 - h); c.fillStyle = '#ffffff'; c.fill(); c.stroke();
    }
  });
  make(scene, 'pl_brindilles', 44, 36, (c) => {
    c.lineWidth = 5; for (const pass of [0, 1]) { if (pass) { c.strokeStyle = '#a98a78'; c.lineWidth = 2; } c.beginPath(); c.moveTo(22, 33); c.lineTo(20, 14); c.moveTo(21, 22); c.lineTo(9, 10); c.moveTo(21, 26); c.lineTo(35, 9); c.moveTo(29, 16); c.lineTo(38, 19); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 2; blob(c, 9, 9, 4, 3, '#ffffff'); blob(c, 20, 12, 4, 3, '#ffffff'); blob(c, 35, 8, 4, 3, '#ffffff');
  });
  // --- Plage
  make(scene, 'pl_oyat', 70, 70, (c) => { c.lineWidth = 3; blades(c, 35, 66, [[-30, 30], [30, 34], [-20, 48], [20, 52], [-6, 62], [8, 56]], 5.5, ['#9db76a', '#9db76a', '#b7cc7c', '#b7cc7c', '#d3df9a', '#c9d78c']); });
  make(scene, 'pl_oyat_petit', 44, 34, (c) => { c.lineWidth = 2.5; blades(c, 22, 31, [[-17, 15], [17, 17], [-5, 26], [6, 23]], 4.6, ['#9db76a', '#b7cc7c', '#d3df9a', '#c9d78c']); });
  make(scene, 'pl_palme', 96, 84, (c) => {
    c.beginPath(); c.moveTo(40, 80); c.quadraticCurveTo(43, 60, 46, 42); c.lineTo(54, 42); c.quadraticCurveTo(54, 62, 57, 80); c.closePath(); c.fillStyle = '#b98a5c'; c.fill(); c.stroke();
    c.lineWidth = 2; for (const y of [54, 64, 73]) { c.beginPath(); c.moveTo(43, y); c.quadraticCurveTo(49, y + 4, 55, y); c.stroke(); } c.lineWidth = 3.5;
    for (const [x, y, bx, by] of [[4, 50, 20, 16], [92, 50, 76, 16], [14, 24, 34, 8], [84, 22, 66, 6], [48, 6, 40, 20]] as const) { c.beginPath(); c.moveTo(50, 42); c.quadraticCurveTo(bx, by - 6, x, y); c.quadraticCurveTo(bx + (x < 50 ? 12 : -12), by + 14, 50, 44); c.closePath(); c.fillStyle = y > 40 ? '#4fa878' : '#6cc58c'; c.fill(); c.stroke(); }
    c.lineWidth = 3; blob(c, 44, 46, 5.5, 5.5, '#8a5a3a'); blob(c, 56, 47, 5.5, 5.5, '#8a5a3a');
  });
  make(scene, 'pl_fanion', 52, 74, (c) => {
    blob(c, 14, 68, 12, 5, '#ecd3a4'); c.lineWidth = 7; c.beginPath(); c.moveTo(14, 67); c.lineTo(14, 6); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.5;
    shape(c, [[16, 7], [48, 18], [16, 31]], '#58b8e0'); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(17, 15); c.lineTo(38, 18); c.lineTo(17, 23); c.fill();
  });
  make(scene, 'pl_hibiscus', 52, 42, (c) => {
    c.lineWidth = 2.5; for (const [x, y, a] of [[12, 32, -0.4], [40, 32, 0.4], [26, 34, 0]] as const) { c.save(); c.translate(x, y); c.rotate(a); blob(c, 0, 0, 11, 6, '#4fa878'); c.restore(); }
    for (const [x, y, color] of [[17, 18, '#ffa9cf'], [36, 15, '#fff3b0']] as const) { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; blob(c, x + Math.cos(a) * 6.5, y + Math.sin(a) * 6, 5.6, 5.2, color); } blob(c, x, y, 3, 3, '#c4478c'); }
  });

  // Ce qui s'envole quand on secoue une plante ou une haie.
  make(scene, 'brin_potager', 20, 14, (c) => { c.lineWidth = 2; c.beginPath(); c.moveTo(2, 8); c.quadraticCurveTo(9, 0, 18, 6); c.quadraticCurveTo(10, 14, 2, 8); c.fillStyle = '#8ccf86'; c.fill(); c.stroke(); });
  make(scene, 'brin_neiges', 16, 16, (c) => { c.lineWidth = 1.5; c.strokeStyle = '#9cc4e4'; blob(c, 8, 8, 5.5, 5.5, '#ffffff'); });
  make(scene, 'brin_plage', 22, 10, (c) => { c.lineWidth = 2; c.beginPath(); c.moveTo(2, 7); c.quadraticCurveTo(11, 0, 20, 4); c.quadraticCurveTo(12, 9, 2, 7); c.fillStyle = '#d3df9a'; c.fill(); c.stroke(); });
  make(scene, 'pollen', 14, 14, (c) => { const g = c.createRadialGradient(7, 7, 0, 7, 7, 7); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,230,.7)'); g.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = g; c.fillRect(0, 0, 14, 14); });
  make(scene, 'pas', 14, 9, (c) => { c.fillStyle = '#5a4a72'; c.beginPath(); c.ellipse(7, 4.5, 6, 3.4, 0, 0, 7); c.fill(); });
  make(scene, 'ombre_nuage', 620, 300, (c) => {
    // Un vrai flou : le bord ne doit jamais ressembler à une zone de danger.
    for (const [x, y, r] of [[190, 160, 150], [320, 130, 130], [440, 165, 140], [300, 185, 120]] as const) { c.save(); c.translate(x, y); c.scale(1, 0.62); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(30,24,80,.75)'); g.addColorStop(0.55, 'rgba(30,24,80,.4)'); g.addColorStop(1, 'rgba(30,24,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore(); }
  });

  // Oiseaux perchés sur les haies, ailes fermées puis ouvertes.
  for (const [id, back, belly, beak] of [['potager', '#8a6a4c', '#e2bd8c', '#f2c14e'], ['neiges', '#6a7bb0', '#ffb79a', '#4b3048'], ['plage', '#49b89a', '#ffe27a', '#ff9f6a']] as const) {
    make(scene, `oiseau_${id}`, 36, 32, (c) => { c.lineWidth = 3; shape(c, [[10, 18], [1, 13], [3, 23]], back); blob(c, 17, 19, 10, 8.5, back); blob(c, 20, 22, 6, 5, belly); blob(c, 24, 10, 7, 7, back); shape(c, [[30, 9], [35, 11], [30, 13]], beak); c.fillStyle = INK; c.beginPath(); c.arc(26, 9, 1.7, 0, 7); c.fill(); c.lineWidth = 2; for (const x of [15, 20]) { c.beginPath(); c.moveTo(x, 27); c.lineTo(x, 31); c.stroke(); } });
    make(scene, `oiseau_${id}_vol`, 48, 36, (c) => { c.lineWidth = 3; shape(c, [[14, 21], [3, 17], [5, 26]], back); shape(c, [[20, 18], [12, 2], [28, 14]], belly); blob(c, 22, 21, 11, 7, back); shape(c, [[22, 19], [26, 1], [31, 17]], back); blob(c, 33, 16, 6.5, 6.5, back); shape(c, [[39, 15], [45, 17], [39, 19]], beak); c.fillStyle = INK; c.beginPath(); c.arc(35, 15, 1.7, 0, 7); c.fill(); });
  }
  // Petites bêtes qui détalent : grenouille, lapin des neiges, lézard.
  make(scene, 'bete_potager', 36, 30, (c) => { c.lineWidth = 3; blob(c, 9, 23, 7, 5, '#74b84e'); blob(c, 18, 19, 13, 9, '#8fd05f'); blob(c, 21, 23, 8, 4, '#e4f3b0'); blob(c, 19, 8, 5, 5, '#8fd05f'); blob(c, 28, 9, 5, 5, '#8fd05f'); c.fillStyle = INK; for (const x of [20, 29]) { c.beginPath(); c.arc(x, 8, 2, 0, 7); c.fill(); } c.lineWidth = 2; c.beginPath(); c.arc(25, 15, 5, 0.3, 2.6); c.stroke(); });
  make(scene, 'bete_neiges', 40, 38, (c) => { c.lineWidth = 3; blob(c, 6, 26, 5, 5, '#ffffff'); blob(c, 17, 26, 12, 9, '#f2f6ff'); for (const [x, a] of [[25, -0.25], [31, 0.15]] as const) { c.save(); c.translate(x, 9); c.rotate(a); blob(c, 0, 0, 3.6, 8.5, '#f2f6ff'); c.fillStyle = '#f7b7d2'; c.beginPath(); c.ellipse(0, 1, 1.4, 5, 0, 0, 7); c.fill(); c.restore(); } blob(c, 28, 21, 8, 7.5, '#f2f6ff'); c.fillStyle = INK; c.beginPath(); c.arc(30, 19, 1.8, 0, 7); c.fill(); blob(c, 36, 22, 1.4, 1.2, '#f7b7d2'); blob(c, 22, 34, 6, 3, '#f2f6ff'); });
  make(scene, 'bete_plage', 48, 24, (c) => { c.lineWidth = 7; c.beginPath(); c.moveTo(18, 15); c.quadraticCurveTo(8, 20, 3, 9); c.stroke(); c.strokeStyle = '#5cc4b4'; c.lineWidth = 3; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; for (const x of [17, 28]) { c.beginPath(); c.moveTo(x, 17); c.lineTo(x - 4, 22); c.stroke(); } blob(c, 23, 14, 11, 5.5, '#5cc4b4'); blob(c, 37, 11, 7, 5.5, '#7fdcc0'); c.fillStyle = INK; c.beginPath(); c.arc(39, 9, 1.8, 0, 7); c.fill(); c.fillStyle = '#ffe27a'; for (const x of [18, 23, 28]) { c.beginPath(); c.arc(x, 12, 1.6, 0, 7); c.fill(); } });
  make(scene, 'poisson_saut', 38, 24, (c) => { c.lineWidth = 3; shape(c, [[11, 12], [1, 4], [3, 21]], '#5a8fc4'); blob(c, 21, 12, 13, 7.5, '#86b9f5'); blob(c, 23, 15, 8, 3, '#e3f0ff'); c.fillStyle = INK; c.beginPath(); c.arc(28, 10, 1.9, 0, 7); c.fill(); });
}
