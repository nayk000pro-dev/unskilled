import type Phaser from 'phaser';
import { INK, blob, eyes, lids, make, makeParts, shape, shout } from './textures';

/** Dessins de la Plage Caniculaire. Sable rosé et moyen, pour que le blanc et le jaune des coups s'y détachent. */
export const CRAB = '#d8577f', CREAM = '#fff4dc';
const CRAB_DARK = '#a83c63', TEAL = '#58b8b4';

/** Pince de crabe, ouverte vers le haut. */
export function claw(c: CanvasRenderingContext2D, x: number, y: number, turn: number, k: number, color = CRAB, flip = 1): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(k * flip, k);
  shape(c, color, () => { c.moveTo(-4, 8); c.quadraticCurveTo(-17, -2, -12, -18); c.quadraticCurveTo(-6, -27, 1, -25); c.quadraticCurveTo(-3, -16, 1, -9); c.quadraticCurveTo(7, -14, 9, -24); c.quadraticCurveTo(18, -16, 12, -2); c.quadraticCurveTo(9, 7, 4, 9); });
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-8, -10, 2.5, 6, 0.2, 0, 7); c.fill();
  c.restore();
}

/** Tranches d'un parasol ou d'un ballon, sur une forme déjà tracée. */
export function slices(c: CanvasRenderingContext2D, path: () => void, x: number, y: number, n: number, r: number, color: string, squeeze = 1): void {
  c.save(); c.beginPath(); path(); c.closePath(); c.clip(); c.fillStyle = color;
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * squeeze); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r * squeeze); c.fill();
  }
  c.restore();
}

export function makeBeachTextures(scene: Phaser.Scene): void {
  // Paravent de plage, sable et oyats sur le dessus.
  make(scene, 'haie_plage', 128, 112, (c) => {
    c.translate(0, 8);
    const left = () => { c.moveTo(2, 35); c.lineTo(64, 66); c.lineTo(64, 102); c.lineTo(2, 71); }, right = () => { c.moveTo(64, 66); c.lineTo(126, 35); c.lineTo(126, 71); c.lineTo(64, 102); };
    for (const [path, cream, teal, x0, tilt] of [[left, '#ecdcb8', '#6cb6b4', 2, 0.5], [right, '#d3c19c', '#569a9c', 64, -0.5]] as const) {
      shape(c, cream, path);
      c.save(); c.beginPath(); path(); c.closePath(); c.clip(); c.fillStyle = teal;
      for (let i = 0; i < 4; i += 1) { const x = x0 + 4 + i * 15.5, y = (tilt > 0 ? 35 + (x - 2) * 0.5 : 66 - (x - 64) * 0.5); c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 8, y - 4 + 8 * tilt); c.lineTo(x + 8, y + 44 + 8 * tilt); c.lineTo(x, y + 44); c.fill(); }
      c.restore(); c.beginPath(); path(); c.closePath(); c.stroke();
    }
    shape(c, '#a3bd7c', () => { c.moveTo(64, 4); c.quadraticCurveTo(98, 14, 126, 35); c.quadraticCurveTo(94, 50, 64, 66); c.quadraticCurveTo(34, 52, 2, 35); c.quadraticCurveTo(32, 16, 64, 4); });
    c.fillStyle = '#e6cd9c'; for (const [x, y, r] of [[30, 34, 13], [84, 48, 15], [70, 20, 12]] as const) { c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#86a463'; c.lineWidth = 3; for (const [x, y] of [[50, 48], [78, 44], [66, 22]] as const) { c.beginPath(); c.moveTo(x - 10, y); c.quadraticCurveTo(x, y - 6, x + 10, y); c.stroke(); }
    c.strokeStyle = '#4f7f4d'; c.lineWidth = 3.5; for (const [x, y] of [[48, 30], [92, 34]] as const) for (const d of [-8, -3, 3, 8]) { c.beginPath(); c.moveTo(x + d * 0.3, y); c.quadraticCurveTo(x + d * 0.6, y - 9, x + d, y - 14 + Math.abs(d) * 0.6); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 4;
  });
  // Rocher mouillé, coiffé d'algues, une étoile de mer dessus.
  make(scene, 'rock_plage', 102, 90, (c) => {
    shape(c, '#786a8c', () => { c.moveTo(5, 66); c.lineTo(12, 36); c.lineTo(34, 12); c.lineTo(60, 8); c.lineTo(84, 30); c.lineTo(96, 62); c.lineTo(76, 82); c.lineTo(28, 84); });
    c.fillStyle = '#a496b6'; c.beginPath(); c.moveTo(14, 38); c.lineTo(35, 15); c.lineTo(58, 11); c.lineTo(64, 34); c.lineTo(38, 48); c.closePath(); c.fill(); c.fillStyle = '#8c7ea0'; c.beginPath(); c.moveTo(60, 11); c.lineTo(82, 31); c.lineTo(92, 60); c.lineTo(66, 34); c.closePath(); c.fill();
    c.fillStyle = '#6fa583'; for (const [x, y, r] of [[20, 74, 11], [36, 80, 9], [78, 74, 10]] as const) { c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, 7); c.fill(); c.lineWidth = 3; c.stroke(); } c.lineWidth = 4;
    c.save(); c.translate(52, 52); c.rotate(0.3); shape(c, '#f0a9c0', () => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 6 : 15; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }); c.restore();
  });

  // Parasols : bleus, roses ou citron, jamais rouge-orangé.
  for (const [i, color] of ['#4fa8d8', '#e58ab5', '#5bbf9c'].entries()) make(scene, `parasol${i}`, 260, 210, (c) => {
    c.save(); c.lineWidth = 13; c.beginPath(); c.moveTo(130, 60); c.lineTo(130, 200); c.stroke(); c.lineWidth = 6; c.strokeStyle = '#f3ead6'; c.stroke(); c.restore();
    const top = () => { c.moveTo(8, 92); c.quadraticCurveTo(36, 14, 130, 12); c.quadraticCurveTo(224, 14, 252, 92); for (let k = 0; k < 6; k++) { const x = 252 - k * 40.7; c.quadraticCurveTo(x - 20, 112 + Math.sin(((k + 0.5) / 6) * Math.PI) * 22, x - 40.7, 92 + Math.sin(((k + 1) / 6) * Math.PI) * 14); } };
    shape(c, CREAM, top);
    c.save(); c.beginPath(); top(); c.closePath(); c.clip(); c.fillStyle = color;
    for (let k = 0; k < 6; k += 2) { const a = 252 - k * 40.7, b = a - 40.7; c.beginPath(); c.moveTo(130, 10); c.quadraticCurveTo((a + 130) / 2 + (a - 130) * 0.32, 40, a, 130); c.lineTo(b, 130); c.quadraticCurveTo((b + 130) / 2 + (b - 130) * 0.32, 40, 130, 10); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(84, 40, 34, 10, -0.45, 0, 7); c.fill(); c.restore();
    c.beginPath(); top(); c.closePath(); c.stroke();
    blob(c, 130, 11, 7, 7, CREAM);
  });
  // Son ombre : fraîche et bleue, liseré clair. C'est un abri, pas un danger.
  make(scene, 'ombre_parasol', 300, 156, (c) => {
    c.beginPath(); c.ellipse(150, 78, 138, 69, 0, 0, 7); c.fillStyle = 'rgba(58,84,150,0.46)'; c.fill();
    c.strokeStyle = 'rgba(205,238,255,0.9)'; c.lineWidth = 5; c.setLineDash([22, 12]); c.stroke();
  });
  // Serviette et glacière au pied des parasols.
  make(scene, 'serviette', 150, 86, (c) => {
    shape(c, '#7fd0cf', () => { c.moveTo(56, 6); c.lineTo(144, 50); c.lineTo(96, 78); c.lineTo(8, 33); });
    c.save(); c.beginPath(); c.moveTo(56, 6); c.lineTo(144, 50); c.lineTo(96, 78); c.lineTo(8, 33); c.closePath(); c.clip(); c.strokeStyle = '#fff4dc'; c.lineWidth = 9; for (const d of [14, 38, 62]) { c.beginPath(); c.moveTo(56 + d - 4, 4 + d * 0.5); c.lineTo(6 + d, 34 + d * 0.5); c.stroke(); } c.restore();
  });
  make(scene, 'flaque_glace', 200, 104, (c) => {
    c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 0.9 + 0.08 * Math.sin(a * 5) + 0.05 * Math.sin(a * 3 + 1); c.lineTo(100 + Math.cos(a) * 92 * r, 52 + Math.sin(a) * 46 * r); } c.closePath();
    c.fillStyle = '#ffd9e8'; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#d6f4e2'; c.beginPath(); c.ellipse(72, 46, 34, 14, 0.2, 0, 7); c.fill(); c.fillStyle = '#ffffff'; for (const [x, y] of [[120, 36], [134, 62], [92, 66]] as const) { c.beginPath(); c.ellipse(x, y, 9, 4, 0, 0, 7); c.fill(); }
  });









  // Bernard : un bernard-l'ermite en vacances. Trois tenues : seau, caravane, puis slip de bain.
  for (const [key, home] of [['bernard', 'seau'], ['bernard2', 'caravane'], ['bernard3', '']] as const) makeParts(scene, key, 280, 236, (c, on) => {
    c.lineWidth = 5;
    on('maison', () => { if (home === 'caravane') {
      c.save(); c.translate(94, 104); c.rotate(-0.08);
      c.fillStyle = CREAM; c.beginPath(); c.roundRect(-86, -76, 172, 128, 38); c.fill(); c.stroke();
      c.save(); c.beginPath(); c.roundRect(-84, -74, 168, 124, 36); c.clip(); c.fillStyle = TEAL; c.fillRect(-90, 8, 180, 50); c.fillStyle = '#ffffff'; c.fillRect(-90, 3, 180, 7); c.restore();
      c.beginPath(); c.roundRect(-86, -76, 172, 128, 38); c.stroke();
      c.fillStyle = '#9fdcf5'; c.beginPath(); c.roundRect(-62, -48, 54, 40, 9); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-35, -48); c.lineTo(-35, -8); c.stroke();
      shape(c, '#e58ab5', () => { c.moveTo(-60, -46); c.lineTo(-37, -46); c.quadraticCurveTo(-48, -30, -60, -26); });
      c.fillStyle = '#e8d6b0'; c.beginPath(); c.roundRect(12, -44, 42, 84, 9); c.fill(); c.stroke(); blob(c, 45, 0, 3, 3, '#f2bd45');
      // Auvent rayé et antenne.
      shape(c, CREAM, () => { c.moveTo(-74, -54); c.lineTo(0, -54); c.lineTo(8, -34); c.lineTo(-84, -34); }); c.fillStyle = '#e58ab5'; for (const x of [-76, -46, -16]) { c.beginPath(); c.moveTo(x + 5, -52); c.lineTo(x + 18, -52); c.lineTo(x + 18, -36); c.lineTo(x, -36); c.fill(); }
      c.beginPath(); c.moveTo(-30, -76); c.lineTo(-44, -100); c.moveTo(-30, -76); c.lineTo(-14, -98); c.stroke();
      for (const x of [-44]) { blob(c, x, 54, 20, 20, '#3f3d55'); blob(c, x, 54, 8, 8, '#c9ced8'); }
      c.restore();
    } else if (home === 'seau') {
      c.save(); c.translate(92, 112); c.rotate(-0.5);
      c.beginPath(); c.ellipse(0, 40, 80, 66, 0, 0.35, Math.PI - 0.35); c.lineWidth = 11; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke(); c.strokeStyle = INK;
      shape(c, '#5fa9e0', () => { c.moveTo(-72, 44); c.lineTo(-52, -76); c.lineTo(52, -76); c.lineTo(72, 44); c.quadraticCurveTo(0, 74, -72, 44); });
      blob(c, 0, -76, 52, 15, '#8cc6f0');
      shape(c, '#ffffff', () => { c.moveTo(-68, 22); c.quadraticCurveTo(0, 48, 68, 22); c.lineTo(72, 44); c.quadraticCurveTo(0, 74, -72, 44); });
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(-38, -24, 7, 34, 0.14, 0, 7); c.fill();
      c.save(); c.translate(6, -16); shape(c, '#ffe27a', () => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 11 : 27; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }); c.restore();
      c.restore();
    } else {
      // Sans rien : un derrière tout rose, en slip à fleurs, et un coup de soleil.
      shape(c, '#f2a3b8', () => { c.moveTo(150, 128); c.quadraticCurveTo(116, 82, 66, 96); c.quadraticCurveTo(14, 112, 26, 152); c.quadraticCurveTo(32, 172, 52, 160); c.quadraticCurveTo(44, 144, 62, 142); c.quadraticCurveTo(80, 176, 150, 176); });
      shape(c, '#4fa8d8', () => { c.moveTo(62, 97); c.quadraticCurveTo(96, 86, 124, 104); c.quadraticCurveTo(104, 134, 112, 172); c.quadraticCurveTo(78, 166, 63, 143); c.quadraticCurveTo(76, 120, 62, 97); });
      c.fillStyle = CREAM; for (const [x, y] of [[84, 108], [94, 140], [106, 118]] as const) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; c.beginPath(); c.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.6, 0, 7); c.fill(); }
      c.fillStyle = '#f2bd45'; for (const [x, y] of [[84, 108], [94, 140], [106, 118]] as const) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      c.strokeStyle = '#c9688a'; c.lineWidth = 3.5; for (const x of [40, 50]) { c.beginPath(); c.moveTo(x, 118); c.quadraticCurveTo(x - 6, 130, x, 142); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 5;
    } });
    // Pattes, tongs aux pieds.
    for (const [i, [x, dx]] of ([[118, -30], [146, -8], [176, 14]] as const).entries()) on(`patte${i}`, () => {
      c.lineWidth = 15; c.beginPath(); c.moveTo(x, 168); c.lineTo(x + dx - 4, 190); c.lineTo(x + dx, 216); c.stroke(); c.lineWidth = 6; c.strokeStyle = CRAB_DARK; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
      blob(c, x + dx + 5, 221, 16, 6, '#7fd0cf');
    });
    // Grosse pince du fond, corps, petite pince.
    on('pinceD', () => {
    c.lineWidth = 19; c.beginPath(); c.moveTo(196, 142); c.lineTo(232, 118); c.stroke(); c.lineWidth = 10; c.strokeStyle = CRAB_DARK; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.2;
    claw(c, 238, 104, 0.35, 2.1, CRAB_DARK, -1);
    });
    on('corps', () => {
    blob(c, 158, 146, 54, 40, CRAB); c.fillStyle = '#f08fae'; c.beginPath(); c.ellipse(146, 122, 26, 10, -0.2, 0, 7); c.fill();
    // Ventre et chemise hawaïenne ouverte.
    blob(c, 168, 158, 32, 25, '#f7b9c9');
    shape(c, '#58b8b4', () => { c.moveTo(110, 124); c.quadraticCurveTo(136, 112, 152, 128); c.quadraticCurveTo(138, 154, 146, 184); c.quadraticCurveTo(116, 180, 106, 152); });
    c.fillStyle = '#fff4dc'; for (const [x, y] of [[122, 136], [128, 164], [140, 132]] as const) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; c.beginPath(); c.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.4, 0, 7); c.fill(); }
    });
    // Yeux sur tiges, lunettes de soleil relevées, bob.
    on('yeux', () => {
    for (const [x, y] of [[158, 84], [190, 84]] as const) { c.lineWidth = 14; c.beginPath(); c.moveTo(x - 4, 118); c.lineTo(x, y); c.stroke(); c.lineWidth = 6; c.strokeStyle = CRAB; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4; }
    for (const [x, y] of [[158, 76], [190, 76]] as const) blob(c, x, y, 16, 17, '#ffffff');
    });
    on('pupilles', () => {
    for (const [x, y] of [[158, 76], [190, 76]] as const) { c.fillStyle = INK; c.beginPath(); c.arc(x + 5, y + 3, 6, 0, 7); c.fill(); }
    });
    on('paupieres', () => {
    for (const [x, y] of [[158, 76], [190, 76]] as const) { c.fillStyle = CRAB; c.beginPath(); c.ellipse(x, y - 9, 17, 9, 0.12, Math.PI, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(x - 16, y - 8); c.lineTo(x + 16, y - (x < 170 ? 3 : 10)); c.stroke(); }
    });
    lids(c, on, [[158, 76], [190, 76]], 16, CRAB);
    on('bob', () => {
    shape(c, '#ffe27a', () => { c.moveTo(130, 62); c.quadraticCurveTo(174, 42, 218, 62); c.quadraticCurveTo(222, 72, 208, 70); c.quadraticCurveTo(174, 56, 140, 71); c.quadraticCurveTo(126, 72, 130, 62); });
    shape(c, '#ffe27a', () => { c.moveTo(146, 58); c.quadraticCurveTo(150, 28, 174, 28); c.quadraticCurveTo(200, 28, 203, 58); c.quadraticCurveTo(174, 48, 146, 58); });
    c.strokeStyle = TEAL; c.lineWidth = 6; c.beginPath(); c.moveTo(149, 51); c.quadraticCurveTo(174, 42, 200, 51); c.stroke(); c.strokeStyle = INK; c.lineWidth = 5;
    });
    // Moustache et crème solaire sur le nez.
    on('moustache', () => {
    c.beginPath(); c.moveTo(168, 128); c.quadraticCurveTo(180, 120, 190, 128); c.quadraticCurveTo(202, 121, 210, 130); c.stroke();
    c.lineWidth = 4; blob(c, 189, 116, 9, 7, '#ffffff');
    });
    on('bouche', () => {
    c.beginPath(); c.moveTo(176, 140); c.quadraticCurveTo(190, home ? 134 : 131, 202, home ? 141 : 139); c.stroke();
    });
    on('cri', () => shout(c, 189, 145, 17, 14), true);
    on('pinceG', () => {
    c.lineWidth = 17; c.beginPath(); c.moveTo(134, 160); c.lineTo(178, 192); c.stroke(); c.lineWidth = 8; c.strokeStyle = CRAB; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.4;
    claw(c, 194, 186, 1.15, 1.35);
    });
  });
  // Bernard rentré dans son logis : ce qui roule.
  make(scene, 'bernard_roule', 150, 150, (c) => {
    c.lineWidth = 5; blob(c, 75, 75, 66, 66, '#5fa9e0'); slices(c, () => c.arc(75, 75, 64, 0, 7), 75, 75, 8, 90, '#fff4dc'); c.beginPath(); c.arc(75, 75, 66, 0, 7); c.stroke();
    blob(c, 75, 75, 22, 22, CRAB); for (const x of [68, 83]) { blob(c, x, 72, 7, 7, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(x, 73, 3, 0, 7); c.fill(); }
  });
  make(scene, 'bernard2_roule', 160, 160, (c) => {
    c.lineWidth = 5; c.fillStyle = CREAM; c.beginPath(); c.roundRect(12, 12, 136, 136, 48); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.roundRect(14, 14, 132, 132, 46); c.clip(); c.fillStyle = TEAL; c.fillRect(8, 92, 150, 60); c.fillStyle = '#ffffff'; c.fillRect(8, 86, 150, 8); c.restore(); c.beginPath(); c.roundRect(12, 12, 136, 136, 48); c.stroke();
    c.fillStyle = '#9fdcf5'; c.beginPath(); c.roundRect(34, 36, 92, 40, 10); c.fill(); c.stroke();
    for (const x of [68, 92]) { blob(c, x, 56, 9, 10, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(x + 2, 58, 4, 0, 7); c.fill(); }
    blob(c, 50, 142, 14, 14, '#3f3d55'); blob(c, 110, 142, 14, 14, '#3f3d55');
  });

  // --- Événements ---
  // Chariot de glaces, poussé par un pingouin en vacances. Trois grosses boules, qui fondent l'une après l'autre.
  for (const n of [0, 1, 2, 3]) make(scene, `chariot${n}`, 220, 236, (c) => {
    // Le vendeur, derrière sa barre.
    blob(c, 34, 220, 11, 5, '#ffb43d'); blob(c, 54, 221, 11, 5, '#ffb43d');
    blob(c, 42, 186, 25, 33, '#3b4a78'); blob(c, 48, 192, 17, 25, '#f6f8ff');
    shape(c, '#58b8b4', () => { c.moveTo(28, 184); c.lineTo(66, 184); c.lineTo(66, 210); c.quadraticCurveTo(48, 218, 28, 210); });
    blob(c, 45, 146, 21, 19, '#3b4a78'); c.fillStyle = '#f6f8ff'; c.beginPath(); c.ellipse(52, 149, 13, 11, 0, 0, 7); c.fill();
    shape(c, '#ffb43d', () => { c.moveTo(58, 146); c.lineTo(76, 152); c.lineTo(58, 157); });
    eyes(c, 51, 144, 6, false);
    shape(c, '#ffffff', () => { c.moveTo(24, 134); c.lineTo(68, 130); c.lineTo(62, 116); c.lineTo(29, 119); }); c.fillStyle = '#e58ab5'; c.beginPath(); c.moveTo(25, 134); c.lineTo(67, 130); c.lineTo(66, 125); c.lineTo(26, 129); c.fill();
    c.lineWidth = 9; c.beginPath(); c.moveTo(62, 178); c.lineTo(92, 172); c.stroke(); c.lineWidth = 4;
    // Mât et parasol.
    c.lineWidth = 11; c.beginPath(); c.moveTo(146, 170); c.lineTo(146, 40); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#f3ead6'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    // Boules dans leur bac.
    const taste = [['#f7a8c4', 112, 128], ['#bfe8c4', 146, 118], ['#fff0b8', 180, 128]] as const;
    taste.forEach(([color, x, y], i) => { if (i < n) { blob(c, x, y, 23, 23, color); c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(x - 8, y - 9, 6, 4, -0.6, 0, 7); c.fill(); } else shape(c, color, () => { c.moveTo(x - 20, 152); c.quadraticCurveTo(x, 138, x + 20, 152); }); });
    // Caisse rayée et roues.
    c.fillStyle = CREAM; c.beginPath(); c.roundRect(84, 144, 124, 58, 10); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.roundRect(86, 146, 120, 54, 9); c.clip(); c.fillStyle = '#f7a8c4'; for (const x of [90, 122, 154, 186]) c.fillRect(x, 140, 16, 70); c.restore();
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(80, 140, 132, 14, 7); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(84, 144, 124, 58, 10); c.stroke();
    blob(c, 146, 178, 17, 15, '#ffffff'); shape(c, '#e0b070', () => { c.moveTo(139, 176); c.lineTo(153, 176); c.lineTo(146, 190); }); blob(c, 146, 172, 8, 7, '#f7a8c4');
    for (const x of [108, 184]) { blob(c, x, 208, 20, 20, '#58b8b4'); blob(c, x, 208, 12, 12, CREAM); c.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + 0.3; c.beginPath(); c.moveTo(x - Math.cos(a) * 12, 208 - Math.sin(a) * 12); c.lineTo(x + Math.cos(a) * 12, 208 + Math.sin(a) * 12); c.stroke(); } c.lineWidth = 4; }
    const top = () => { c.moveTo(72, 66); c.quadraticCurveTo(84, 14, 146, 12); c.quadraticCurveTo(208, 14, 218, 66); for (let k = 0; k < 5; k++) { const x = 218 - k * 29.2; c.quadraticCurveTo(x - 14, 84, x - 29.2, 66); } };
    shape(c, CREAM, top); c.save(); c.beginPath(); top(); c.closePath(); c.clip(); c.fillStyle = '#58b8b4';
    for (let k = 0; k < 5; k += 2) { const a = 218 - k * 29.2, b = a - 29.2; c.beginPath(); c.moveTo(146, 10); c.quadraticCurveTo((a + 146) / 2 + (a - 146) * 0.3, 34, a, 90); c.lineTo(b, 90); c.quadraticCurveTo((b + 146) / 2 + (b - 146) * 0.3, 34, 146, 10); c.fill(); }
    c.restore(); c.beginPath(); top(); c.closePath(); c.stroke(); blob(c, 146, 11, 6, 6, '#f7a8c4');
  });
  // Point de livraison : un fanion en forme de cornet.
  make(scene, 'fanion', 92, 136, (c) => {
    blob(c, 22, 128, 18, 6, '#e6cd9c');
    c.fillStyle = '#f3ead6'; c.beginPath(); c.roundRect(18, 8, 8, 122, 4); c.fill(); c.stroke(); blob(c, 22, 8, 7, 7, '#f7a8c4');
    shape(c, '#58b8b4', () => { c.moveTo(26, 16); c.quadraticCurveTo(58, 8, 88, 20); c.lineTo(74, 42); c.lineTo(88, 66); c.quadraticCurveTo(58, 56, 26, 64); });
    shape(c, '#e0b070', () => { c.moveTo(40, 38); c.lineTo(62, 38); c.lineTo(51, 57); }); blob(c, 51, 32, 12, 10, '#ffc4da');
  });
  // Championne de volley : otarie en équilibre sur ses nageoires, bandeau et médaille. Pas une ennemie : elle sourit.
  make(scene, 'otarie', 116, 118, (c) => {
    shape(c, '#54627f', () => { c.moveTo(22, 92); c.quadraticCurveTo(2, 84, 4, 68); c.quadraticCurveTo(16, 70, 22, 78); c.quadraticCurveTo(20, 66, 28, 60); c.quadraticCurveTo(38, 72, 36, 92); });
    shape(c, '#6c7d9e', () => { c.moveTo(20, 100); c.quadraticCurveTo(28, 74, 50, 66); c.quadraticCurveTo(52, 44, 56, 32); c.quadraticCurveTo(66, 8, 88, 20); c.quadraticCurveTo(100, 30, 92, 52); c.quadraticCurveTo(94, 84, 78, 106); c.quadraticCurveTo(46, 114, 20, 100); });
    c.fillStyle = '#c4d0e4'; c.beginPath(); c.moveTo(68, 58); c.quadraticCurveTo(90, 60, 86, 78); c.quadraticCurveTo(82, 98, 72, 103); c.quadraticCurveTo(58, 84, 68, 58); c.fill();
    shape(c, '#54627f', () => { c.moveTo(58, 78); c.quadraticCurveTo(52, 102, 34, 112); c.quadraticCurveTo(56, 118, 72, 98); });
    shape(c, '#54627f', () => { c.moveTo(82, 82); c.quadraticCurveTo(92, 100, 110, 104); c.quadraticCurveTo(98, 114, 78, 106); });
    shape(c, '#e58ab5', () => { c.moveTo(56, 31); c.quadraticCurveTo(74, 14, 96, 27); c.lineTo(97, 36); c.quadraticCurveTo(76, 23, 54, 40); });
    shape(c, '#e58ab5', () => { c.moveTo(56, 34); c.lineTo(38, 30); c.lineTo(44, 38); c.lineTo(36, 44); c.lineTo(55, 40); });
    blob(c, 92, 46, 12, 9, '#c4d0e4'); blob(c, 98, 41, 5, 4, INK);
    c.lineWidth = 2; for (const d of [-3, 2, 6]) { c.beginPath(); c.moveTo(88, 46 + d); c.lineTo(72, 47 + d * 2.2); c.stroke(); } c.lineWidth = 4;
    for (const x of [74, 90]) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 36, 3.4, 4.6, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + 1, 34, 1.4, 0, 7); c.fill(); }
    c.lineWidth = 3; c.beginPath(); c.arc(90, 50, 6, 0.4, 2.4); c.stroke(); c.lineWidth = 4;
    c.strokeStyle = '#4fa8d8'; c.lineWidth = 5; c.beginPath(); c.moveTo(60, 60); c.lineTo(76, 74); c.lineTo(90, 60); c.stroke(); c.strokeStyle = INK; c.lineWidth = 3.5; blob(c, 76, 78, 8, 8, '#f7cf4a');
  });
  make(scene, 'ballon_plage', 64, 64, (c) => {
    blob(c, 32, 32, 28, 28, '#ffffff'); const path = () => c.arc(32, 32, 27, 0, 7);
    for (const [i, color] of ['#4fa8d8', '#ffe27a', '#e58ab5'].entries()) { c.save(); c.beginPath(); path(); c.clip(); c.fillStyle = color; c.beginPath(); c.moveTo(24, 22); const a = i * 2.1 + 0.2; c.lineTo(24 + Math.cos(a) * 70, 22 + Math.sin(a) * 70); c.lineTo(24 + Math.cos(a + 1.05) * 70, 22 + Math.sin(a + 1.05) * 70); c.fill(); c.restore(); }
    c.beginPath(); c.arc(32, 32, 28, 0, 7); c.stroke(); c.lineWidth = 3; blob(c, 24, 22, 5, 5, '#ffffff');
  });
  // Butin de la Plage : tong, geyser et poulpe en peluche.
  make(scene, 'tong', 60, 96, (c) => {
    shape(c, '#58b8b4', () => { c.moveTo(30, 6); c.bezierCurveTo(60, 8, 54, 40, 47, 58); c.bezierCurveTo(52, 92, 10, 92, 14, 58); c.bezierCurveTo(4, 40, 2, 8, 30, 6); });
    for (const [w, color] of [[11, INK], [6, '#ffe27a']] as const) { c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.moveTo(12, 50); c.quadraticCurveTo(16, 28, 30, 22); c.quadraticCurveTo(44, 28, 48, 50); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 3; blob(c, 30, 22, 6, 6, '#e58ab5');
  });
  make(scene, 'jet_mer', 110, 190, (c) => {
    shape(c, '#3f9fd0', () => { c.moveTo(24, 180); c.quadraticCurveTo(46, 120, 30, 60); c.quadraticCurveTo(55, 30, 80, 60); c.quadraticCurveTo(64, 120, 86, 180); c.quadraticCurveTo(55, 192, 24, 180); });
    shape(c, '#9fe4f5', () => { c.moveTo(44, 174); c.quadraticCurveTo(57, 116, 48, 62); c.lineTo(64, 62); c.quadraticCurveTo(56, 116, 68, 174); });
    for (const [x, y, r] of [[20, 58, 15], [90, 60, 14], [38, 34, 19], [72, 32, 20], [55, 20, 16], [55, 50, 18]] as const) blob(c, x, y, r, r, '#fff9ea');
  });
  make(scene, 'poulpe', 90, 84, (c) => {
    for (const x of [14, 30, 60, 76]) shape(c, '#a97bd0', () => { c.moveTo(x - 9, 48); c.quadraticCurveTo(x - 16, 72, x - 4, 78); c.quadraticCurveTo(x + 10, 78, x + 9, 48); });
    blob(c, 45, 34, 34, 28, '#c39be6');
    for (const x of [33, 57]) { blob(c, x, 36, 7, 8, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.arc(x + 1, 38, 3.5, 0, 7); c.fill(); }
    c.lineWidth = 3; c.beginPath(); c.arc(45, 47, 5, 0.2, 2.9); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.setLineDash([5, 5]); c.beginPath(); c.arc(45, 34, 26, 3.7, 5.7); c.stroke();
  });
  // Filet, tendu le long d'un axe du sol. Retourné, il sert pour l'autre axe.
  make(scene, 'filet', 252, 214, (c) => {
    const a = { x: 16, y: 202 }, b = { x: 236, y: 92 }, up = 78;
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2.5;
    for (let i = 1; i < 16; i++) { const k = i / 16, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; c.beginPath(); c.moveTo(x, y - up); c.lineTo(x, y - 30); c.stroke(); }
    for (const h of [30, 42, 54, 66]) { c.beginPath(); c.moveTo(a.x, a.y - h); c.lineTo(b.x, b.y - h); c.stroke(); } c.restore();
    c.lineWidth = 13; c.beginPath(); c.moveTo(a.x, a.y - up); c.lineTo(b.x, b.y - up); c.stroke(); c.strokeStyle = '#ffe27a'; c.lineWidth = 6; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    for (const p of [a, b]) { c.fillStyle = '#58b8b4'; c.beginPath(); c.roundRect(p.x - 5, p.y - up - 10, 10, up + 14, 4); c.fill(); c.stroke(); }
  });
  // Détecteur de métaux, planté dans le sable, casque accroché au manche.
  make(scene, 'detecteur', 92, 112, (c) => {
    blob(c, 34, 98, 28, 10, '#e6cd9c'); blob(c, 34, 92, 24, 9, '#4fa8d8'); blob(c, 34, 91, 13, 4.5, '#cdeeff');
    c.lineWidth = 12; c.beginPath(); c.moveTo(34, 88); c.lineTo(66, 20); c.lineTo(80, 16); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#c9ced8'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    c.save(); c.translate(55, 44); c.rotate(-1.13); c.fillStyle = '#ffe27a'; c.beginPath(); c.roundRect(-13, -9, 26, 18, 5); c.fill(); c.stroke(); c.restore(); blob(c, 55, 44, 4, 4, '#58b8b4');
    c.lineWidth = 4; c.beginPath(); c.arc(68, 34, 15, 2.9, 6.4); c.stroke(); blob(c, 54, 34, 6, 8, '#e58ab5'); blob(c, 83, 36, 6, 8, '#e58ab5');
  });
  make(scene, 'croix_sable', 96, 56, (c) => {
    c.lineCap = 'round'; for (const [w, color] of [[17, INK], [10, '#ffffff']] as const) { c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.moveTo(16, 13); c.lineTo(80, 43); c.moveTo(80, 13); c.lineTo(16, 43); c.stroke(); }
  });
  make(scene, 'trou_sable', 116, 66, (c) => {
    blob(c, 58, 36, 52, 24, '#e6cd9c'); blob(c, 58, 33, 36, 15, '#8a6a4a'); c.fillStyle = '#5f4634'; c.beginPath(); c.ellipse(58, 36, 28, 10, 0, 0, 7); c.fill();
    blob(c, 100, 44, 12, 8, '#e6cd9c');
  });
}
