import type Phaser from 'phaser';
import { INK, blob, make, shape } from './textures';

/** Pièges du terrain, dans les trois régions. */
export function makeGadgetTextures(scene: Phaser.Scene): void {
  // Ce qui se relève quand on marche dessus : râteau, ski, planche de surf. Dessinés debout, le pied en bas.
  make(scene, 'claque_potager', 52, 118, (c) => {
    c.lineWidth = 4;
    c.fillStyle = '#c48a52'; c.beginPath(); c.roundRect(22, 4, 8, 94, 4); c.fill(); c.stroke();
    for (let i = 0; i < 6; i++) { c.fillStyle = '#b9c4d6'; c.beginPath(); c.roundRect(4 + i * 8, 98, 4, 17, 2); c.fill(); c.lineWidth = 2; c.stroke(); }
    c.lineWidth = 4; c.fillStyle = '#d8544f'; c.beginPath(); c.roundRect(3, 92, 46, 10, 5); c.fill(); c.stroke();
  });
  make(scene, 'claque_neiges', 44, 118, (c) => {
    c.lineWidth = 4;
    shape(c, '#e0574f', () => { c.moveTo(13, 112); c.lineTo(13, 24); c.quadraticCurveTo(14, 6, 22, 4); c.quadraticCurveTo(30, 6, 31, 24); c.lineTo(31, 112); });
    c.fillStyle = '#fff4dc'; c.fillRect(15, 34, 14, 8); c.fillRect(15, 48, 14, 5);
    c.fillStyle = '#5a6aa0'; c.beginPath(); c.roundRect(8, 70, 28, 14, 4); c.fill(); c.stroke();
  });
  make(scene, 'claque_plage', 58, 122, (c) => {
    c.lineWidth = 4;
    shape(c, '#58b8b4', () => { c.moveTo(29, 4); c.quadraticCurveTo(54, 34, 51, 80); c.quadraticCurveTo(47, 112, 29, 117); c.quadraticCurveTo(11, 112, 7, 80); c.quadraticCurveTo(4, 34, 29, 4); });
    c.save(); c.beginPath(); c.moveTo(29, 4); c.quadraticCurveTo(54, 34, 51, 80); c.quadraticCurveTo(47, 112, 29, 117); c.quadraticCurveTo(11, 112, 7, 80); c.quadraticCurveTo(4, 34, 29, 4); c.clip();
    c.fillStyle = '#ffe27a'; c.fillRect(0, 56, 60, 14); c.fillStyle = '#fff4dc'; c.fillRect(0, 70, 60, 7); c.restore();
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(29, 12); c.lineTo(29, 108); c.stroke();
  });
  // Trous qui soufflent : arroseur de cuivre, cheminée de glace, puits de sable mouillé.
  const hole = (region: string, rim: string, light: string) => make(scene, `jets_${region}`, 84, 50, (c) => {
    c.lineWidth = 4; blob(c, 42, 27, 38, 19, rim); blob(c, 42, 24, 24, 11, '#2f5f86');
    c.fillStyle = light; for (const [x, y, r] of [[14, 24, 4], [27, 13, 4], [58, 13, 4], [70, 26, 4], [54, 41, 4], [26, 40, 4]] as const) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.strokeStyle = '#9fe4f5'; c.lineWidth = 3; c.beginPath(); c.ellipse(42, 25, 14, 5, 0, 0.4, 2.6); c.stroke();
  });
  hole('potager', '#c98a3c', '#f3cf7a'); hole('neiges', '#a9dcf2', '#ffffff'); hole('plage', '#a87c56', '#f0d6ac');
  // Rouleaux : citrouille et pastèque. Aux Neiges, c'est une grosse boule.
  make(scene, 'rouleau_potager', 128, 128, (c) => {
    c.lineWidth = 5; blob(c, 64, 64, 57, 57, '#f08a2c');
    c.lineWidth = 4; for (const w of [40, 17]) { c.beginPath(); c.ellipse(64, 64, w, 57, 0, 0, 7); c.stroke(); }
    c.strokeStyle = '#ffb25c'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 46, 3.5, 4.5); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 4; blob(c, 64, 64, 12, 12, '#6b9a5c'); blob(c, 64, 64, 4, 4, '#4c7a48');
  });
  make(scene, 'rouleau_neiges', 128, 128, (c) => {
    c.lineWidth = 5; blob(c, 64, 64, 57, 57, '#f2f8ff');
    c.strokeStyle = '#b4cbe4'; c.lineWidth = 6; c.lineCap = 'round';
    for (const [r, a, l] of [[42, 0.2, 1.1], [45, 2.7, 0.8], [27, 4, 1.4], [15, 1.4, 1.8]] as const) { c.beginPath(); c.arc(64, 64, r, a, a + l); c.stroke(); }
    // Un bonnet et une branche y sont restés.
    c.strokeStyle = INK; c.lineWidth = 4; blob(c, 90, 44, 13, 10, '#e0574f'); blob(c, 97, 34, 5, 5, '#fff4dc');
    c.lineWidth = 6; c.beginPath(); c.moveTo(30, 82); c.lineTo(50, 94); c.moveTo(40, 88); c.lineTo(40, 100); c.stroke();
  });
  make(scene, 'rouleau_plage', 128, 128, (c) => {
    c.lineWidth = 5; blob(c, 64, 64, 57, 57, '#4f9e5a');
    c.save(); c.beginPath(); c.arc(64, 64, 54, 0, 7); c.clip(); c.strokeStyle = '#2f6b45'; c.lineWidth = 9;
    for (let k = -2; k <= 2; k++) { c.beginPath(); for (let y = 4; y <= 124; y += 12) c.lineTo(64 + k * 25 * Math.sqrt(Math.max(0, 1 - ((y - 64) / 62) ** 2)) + (y % 24 ? 5 : -5), y); c.stroke(); }
    c.restore();
    c.strokeStyle = '#a5dba0'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 44, 3.6, 4.5); c.stroke(); c.strokeStyle = INK; c.lineWidth = 5;
  });
}
