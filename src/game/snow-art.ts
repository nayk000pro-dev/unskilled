import type Phaser from 'phaser';
import { INK, blob, eyes, lids, make, makeParts, shape, shout } from './textures';

/** Dessins des Neiges Éternuelles. Neige bleutée, pour que le blanc et le jaune des coups s'y détachent encore. */
export const SNOW = '#f2f8ff', SHADE = '#a9c3df';
const NOSE = '#e8607c';

/** Écharpe rayée, posée autour d'un cou, avec un pan qui pend. */
export function scarf(c: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, stripe: string, k = 1): void {
  shape(c, color, () => { c.moveTo(x + w * 0.35, y); c.lineTo(x + w * 0.75, y + 24 * k); c.lineTo(x + w * 0.32, y + 27 * k); c.lineTo(x + w * 0.1, y); });
  shape(c, color, () => { c.moveTo(x - w, y - 5 * k); c.quadraticCurveTo(x, y + 6 * k, x + w, y - 5 * k); c.lineTo(x + w * 0.95, y + 5 * k); c.quadraticCurveTo(x, y + 17 * k, x - w * 0.95, y + 5 * k); });
  c.save(); c.strokeStyle = stripe; c.lineWidth = 3 * k;
  for (const s of [-0.6, 0, 0.55]) { c.beginPath(); c.moveTo(x + s * w, y + (1 - s * s) * 6 * k - 3 * k); c.lineTo(x + s * w, y + (1 - s * s) * 6 * k + 7 * k); c.stroke(); }
  c.restore();
}

export function makeSnowTextures(scene: Phaser.Scene): void {
  // Haie sous la neige : le même cube, coiffé d'un gros édredon blanc.
  make(scene, 'haie_neiges', 128, 116, (c) => {
    c.translate(0, 12);
    shape(c, '#3d6a78', () => { c.moveTo(2, 35); c.lineTo(64, 66); c.lineTo(126, 35); c.lineTo(126, 71); c.lineTo(64, 102); c.lineTo(2, 71); });
    c.beginPath(); c.moveTo(64, 66); c.lineTo(126, 35); c.lineTo(126, 71); c.lineTo(64, 102); c.closePath(); c.fillStyle = '#315868'; c.fill();
    shape(c, SNOW, () => {
      c.moveTo(2, 30); c.quadraticCurveTo(30, 4, 64, -6); c.quadraticCurveTo(98, 4, 126, 30);
      c.lineTo(126, 44); c.quadraticCurveTo(116, 60, 106, 50); c.quadraticCurveTo(96, 72, 84, 60); c.quadraticCurveTo(74, 84, 64, 70);
      c.quadraticCurveTo(52, 82, 44, 60); c.quadraticCurveTo(32, 70, 24, 50); c.quadraticCurveTo(10, 58, 2, 44);
    });
    c.fillStyle = '#d3e4f5'; c.beginPath(); c.moveTo(124, 32); c.quadraticCurveTo(96, 40, 66, 58); c.lineTo(64, 68); c.quadraticCurveTo(74, 80, 84, 58); c.quadraticCurveTo(96, 68, 106, 48); c.quadraticCurveTo(116, 56, 124, 44); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(48, 18, 18, 6, -0.4, 0, 7); c.fill();
  });
  make(scene, 'rock_neiges', 100, 90, (c) => {
    blob(c, 50, 55, 46, 30, '#6b7fa3'); blob(c, 46, 42, 34, 28, '#8b9cc0');
    shape(c, SNOW, () => { c.moveTo(11, 38); c.quadraticCurveTo(14, 12, 46, 11); c.quadraticCurveTo(78, 13, 82, 40); c.quadraticCurveTo(74, 52, 66, 40); c.quadraticCurveTo(56, 58, 46, 42); c.quadraticCurveTo(34, 54, 28, 38); c.quadraticCurveTo(18, 48, 11, 38); });
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(36, 23, 12, 5, -0.3, 0, 7); c.fill();
  });
  // Verglas : un miroir bleu, lisse et brillant. Rien à voir avec les hachures du danger ni avec le givre des élites.
  make(scene, 'verglas', 300, 160, (c) => {
    c.save(); c.translate(150, 80); c.scale(1, 0.5); c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 134 + 7 * Math.sin(a * 3 + 1) + 5 * Math.sin(a * 5); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath();
    const g = c.createLinearGradient(-100, -120, 100, 120);
    g.addColorStop(0, '#8fd0ea'); g.addColorStop(0.5, '#62add6'); g.addColorStop(1, '#4b8fc4');
    c.fillStyle = g; c.fill(); c.strokeStyle = SNOW; c.lineWidth = 11; c.stroke(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y, l, w] of [[-70, -40, 90, 12], [-52, -10, 50, 6], [30, 20, 80, 10], [60, 50, 40, 5], [-20, 70, 56, 7]] as const) { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.7, y - l * 0.7); c.stroke(); }
    c.restore();
  });







  // Atchoum Ier : une montagne de poils, le nez rouge, un thermomètre et une bouillotte en guise de couronne.
  makeParts(scene, 'atchoum', 224, 232, (c, on) => {
    const FUR = '#dcebfa', DARK = '#a7c3e2';
    const tuft = (x: number, y: number, rx: number, ry: number, n: number, color: string) => shape(c, color, () => { for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 1 : 0.9; c.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); } });
    on('pied1', () => blob(c, 78, 220, 28, 10, '#7f93bd')); on('pied2', () => blob(c, 146, 220, 28, 10, '#7f93bd'));
    for (const s of [-1, 1]) on(s < 0 ? 'brasG' : 'brasD', () => { tuft(112 + s * 82, 142, 26, 50, 11, DARK); blob(c, 112 + s * 86, 188, 21, 18, '#7f93bd'); for (const d of [-10, 0, 10]) { c.beginPath(); c.moveTo(112 + s * 86 + d, 192); c.lineTo(112 + s * 86 + d, 203); c.stroke(); } });
    on('corps', () => {
    tuft(112, 146, 80, 76, 19, FUR);
    tuft(112, 172, 48, 40, 13, '#f7fbff');
    });
    on('tete', () => {
    tuft(112, 80, 62, 55, 16, FUR);
    // Visage bleuté, yeux qui pleurent.
    blob(c, 112, 86, 43, 34, '#8fa9d6');
    });
    on('yeux', () => {
    for (const s of [-1, 1]) blob(c, 112 + s * 18, 76, 11, 10, '#ffffff');
    });
    on('pupilles', () => {
    for (const s of [-1, 1]) { c.fillStyle = INK; c.beginPath(); c.arc(112 + s * 15, 78, 4.5, 0, 7); c.fill(); }
    });
    on('paupieres', () => {
    for (const s of [-1, 1]) {
      c.fillStyle = '#7389bd'; c.beginPath(); c.ellipse(112 + s * 18, 70, 12, 6, s * 0.25, 0, 7); c.fill(); c.beginPath(); c.moveTo(112 + s * 30, 71); c.lineTo(112 + s * 7, 74); c.stroke();
      shape(c, '#8fdcff', () => { c.moveTo(112 + s * 30, 84); c.quadraticCurveTo(112 + s * 38, 98, 112 + s * 31, 100); c.quadraticCurveTo(112 + s * 24, 97, 112 + s * 30, 84); });
    }
    });
    on('bouche', () => {
    c.fillStyle = INK; c.beginPath(); c.ellipse(112, 111, 17, 8, 0, 0, 7); c.fill();
    for (const s of [-1, 1]) shape(c, '#ffffff', () => { c.moveTo(112 + s * 7, 105); c.lineTo(112 + s * 14, 106); c.lineTo(112 + s * 10, 116); });
    });
    lids(c, on, [[94, 76], [130, 76]], 11, '#8fa9d6');
    on('cri', () => { shout(c, 112, 114, 24, 17); for (const s of [-1, 1]) shape(c, '#ffffff', () => { c.moveTo(112 + s * 9, 100); c.lineTo(112 + s * 18, 104); c.lineTo(112 + s * 13, 115); }); }, true);
    // Thermomètre.
    on('thermo', () => {
    c.save(); c.translate(120, 111); c.rotate(0.3); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(0, -5, 44, 10, 5); c.fill(); c.stroke(); c.fillStyle = NOSE; c.fillRect(4, -2, 28, 4); c.restore();
    });
    on('nez', () => {
    blob(c, 112, 92, 17, 14, NOSE); c.fillStyle = '#ffd3dc'; c.beginPath(); c.ellipse(106, 86, 5, 3.5, -0.5, 0, 7); c.fill();
    });
    on('echarpe', () => {
    scarf(c, 112, 128, 60, '#c65f8f', '#ffe9f2', 1.7);
    });
    // Bouillotte à carreaux, couronnée de stalactites.
    on('couronne', () => {
    shape(c, '#e9b64a', () => { c.moveTo(74, 38); c.lineTo(68, 8); c.lineTo(87, 22); c.lineTo(98, 2); c.lineTo(112, 20); c.lineTo(127, 2); c.lineTo(138, 22); c.lineTo(156, 8); c.lineTo(150, 38); c.quadraticCurveTo(112, 28, 74, 38); });
    blob(c, 112, 25, 7, 7, '#8fdcff');
    for (const [x, l] of [[84, 14], [140, 16], [152, 10]] as const) shape(c, '#c9f0ff', () => { c.moveTo(x - 5, 36); c.lineTo(x + 5, 36); c.lineTo(x, 36 + l); });
    });
  });
  // Odile : un cygne noir en tutu, diadème de travers, qui se prend pour une étoile.
  makeParts(scene, 'odile', 214, 250, (c, on) => {
    const COAT = '#4a3f78', DEEP = '#352b5c', GLOSS = '#7d70b8', LACE = '#f4ecff', LILAC = '#cdb8f0';
    // Une patte tendue derrière elle, l'autre sur la glace. Bottines blanches et lames.
    const boot = (x: number, y: number, turn: number) => {
      c.save(); c.translate(x, y); c.rotate(turn);
      shape(c, '#ffffff', () => { c.moveTo(-11, -20); c.lineTo(9, -20); c.lineTo(10, -4); c.quadraticCurveTo(26, -2, 27, 9); c.lineTo(-12, 9); });
      c.lineWidth = 3; for (const k of [-14, -7]) { c.beginPath(); c.moveTo(-2, k); c.lineTo(9, k); c.stroke(); }
      c.lineWidth = 5; c.beginPath(); c.moveTo(-14, 16); c.lineTo(26, 16); c.quadraticCurveTo(33, 15, 32, 8); c.stroke(); c.beginPath(); c.moveTo(-6, 9); c.lineTo(-6, 16); c.moveTo(17, 9); c.lineTo(17, 16); c.stroke();
      c.restore();
    };
    on('jambeG', () => {
    c.lineWidth = 15; c.beginPath(); c.moveTo(80, 170); c.lineTo(34, 186); c.stroke(); c.lineWidth = 7; c.strokeStyle = '#e9b64a'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    boot(24, 190, 1.25);
    });
    on('jambeD', () => {
    c.lineWidth = 15; c.beginPath(); c.moveTo(108, 176); c.lineTo(110, 214); c.stroke(); c.lineWidth = 7; c.strokeStyle = '#e9b64a'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    boot(108, 226, 0);
    });
    // Aile du fond, levée.
    const wing = (flip: number, x: number, y: number, color: string) => shape(c, color, () => {
      c.moveTo(x, y); c.quadraticCurveTo(x + flip * 26, y - 66, x + flip * 72, y - 92);
      c.quadraticCurveTo(x + flip * 94, y - 90, x + flip * 77, y - 68); c.quadraticCurveTo(x + flip * 100, y - 58, x + flip * 74, y - 40);
      c.quadraticCurveTo(x + flip * 92, y - 26, x + flip * 62, y - 14); c.quadraticCurveTo(x + flip * 60, y + 12, x + flip * 8, y + 20);
    });
    on('aileD', () => {
    wing(1, 116, 138, DEEP);
    });
    // Queue, corps, tutu.
    on('queue', () => {
    shape(c, DEEP, () => { c.moveTo(62, 140); c.lineTo(22, 116); c.lineTo(34, 136); c.lineTo(12, 142); c.lineTo(34, 152); c.lineTo(22, 166); c.lineTo(66, 162); });
    });
    on('corps', () => {
    blob(c, 98, 142, 46, 35, COAT);
    c.fillStyle = GLOSS; c.beginPath(); c.ellipse(112, 126, 20, 9, 0.35, 0, 7); c.fill();
    for (const [ry, color, dy] of [[17, LILAC, 8], [13, LACE, 0]] as const) shape(c, color, () => { const n = 18; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 1.05 : 0.93; c.lineTo(97 + Math.cos(a) * 68 * k, 162 + dy + Math.sin(a) * ry * k); } });
    c.fillStyle = COAT; c.beginPath(); c.ellipse(98, 146, 38, 18, 0, Math.PI * 0.94, Math.PI * 2.06); c.fill();
    c.strokeStyle = LILAC; c.lineWidth = 3; for (const x of [52, 74, 97, 120, 142]) { c.beginPath(); c.moveTo(97 + (x - 97) * 0.6, 157); c.lineTo(x, 168); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 4;
    });
    // Long cou en S.
    on('cou', () => {
    c.lineCap = 'round';
    for (const [w, color] of [[33, INK], [25, COAT]] as const) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(122, 130); c.bezierCurveTo(168, 112, 92, 84, 128, 48); c.stroke(); }
    c.strokeStyle = GLOSS; c.lineWidth = 5; c.beginPath(); c.moveTo(136, 112); c.bezierCurveTo(140, 96, 112, 82, 122, 62); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 4;
    // Collier de perles de glace.
    for (const [x, y] of [[111, 87], [119, 93], [128, 94], [136, 90]] as const) blob(c, x, y, 5, 5, '#c9f0ff');
    });
    // Tête, bec doré, cil dramatique.
    on('tete', () => {
    blob(c, 134, 44, 25, 22, COAT);
    c.fillStyle = COAT; c.beginPath(); c.ellipse(127, 58, 11, 9, 0.4, 0, 7); c.fill();
    });
    on('bec', () => { shape(c, '#f2bd45', () => { c.moveTo(153, 36); c.quadraticCurveTo(186, 38, 194, 50); c.quadraticCurveTo(174, 60, 152, 56); }); c.beginPath(); c.moveTo(156, 48); c.quadraticCurveTo(174, 51, 192, 50); c.stroke(); });
    on('cri', () => { blob(c, 160, 50, 11, 12, '#7a2344'); shape(c, '#f2bd45', () => { c.moveTo(151, 40); c.quadraticCurveTo(180, 26, 196, 30); c.quadraticCurveTo(180, 46, 160, 48); }); shape(c, '#e0a52f', () => { c.moveTo(152, 58); c.quadraticCurveTo(168, 60, 184, 70); c.quadraticCurveTo(164, 76, 150, 66); }); }, true);
    on('masque', () => { c.fillStyle = INK; c.beginPath(); c.ellipse(160, 41, 7, 5, 0.5, 0, 7); c.fill(); });
    on('yeux', () => {
    blob(c, 141, 40, 9, 10, '#ffffff');
    });
    on('pupilles', () => {
    c.fillStyle = INK; c.beginPath(); c.arc(144, 42, 4.5, 0, 7); c.fill();
    });
    on('paupieres', () => {
    c.fillStyle = '#b79af0'; c.beginPath(); c.ellipse(140, 34, 11, 6, -0.12, 0, 7); c.fill(); c.beginPath(); c.moveTo(128, 37); c.lineTo(152, 36); c.stroke();
    for (const [x, y] of [[126, 28], [122, 34], [131, 24]] as const) { c.beginPath(); c.moveTo(131, 36); c.lineTo(x - 4, y); c.stroke(); }
    });
    lids(c, on, [[141, 40]], 10, COAT);
    // Diadème de glaçons, un peu de travers.
    on('couronne', () => {
    c.save(); c.translate(124, 25); c.rotate(-0.28);
    shape(c, '#c9f0ff', () => { c.moveTo(-20, 4); c.lineTo(-22, -12); c.lineTo(-11, -4); c.lineTo(-6, -20); c.lineTo(3, -5); c.lineTo(13, -15); c.lineTo(17, 5); c.quadraticCurveTo(-2, -2, -20, 4); });
    c.fillStyle = '#ffffff'; c.fillRect(-7, -11, 3, 7); c.restore();
    });
    on('aileG', () => {
    wing(-1, 92, 136, COAT);
    c.strokeStyle = GLOSS; c.lineWidth = 4; for (const [a, b] of [[30, 58], [40, 40], [40, 22]] as const) { c.beginPath(); c.moveTo(80, 132); c.quadraticCurveTo(92 - a, 132 - b * 0.7, 92 - a - 12, 132 - b); c.stroke(); }
    });
  });
  // Le jury : trois pingouins à lunettes et leurs pancartes. Ils ne sont jamais contents.
  for (const [i, note] of ['2,1', '0,5', '3'].entries()) make(scene, `juge${i}`, 76, 122, (c) => {
    c.lineWidth = 7; c.beginPath(); c.moveTo(54, 78); c.lineTo(54, 34); c.stroke(); c.lineWidth = 4;
    c.fillStyle = '#fff8ee'; c.beginPath(); c.roundRect(32, 5, 42, 32, 6); c.fill(); c.stroke();
    c.fillStyle = INK; c.font = '900 20px Inter, sans-serif'; c.textAlign = 'center'; c.fillText(note, 53, 28);
    for (const s of [-1, 1]) blob(c, 34 + s * 11, 115, 10, 5, '#e9b64a');
    blob(c, 34, 86, 24, 30, '#5a6b8f'); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(34, 93, 16, 21, 0, 0, 7); c.fill();
    for (const s of [-1, 1]) { blob(c, 34 + s * 8, 72, 8, 8, '#dff3ff'); c.fillStyle = INK; c.beginPath(); c.arc(34 + s * 8, 74, 2.6, 0, 7); c.fill(); c.beginPath(); c.moveTo(34 + s * 3, 63); c.lineTo(34 + s * 15, 60 + i * 2); c.stroke(); }
    shape(c, '#e9b64a', () => { c.moveTo(29, 80); c.lineTo(39, 80); c.lineTo(34, 88); });
    shape(c, '#6f5aa8', () => { c.moveTo(34, 96); c.lineTo(22, 90); c.lineTo(22, 103); c.lineTo(34, 97); c.lineTo(46, 103); c.lineTo(46, 90); });
  });
  // Plume noire qui vole quand Odile tourne ou tombe.
  make(scene, 'plume_noire', 40, 20, (c) => { c.lineWidth = 3; shape(c, '#4a3f78', () => { c.moveTo(3, 12); c.quadraticCurveTo(16, 0, 37, 7); c.quadraticCurveTo(24, 19, 3, 12); }); c.strokeStyle = '#a99be0'; c.beginPath(); c.moveTo(6, 12); c.lineTo(30, 8); c.stroke(); });
  // Boule de neige lancée par le héros : bleu clair, jamais orangée ni hachurée comme un tir ennemi.
  make(scene, 'gros_flocon', 34, 34, (c) => { blob(c, 17, 17, 13, 13, '#ffffff'); c.fillStyle = '#b5dcf5'; c.beginPath(); c.arc(17, 17, 11, 0.2, 2.6); c.fill(); });
  // Bouffée d'éternuement.
  make(scene, 'souffle', 90, 60, (c) => {
    c.fillStyle = '#ffffff'; for (const [x, y, r] of [[26, 34, 18], [48, 26, 20], [64, 36, 16], [44, 40, 16]] as const) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });

  // Événements. Boule géante : la neige tourne avec ce qu'elle a ramassé, l'ombre posée dessus ne tourne pas.
  make(scene, 'boule_geante', 176, 176, (c) => {
    c.lineWidth = 5;
    // Une manche de râteau, une botte et un coin de coffre doré dépassent.
    c.save(); c.translate(88, 88);
    c.save(); c.rotate(-0.9); c.fillStyle = '#b87a45'; c.beginPath(); c.roundRect(52, -5, 34, 10, 4); c.fill(); c.stroke(); c.restore();
    c.save(); c.rotate(2.5); shape(c, '#7d7694', () => { c.moveTo(56, -9); c.lineTo(76, -9); c.lineTo(78, 4); c.lineTo(86, 8); c.lineTo(84, 16); c.lineTo(58, 12); }); c.restore();
    c.save(); c.rotate(0.7); c.fillStyle = '#f7cf4a'; c.beginPath(); c.roundRect(50, -20, 36, 40, 6); c.fill(); c.stroke(); c.fillStyle = '#c98f1e'; c.fillRect(73, -7, 9, 14); c.restore();
    blob(c, 0, 0, 72, 72, SNOW);
    c.strokeStyle = SHADE; c.lineWidth = 6; c.lineCap = 'round';
    for (const [r, a, l] of [[50, 0.2, 0.9], [54, 2.6, 0.7], [34, 4, 1.3], [20, 1.4, 1.6], [56, 5.3, 0.5]] as const) { c.beginPath(); c.arc(0, 0, r, a, a + l); c.stroke(); }
    c.fillStyle = '#6b9a5c'; for (const [x, y, r] of [[-30, -26, 0.5], [36, 30, 2], [6, -50, 1.2]] as const) { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 9, 4, 0, 0, 7); c.fill(); c.restore(); }
    c.restore();
  });
  make(scene, 'boule_ombre', 176, 176, (c) => {
    c.beginPath(); c.arc(88, 88, 71, 0, 7); c.clip();
    const g = c.createRadialGradient(66, 58, 20, 88, 88, 84);
    g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(84,122,176,0)'); g.addColorStop(1, 'rgba(84,122,176,0.6)');
    c.fillStyle = g; c.fillRect(0, 0, 176, 176);
  });
  for (const n of [1, 2]) make(scene, `boule_fente${n}`, 176, 176, (c) => {
    c.strokeStyle = '#3f6fa8'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
    for (const line of [[[50, 36], [68, 62], [58, 84], [80, 106], [74, 130]], ...(n > 1 ? [[[132, 46], [108, 66], [118, 90], [98, 110], [112, 138]], [[68, 62], [108, 66]]] : [])]) { c.beginPath(); for (const [x, y] of line) c.lineTo(x!, y!); c.stroke(); }
  });
  // Feu éteint : trois bûches enneigées dans leur cercle de pierres.
  make(scene, 'feu_eteint', 84, 78, (c) => {
    for (const [x, y] of [[14, 62], [28, 70], [46, 72], [64, 68], [74, 60]] as const) blob(c, x, y, 9, 6, '#a59fb8');
    for (const [r, color] of [[0.35, '#6d5040'], [-0.35, '#7d5c48']] as const) { c.save(); c.translate(42, 56); c.rotate(r); c.fillStyle = color; c.beginPath(); c.roundRect(-27, -6, 54, 12, 5); c.fill(); c.stroke(); c.restore(); }
    shape(c, SNOW, () => { c.moveTo(20, 50); c.quadraticCurveTo(26, 36, 42, 38); c.quadraticCurveTo(60, 34, 66, 50); c.quadraticCurveTo(54, 56, 44, 50); c.quadraticCurveTo(32, 58, 20, 50); });
  });
  // Le champion : écharpe au vent, dossard étoilé, l'air très sûr de lui. Il n'est pas un ennemi : ni lunettes de descente, ni sourcils fâchés.
  make(scene, 'coureur', 100, 92, (c) => {
    c.lineWidth = 9; c.beginPath(); c.moveTo(12, 84); c.lineTo(76, 84); c.quadraticCurveTo(94, 82, 90, 64); c.stroke();
    c.lineWidth = 3.5; c.strokeStyle = '#c9ced8'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4;
    c.fillStyle = '#7f8fe0'; c.beginPath(); c.roundRect(12, 69, 70, 10, 4); c.fill(); c.stroke();
    c.save(); c.translate(46, 46); c.rotate(0.12);
    blob(c, 0, 4, 22, 27, '#3b4a78'); blob(c, 6, 8, 15, 20, '#f6f8ff');
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-6, -1, 24, 21, 4); c.fill(); c.stroke();
    // Une étoile plutôt qu'un numéro : le dessin se retourne avec lui.
    c.fillStyle = '#ffb43d'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 3.6 : 8; c.lineTo(6 + Math.cos(a) * r, 10 + Math.sin(a) * r); } c.closePath(); c.fill();
    shape(c, '#2f3b63', () => { c.moveTo(-14, -4); c.quadraticCurveTo(-32, 0, -34, 18); c.quadraticCurveTo(-20, 18, -10, 8); });
    blob(c, 3, -22, 17, 15, '#3b4a78');
    c.fillStyle = '#f6f8ff'; c.beginPath(); c.ellipse(9, -20, 10, 9, 0, 0, 7); c.fill();
    shape(c, '#ffb43d', () => { c.moveTo(14, -21); c.lineTo(31, -16); c.lineTo(14, -11); });
    eyes(c, 9, -24, 5.5, false);
    shape(c, '#f28fb5', () => { c.moveTo(-10, -11); c.quadraticCurveTo(-30, -16, -42, -6); c.lineTo(-40, 3); c.quadraticCurveTo(-26, -6, -10, -2); });
    c.fillStyle = '#f28fb5'; c.beginPath(); c.roundRect(-12, -13, 29, 9, 4); c.fill(); c.stroke();
    c.restore();
  });
  // Arrivée : un grand drapeau à damier. Piquets bleus le long de la piste.
  make(scene, 'arrivee', 96, 132, (c) => {
    blob(c, 24, 124, 18, 6, SNOW);
    c.fillStyle = '#b87a45'; c.beginPath(); c.roundRect(20, 8, 8, 118, 4); c.fill(); c.stroke(); blob(c, 24, 8, 7, 7, '#ffe27a');
    shape(c, '#ffffff', () => { c.moveTo(28, 16); c.quadraticCurveTo(48, 8, 64, 18); c.quadraticCurveTo(78, 26, 92, 18); c.lineTo(92, 62); c.quadraticCurveTo(78, 70, 64, 62); c.quadraticCurveTo(48, 52, 28, 60); });
    c.save(); c.beginPath(); c.moveTo(30, 17); c.quadraticCurveTo(48, 10, 64, 20); c.quadraticCurveTo(78, 28, 90, 21); c.lineTo(90, 60); c.quadraticCurveTo(78, 68, 64, 60); c.quadraticCurveTo(48, 50, 30, 57); c.closePath(); c.clip();
    c.fillStyle = INK; for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2) c.fillRect(28 + i * 11, 10 + j * 12 + Math.sin(i) * 3, 11, 12);
    c.restore();
  });
  make(scene, 'piquet', 34, 50, (c) => {
    c.lineWidth = 3; c.fillStyle = '#b87a45'; c.beginPath(); c.roundRect(5, 6, 5, 42, 2); c.fill(); c.stroke();
    shape(c, '#6f9cf0', () => { c.moveTo(10, 7); c.lineTo(31, 14); c.lineTo(10, 23); });
  });
}
