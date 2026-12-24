import { RARITIES, type Rarity } from '../core/items';
import { mountsOf, tame } from '../core/mounts';
import { cosmeticsOf } from '../core/wardrobe';
import { DATA } from '../data';
import type { ArenaScene } from '../game/ArenaScene';
import { T } from '../i18n';

export function createDebugMenu(parent: HTMLElement, scene: () => ArenaScene | null): () => void {
  const d = T.debug;
  const panel = document.createElement('div');
  panel.className = 'debug';
  panel.hidden = true;
  const options = (list: readonly string[], names: Record<string, string>) => list.map((k) => `<option value="${k}">${names[k]}</option>`).join('');
  panel.innerHTML = `<h3>${d.title} (F1)</h3>
    <label><input type="checkbox" data-k="invincible"> ${d.invincible}</label>
    <label><input type="checkbox" data-k="hitboxes"> ${d.hitboxes}</label>
    <div><select data-k="kind">${options(Object.keys(DATA.monsters), T.monsters)}</select>
      <label><input type="checkbox" data-k="elite"> ${d.elite}</label>
      <button data-a="spawn" data-n="1">+1</button> <button data-a="spawn" data-n="10">+10</button></div>
    <div><select data-k="rarity">${options(RARITIES, T.items.rarity)}</select> <button data-a="item">${d.item}</button> <button data-a="gem">${d.gem}</button></div>
    <div><button data-a="levels">${d.levels}</button> <button data-a="seeds">${d.seeds}</button> <button data-a="materials">${d.materials}</button> <button data-a="mounts">${d.mounts}</button> <button data-a="looks">${d.looks}</button></div>
    <button data-a="clear">${d.clear}</button>
    <div>${d.go} <button data-a="go" data-n="start">${d.places.start}</button> <button data-a="go" data-n="chest">${d.places.chest}</button> <button data-a="go" data-n="exit">${d.places.exit}</button> <button data-a="go" data-n="event">${d.places.event}</button></div>
    <div><label>${d.level} <input type="number" data-k="level" min="1" value="1"></label> <button data-a="zone">${d.zone}</button> <button data-a="boss">${d.boss}</button></div>
    <div><button data-a="arena">${d.arena}</button> <label><input type="checkbox" data-k="waves"> ${d.waves}</label></div>
    <button data-a="stress">${d.stress}</button>
    <div><label>${d.restart} <input type="number" data-k="seed" value="1"></label> <button data-a="restart">↻</button></div>
    <label>${d.shake} <input type="range" data-k="shake" min="0" max="2" step="0.1" value="1"></label>`;
  parent.append(panel);
  const input = (k: string) => panel.querySelector<HTMLInputElement>(`[data-k="${k}"]`)!;
  const number = (k: string) => Math.max(1, Math.floor(Number(input(k).value)) || 1);
  const sync = () => {
    const s = scene();
    if (!s) return;
    input('invincible').checked = s.world.invincible;
    input('waves').checked = s.world.autoWaves;
    input('waves').disabled = !s.arena;
    input('level').value = String(s.level);
    input('seed').value = String(s.seed);
  };
  panel.addEventListener('input', (e) => {
    const s = scene();
    const t = e.target as HTMLInputElement;
    if (!s) return;
    if (t.dataset.k === 'invincible') s.world.invincible = t.checked;
    if (t.dataset.k === 'waves') s.world.autoWaves = t.checked;
    if (t.dataset.k === 'hitboxes') s.showHitboxes = t.checked;
    if (t.dataset.k === 'shake') s.shake = Number(t.value);
  });
  panel.addEventListener('change', (e) => (e.target as HTMLInputElement).type !== 'number' && (e.target as HTMLElement).blur());
  panel.addEventListener('click', (e) => {
    const s = scene();
    const button = (e.target as HTMLElement).closest('button');
    const a = button?.dataset.a;
    if (!s || !a) return;
    const w = s.world;
    const n = button.dataset.n;
    const newSeed = () => Date.now() % 100000;
    if (a === 'spawn') {
      const mods = Object.keys(DATA.elites.modifiers);
      for (let i = 0; i < Number(n); i++) w.spawn(input('kind').value, undefined, undefined, input('elite').checked ? [mods[i % mods.length]!] : null);
    }
    if (a === 'item') w.debugItem(input('rarity').value as Rarity);
    if (a === 'gem') w.addGem(w.hero.x, w.hero.y);
    if (a === 'levels') for (let i = 0; i < 5; i++) w.character.gainXp(w.character.xpNext - w.character.xp);
    if (a === 'seeds') w.character.seeds += 20;
    if (a === 'materials') w.character.gain({ epluchure: 20, seve: 20, noyau: 20 });
    if (a === 'mounts') for (const id of mountsOf(DATA)) tame(w.character, id);
    if (a === 'looks') for (const id of cosmeticsOf(DATA)) w.character.wardrobe.owned.add(id);
    if (a === 'clear') w.clearEnemies();
    if (a === 'go' && w.zone) {
      const rare = w.enemies.find((e) => e.golden || e.treasure);
      const p = n === 'event' ? w.altar ?? w.ball ?? w.camp ?? w.race ?? w.cart ?? w.match ?? w.hunt ?? rare ?? w.zone.start : n === 'chest' ? w.zone.chests[0] ?? w.zone.start : n === 'exit' ? w.zone.exit : w.zone.start;
      // Un peu à côté : ni dans le coffre, ni déjà sur la sortie.
      Object.assign(w.hero, { x: p.x, y: p.y + 90, px: p.x, py: p.y + 90, attack: null, roll: null });
    }
    if (a === 'zone') s.restart(newSeed(), { arena: false, level: number('level') });
    if (a === 'boss') s.restart(newSeed(), { arena: false, level: number('level'), boss: true });
    if (a === 'arena') s.restart(newSeed(), { arena: true, level: number('level') });
    if (a === 'stress') { s.restart(newSeed(), { arena: true }); s.world.stressTest(); }
    if (a === 'restart') s.restart(number('seed'));
    sync();
    button.blur();
  });
  return () => {
    panel.hidden = !panel.hidden;
    sync();
  };
}
