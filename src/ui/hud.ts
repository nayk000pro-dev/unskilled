import { DAMAGE_NUMBERS, type DamageNumbers, SCALES } from '../game/settings';
import { type Bindings, SKILL_ACTIONS } from '../game/bindings';
import { UNLEASH, type World } from '../core/world';
import { conquered, gifted } from '../core/powers';
import { indoors } from '../core/mounts';
import type { Character } from '../core/items';
import { standing } from '../core/quests';
import { DATA } from '../data';
import { bossText, fill, T } from '../i18n';
import { dealText, offerText } from '../i18n/events';
import { lessonText } from './powers';
import { mountPortrait } from '../game/mount-art';
import type { Stock } from '../game/arm-art';
import { cosmetic } from '../core/wardrobe';
import { isOutfit, lookPicture } from './wardrobe';
import { goalText, person } from '../i18n/village';
import type { Tutorial } from '../core/tutorial';
import { Globe } from './globes';
import { icon } from './icons';
import { withKeys } from './keys';
import { Minimap } from './minimap';
import { faceOf } from '../dragon';
import { skillText, uiScale, windowScale } from './panels';

function el(html: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

export interface Display { scale: number; numbers: DamageNumbers; infos: boolean }

export class Hud {
  private readonly root: HTMLElement;
  private readonly nodes = new Map<string, HTMLElement>();
  /** Dernière valeur écrite : on ne touche au DOM que si elle change. */
  private readonly written = new Map<string, string>();
  private readonly overlay: HTMLElement;
  private scale = 1;
  private vignette = 0;
  private notice = 0;
  private readonly lifeGlobe: Globe;
  private readonly manaGlobe: Globe;
  private owner: Character | null = null;
  private trophies: string[] = [];
  /** Pouvoirs appris qui attendent leur bandeau, et temps restant de celui qu'on voit. */
  private readonly lessons: { picture: string | HTMLElement; kind: string; name: string; text: string; key: string }[] = [];
  private lessonT = 0;
  readonly minimap: Minimap;
  onStart: () => void = () => {};
  onHome: () => void = () => {};
  onControls: () => void = () => {};
  onNew: () => void = () => {};
  onClass: (id: string) => void = () => {};
  onExport: () => void = () => {};
  onImport: () => void = () => {};
  onVolume: (kind: 'music' | 'sfx' | 'ambience' | 'shake', value: number, final: boolean) => void = () => {};
  onDisplay: (d: Display) => void = () => {};
  onFull: () => void = () => {};
  onBook: () => void = () => {};
  onLooks: () => void = () => {};
  onTips: () => void = () => {};
  onTitle: () => void = () => {};

  constructor(parent: HTMLElement, private readonly bindings: Bindings) {
    this.root = el(`<div class="hud">
      <div class="top"><span id="wave"></span><span id="kills"></span><span id="exit"></span><span id="perf"></span></div>
      <div id="vignette"></div>
      <div class="globe life" id="globe-life"><canvas></canvas><span id="lifeText"></span><small id="lifeFlask"></small></div>
      <div class="globe mana" id="globe-mana"><canvas></canvas><span id="manaText"></span><small id="manaFlask"></small></div>
      <div class="foe" id="foe"><b id="foeName"></b><div><span id="foeLife"></span></div><div class="gauge"><span id="foeRupture"></span></div></div>
      <div class="guide" id="guide" hidden><div class="face"></div><div><i>${T.tutorial.guide}</i><b id="guideText"></b><p id="guideQuip"></p></div></div>
      <div class="ills" id="ills"><span id="ill0" class="cold"></span><span id="ill1" class="lightning"></span><span id="ill2" class="poison"></span><span id="ill3" class="heat"></span></div>
      <div class="deal" id="deal"></div>
      <div class="offer" id="offer"><b id="offerName"></b><p id="offerText"></p><i id="offerAsk"></i></div>
      <div class="log" id="log"></div>
      <div class="quests" id="quests"></div>
      <div class="entrance" id="entrance"><b id="entranceName"></b><span id="entranceTitle"></span><i>${T.entrance}</i></div>
      <div class="lesson" id="lesson"><div class="emblem" id="lessonIcon"></div><div><i id="lessonKind"></i><b id="lessonName"></b><p id="lessonText"></p><span id="lessonKey"></span></div></div>
      <div class="notice" id="notice"></div>
      <div class="points" id="points"></div>
      <div class="bar">
        ${SKILL_ACTIONS.map((_, i) => `<div class="slot" id="slot${i}"><div class="glyph" id="glyph${i}"></div><b id="name${i}"></b><i id="key${i}"></i><div class="cool" id="cool${i}"></div></div>`).join('')}
        <div class="slot" id="slotRoll"><div class="glyph">${icon('roulade')}</div><b>${T.roll}</b><i id="rollKey"></i><div class="cool" id="rollCool"></div></div>
        <div class="slot" id="slotJump"><div class="glyph">${icon('saut')}</div><b>${T.jump}</b><i id="jumpKey"></i></div>
        <div class="slot" id="slotMount" hidden><div class="glyph">${icon('monture')}</div><b>${T.mounts.slot}</b><i id="mountKey"></i></div>
        <div class="fury" id="furyBar"><div id="fury"></div><span id="furyText"></span></div>
        <div class="fury sparks" id="sparksBar"><div id="sparks"></div><span id="sparksText"></span></div>
        <div class="fury xp"><div id="xp"></div><span id="xpText"></span></div>
      </div>
    </div>`);
    this.overlay = el(`<div class="overlay"><h1></h1><h2></h2><div class="classes"></div><p class="controls"></p><p class="tip"></p><button type="button" class="start"></button><button type="button" class="home"></button><div class="row"><button type="button" class="settings">${T.bindings.title}</button><button type="button" class="to-title">${T.menu.back}</button><button type="button" class="open-looks">${T.looks.open}</button><button type="button" class="open-book">${T.tutorial.book.open}</button></div><div class="row saves"><button type="button" data-a="new"></button><button type="button" data-a="export">${T.save.export}</button><button type="button" data-a="import">${T.save.imp}</button></div><div class="row sound"><label>${T.settings.music} <input type="range" data-v="music" min="0" max="1" step="0.05"></label><label>${T.settings.sfx} <input type="range" data-v="sfx" min="0" max="1" step="0.05"></label><label>${T.settings.ambience} <input type="range" data-v="ambience" min="0" max="1" step="0.05"></label><label>${T.settings.shake} <input type="range" data-v="shake" min="0" max="1" step="0.05"></label><button type="button" class="tips"></button></div><div class="row sound display"><label>${T.settings.scale} <select data-d="scale">${SCALES.map((s) => `<option value="${s}">${Math.round(s * 100)} %</option>`).join('')}</select></label><label>${T.settings.numbers} <select data-d="numbers">${DAMAGE_NUMBERS.map((n) => `<option value="${n}">${T.settings.numbersList[n]}</option>`).join('')}</select></label><label><input type="checkbox" data-d="infos"> ${T.settings.infos}</label><button type="button" class="full">${T.settings.full}</button></div><p class="save-note"></p></div>`);
    parent.append(this.root, this.overlay);
    this.minimap = new Minimap(this.root);
    for (const n of this.root.querySelectorAll<HTMLElement>('[id]')) this.nodes.set(n.id, n);
    this.lifeGlobe = new Globe(this.root.querySelector('.life canvas')!, 'life');
    this.manaGlobe = new Globe(this.root.querySelector('.mana canvas')!, 'mana');
    this.overlay.querySelector('.start')!.addEventListener('click', () => this.onStart());
    this.overlay.querySelector('.home')!.addEventListener('click', () => this.onHome());
    this.overlay.querySelector('.settings')!.addEventListener('click', () => this.onControls());
    const fresh = this.overlay.querySelector<HTMLElement>('[data-a="new"]')!;
    // Effacer une partie demande deux clics.
    fresh.addEventListener('click', () => {
      if (fresh.classList.toggle('sure')) fresh.textContent = T.save.confirm;
      else { fresh.textContent = T.save.new; this.onNew(); }
    });
    this.overlay.querySelector('[data-a="export"]')!.addEventListener('click', () => this.onExport());
    this.overlay.querySelector('[data-a="import"]')!.addEventListener('click', () => this.onImport());
    for (const range of this.overlay.querySelectorAll<HTMLInputElement>('.sound input[data-v]')) {
      const send = (final: boolean) => this.onVolume(range.dataset.v as 'music' | 'sfx' | 'ambience' | 'shake', Number(range.value), final);
      range.addEventListener('input', () => send(false));
      range.addEventListener('change', () => { send(true); range.blur(); });
    }
    for (const field of this.overlay.querySelectorAll<HTMLSelectElement | HTMLInputElement>('[data-d]')) {
      field.addEventListener('change', () => {
        const get = <E extends HTMLElement>(d: string) => this.overlay.querySelector<E>(`[data-d="${d}"]`)!;
        this.onDisplay({ scale: Number(get<HTMLSelectElement>('scale').value), numbers: get<HTMLSelectElement>('numbers').value as DamageNumbers, infos: get<HTMLInputElement>('infos').checked });
        field.blur();
      });
    }
    this.overlay.querySelector<HTMLElement>('.full')!.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onFull(); });
    this.overlay.querySelector('.open-book')!.addEventListener('click', () => this.onBook());
    this.overlay.querySelector('.open-looks')!.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onLooks(); });
    this.overlay.querySelector('.to-title')!.addEventListener('click', () => this.onTitle());
    this.overlay.querySelector('.tips')!.addEventListener('click', () => this.onTips());
    this.nodes.get('guide')!.querySelector('.face')!.append(faceOf('npc_tour'));
    bindings.onChange(() => this.showKeys());
    this.showKeys();
    this.menu('start');
  }

  /** Cartes des classes, avec l'avancée de chacune. */
  classes(list: readonly { id: string; detail: string }[], current: string): void {
    this.overlay.querySelector('.classes')!.replaceChildren(...list.map(({ id, detail }) => {
      const text = T.classes.list[id as keyof typeof T.classes.list];
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.class = id;
      b.className = id === current ? 'chosen' : '';
      b.innerHTML = icon(id);
      const words = document.createElement('div');
      for (const [tag, line] of [['b', text.name], ['p', text.text], ['i', detail]] as const) {
        const e = document.createElement(tag);
        e.textContent = line;
        words.append(e);
      }
      b.append(words);
      b.addEventListener('click', () => { if (id !== current) this.onClass(id); });
      return b;
    }));
  }

  volumes(music: number, sfx: number, ambience: number, shake: number): void {
    this.overlay.querySelector<HTMLInputElement>('[data-v="shake"]')!.value = String(shake);
    this.overlay.querySelector<HTMLInputElement>('[data-v="music"]')!.value = String(music);
    this.overlay.querySelector<HTMLInputElement>('[data-v="sfx"]')!.value = String(sfx);
    this.overlay.querySelector<HTMLInputElement>('[data-v="ambience"]')!.value = String(ambience);
  }

  /** Accorde l'interface à la taille de la fenêtre. */
  fit(): void {
    const auto = windowScale(innerWidth, innerHeight), style = document.documentElement.style;
    style.setProperty('--ui', String(this.scale * auto));
    style.setProperty('--menu', String(Math.max(1, auto)));
  }

  /** Met les réglages d'affichage en place, dans le menu comme en jeu. */
  display(d: Display): void {
    this.overlay.querySelector<HTMLSelectElement>('[data-d="scale"]')!.value = String(d.scale);
    this.overlay.querySelector<HTMLSelectElement>('[data-d="numbers"]')!.value = d.numbers;
    this.overlay.querySelector<HTMLInputElement>('[data-d="infos"]')!.checked = d.infos;
    this.nodes.get('perf')!.hidden = !d.infos;
    this.scale = d.scale;
    this.fit();
  }

  /** Le bouton propose de passer les conseils, ou de les revoir. */
  tipsOver(over: boolean): void {
    this.overlay.querySelector('.tips')!.textContent = over ? T.settings.replay : T.settings.skip;
  }

  /** Bulle du conseil en cours. `visible` : elle s'efface dans les menus et les panneaux. */
  guide(t: Tutorial, cls: string, visible: boolean): void {
    const step = visible ? t.current : null;
    const box = this.nodes.get('guide')!;
    const state = step ? `${step.id}.${cls}.${t.success !== null}` : '';
    if (!this.changed('guide', state)) return;
    for (const n of this.root.querySelectorAll('.beacon')) n.classList.remove('beacon');
    box.hidden = !step;
    if (!step) return;
    box.classList.toggle('ok', t.success !== null);
    const [text, quip] = step.perClass ? T.tutorial.classes[cls as keyof typeof T.tutorial.classes] : T.tutorial.steps[step.id as keyof typeof T.tutorial.steps];
    if (t.success !== null) { this.nodes.get('guideQuip')!.textContent = T.tutorial.done; return; }
    this.nodes.get('guideText')!.replaceChildren(...withKeys(text!, this.bindings));
    this.nodes.get('guideQuip')!.textContent = quip!;
    if (step.target) this.nodes.get(step.target === 'furyBar' && cls === DATA.powers.hero.id ? 'sparksBar' : step.target)!.classList.add('beacon');
  }

  /** Message sous les boutons de sauvegarde. */
  saveNote(text: string): void {
    this.overlay.querySelector('.save-note')!.textContent = text;
  }

  menu(kind: 'start' | 'pause' | 'dead' | 'done' | null, detail = '', next = '', title = '', home = '', nudge = ''): void {
    this.overlay.hidden = kind === null;
    if (kind === null) return;
    const set = (sel: string, text: string) => (this.overlay.querySelector(sel)!.textContent = text);
    set('h1', kind === 'start' ? T.title : kind === 'pause' ? T.pause : title);
    set('h2', kind === 'start' ? T.subtitle : detail);
    const fresh = this.overlay.querySelector('[data-a="new"]')!;
    fresh.classList.remove('sure');
    fresh.textContent = T.save.new;
    this.overlay.querySelector<HTMLElement>('.saves')!.hidden = kind !== 'start' && kind !== 'pause';
    this.overlay.querySelector<HTMLElement>('.sound')!.hidden = kind !== 'start' && kind !== 'pause';
    this.overlay.querySelector<HTMLElement>('.classes')!.hidden = kind !== 'start' && kind !== 'pause';
    this.overlay.querySelector<HTMLElement>('.to-title')!.hidden = kind !== 'start' && kind !== 'pause';
    set('.tip', kind === 'start' || kind === 'pause' ? T.tip : nudge);
    set('.home', home);
    this.overlay.querySelector<HTMLElement>('.home')!.hidden = !home;
    set('.start', kind === 'start' ? next || T.start : kind === 'pause' ? T.resume : next);
  }

  private showKeys(): void {
    const b = this.bindings;
    SKILL_ACTIONS.forEach((a, i) => this.text(`key${i}`, b.label(a)));
    this.text('rollKey', b.label('roll'));
    this.text('jumpKey', b.label('jump'));
    this.text('mountKey', b.label('mount'));
    const keys = fill(T.controls, {
      move: b.moveLabel(), attack: b.label('attack'), roll: b.label('roll'), jump: b.label('jump'), mount: b.label('mount'), mounts: b.label('mounts'), f1: b.label('lifeFlask'), f2: b.label('manaFlask'),
      inventory: b.label('inventory'), powers: b.label('powers'), skills: b.label('skills'), passives: b.label('passives'), craft: b.label('craft'), map: b.label('map'),
    });
    this.overlay.querySelector('.controls')!.replaceChildren(...keys.split(' · ').map((k) => { const s = document.createElement('span'); s.textContent = k; return s; }));
  }

  private changed(key: string, value: string): boolean {
    if (this.written.get(key) === value) return false;
    this.written.set(key, value);
    return true;
  }

  private text(id: string, value: string): void {
    if (this.changed(id, value)) this.nodes.get(id)!.textContent = value;
  }

  private style(id: string, prop: 'height' | 'width' | 'opacity', value: string): void {
    if (this.changed(`${id}.${prop}`, value)) this.nodes.get(id)!.style[prop] = value;
  }

  /** Signale une compétence refusée : l'emplacement tremble et la raison s'affiche. */
  denied(slot: number, reason: 'mana' | 'fury' | 'cooldown' | 'shade'): void {
    this.nodes.get(`slot${slot}`)!.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 140);
    this.notice = 0.9;
    this.text('notice', T.denied[reason]);
    if (reason === 'mana') this.manaGlobe.lacking();
  }

  /** Ligne éphémère : objet ramassé, sac plein. */
  log(text: string, color: string): void {
    const line = document.createElement('p');
    line.textContent = text;
    line.style.color = color;
    const log = this.nodes.get('log')!;
    log.append(line);
    while (log.childElementCount > 5) log.firstElementChild!.remove();
    setTimeout(() => line.remove(), 3500);
  }

  /** Quêtes en cours. Une ligne qui avance s'éclaire. */
  private quests(w: World): void {
    const c = w.character;
    if (!this.changed('quests', `${w.zone ? 1 : 0}${c.village.quests.map((q) => `${q.who}${q.n}`).join()}`)) return;
    const box = this.nodes.get('quests')!;
    const before = new Set([...box.children].map((n) => n.textContent));
    box.replaceChildren(...(w.zone ? c.village.quests : []).flatMap((q) => {
      const s = standing(DATA, c, q.who);
      if (s.state === 'rest') return [];
      const p = document.createElement('p'), name = person(q.who).name;
      p.textContent = s.state === 'ready' ? fill(T.village.quests.ready, { name }) : fill(T.village.quests.line, { name, goal: goalText(s.task, s.n) });
      p.className = `${s.state === 'ready' ? 'ready' : ''}${before.has(p.textContent) ? '' : ' moved'}`;
      return [p];
    }));
  }

  /** Un pouvoir vient d'être appris : son bandeau s'affiche sans arrêter le jeu. */
  lesson(kind: 'minor' | 'skill', id: string, slot: number): void {
    const t = lessonText(id), p = T.powers, skill = kind === 'skill';
    this.lessons.push({ picture: id, kind: skill ? p.lessonSkill : p.lesson, ...t, key: !skill ? '' : slot >= 0 ? fill(p.slot, { key: this.bindings.label(SKILL_ACTIONS[slot]!) }) : fill(p.noSlot, { key: this.bindings.label('skills') }) });
  }

  /** Une tenue ou une apparence d'arme de plus. */
  adorned(id: string, stock: Stock): void {
    const l = T.looks, t = l.list[id as keyof typeof l.list];
    this.lessons.push({ picture: lookPicture(id, stock), kind: `${isOutfit(id) ? l.gainedOutfit : l.gainedWeapon} · ${T.mounts.rarity[cosmetic(DATA, id)!.rarity]}`, name: t.name, text: t.text, key: l.how });
  }

  /** Une nouvelle monture. */
  tamed(id: string): void {
    const m = T.mounts, t = m.list[id as keyof typeof m.list];
    this.lessons.push({ picture: mountPortrait(id), kind: `${m.gained} · ${m.rarity[DATA.mounts.list[id]!.rarity]}`, name: t.name, text: t.text, key: fill(m.how, { mount: this.bindings.label('mount'), mounts: this.bindings.label('mounts') }) });
  }

  private showLesson(dt: number): void {
    const box = this.nodes.get('lesson')!;
    if ((this.lessonT -= dt) > 0) return;
    const next = this.lessonT < -0.4 ? this.lessons.shift() : undefined;
    if (!next) { if (this.changed('lesson.on', 'false')) box.classList.remove('on'); return; }
    const frame = this.nodes.get('lessonIcon')!;
    frame.classList.toggle('beast', typeof next.picture !== 'string');
    if (typeof next.picture === 'string') frame.innerHTML = icon(next.picture);
    else frame.replaceChildren(next.picture);
    this.text('lessonKind', next.kind);
    this.text('lessonName', next.name);
    this.text('lessonText', next.text);
    this.text('lessonKey', next.key);
    this.changed('lesson.on', 'true');
    box.classList.add('on');
    this.lessonT = 5.5;
  }

  /** Étape où mène le portail du refuge. */
  destination = '';

  hurt(): void {
    this.vignette = 1;
  }

  /** Entrée en scène d'un boss : deux bandeaux, son nom et son titre. */
  entrance(kind: string | null, u: number): void {
    const node = this.nodes.get('entrance')!;
    if (kind) { const [name, title = ''] = bossText(kind).name.split(', '); this.text('entranceName', name!); this.text('entranceTitle', title); }
    node.classList.toggle('on', kind !== null && u < 0.93);
    node.classList.toggle('named', kind !== null && u > 0.5 && u < 0.93);
  }

  update(w: World, fps: number, dt: number): void {
    const h = w.hero;
    const def = w.character.hero;
    const stats = w.stats;
    const pct = (v: number, max: number) => `${(Math.max(0, Math.min(1, v / max)) * 100).toFixed(1)}%`;
    if (this.owner !== w.character) { this.owner = w.character; this.lifeGlobe.reset(); this.manaGlobe.reset(); this.trophies = conquered(w.character, DATA); }
    // Une pierre se sertit sous les yeux du joueur, pas derrière la cérémonie.
    if (!document.body.classList.contains('reading')) this.trophies = conquered(w.character, DATA);
    const sharp = Math.min(3, devicePixelRatio * uiScale());
    this.lifeGlobe.resize(sharp); this.manaGlobe.resize(sharp);
    this.lifeGlobe.update({ value: h.life, max: stats.life, barrier: h.barrier }, dt);
    this.manaGlobe.update({ value: h.mana, max: stats.mana, awake: gifted(w.character, DATA), bosses: this.trophies }, dt);
    this.text('lifeText', `${Math.ceil(h.life)} / ${Math.round(stats.life)}${stats.barrier > 0 ? `\n+ ${Math.round(h.barrier)}` : ''}`);
    this.text('manaText', `${Math.ceil(h.mana)} / ${Math.round(stats.mana)}`);
    this.text('lifeFlask', `[${this.bindings.label('lifeFlask')}] ${Math.floor(h.lifeCharges / def.flasks.cost)}`);
    this.text('manaFlask', `[${this.bindings.label('manaFlask')}] ${Math.floor(h.manaCharges / def.flasks.cost)}`);
    const free = h.unleashed > 0;
    this.style('fury', 'width', free ? pct(h.unleashed, UNLEASH.seconds) : pct(h.fury, def.furyMax));
    this.text('furyText', free ? fill(T.unleashed, { n: Math.ceil(h.unleashed) }) : T.fury);
    if (this.changed('fury.class', def.id)) this.nodes.get('fury')!.dataset.class = def.id;
    if (this.changed('fury.free', String(free))) this.nodes.get('fury')!.classList.toggle('free', free);
    // La place n'apparaît qu'avec une première monture.
    const beast = w.character.mount !== null;
    if (this.changed('mount.on', String(beast))) { const slot = this.nodes.get('slotMount')!; slot.hidden = !beast; slot.parentElement!.classList.toggle('stable', beast); }
    if (beast && this.changed('mount.state', w.hero.riding ? 'on' : indoors(w) ? 'no' : '')) { const slot = this.nodes.get('slotMount')!; slot.classList.toggle('riding', !!w.hero.riding); slot.classList.toggle('short', !w.hero.riding && indoors(w)); }
    this.style('rollCool', 'height', pct(h.rollCooldown, w.rollCooldown));
    const quest = w.character.adventure, goal = w.character.goal;
    if (this.changed('bar.kind', `${!!quest}${def.id}${goal !== null}`)) {
      const bar = this.nodes.get('sparksBar')!.parentElement!;
      bar.classList.toggle('bare', def === DATA.powers.hero);
      bar.classList.toggle('learning', !!quest && goal !== null);
    }
    if (quest && goal) {
      const cost = w.character.cost(goal);
      this.style('sparks', 'width', pct(quest.sparks, cost));
      this.text('sparksText', fill(T.powers.bar, { name: lessonText(goal).name, n: quest.sparks, cost }));
    }
    this.showLesson(dt);
    w.character.loadout.forEach((id, i) => {
      if (this.changed(`none${i}`, String(id === ''))) this.nodes.get(`slot${i}`)!.classList.toggle('none', id === '');
      if (id === '') {
        if (this.changed(`skill${i}`, '')) this.nodes.get(`glyph${i}`)!.innerHTML = this.nodes.get(`name${i}`)!.textContent = '';
        this.style(`cool${i}`, 'height', '0%');
        if (this.changed(`short${i}`, 'false')) this.nodes.get(`slot${i}`)!.classList.remove('short');
        return;
      }
      const s = w.character.skill(id).def;
      if (this.changed(`skill${i}`, id)) {
        this.nodes.get(`glyph${i}`)!.innerHTML = icon(id);
        this.nodes.get(`name${i}`)!.textContent = skillText(id).name;
      }
      const left = h.cooldowns[id] ?? 0;
      this.style(`cool${i}`, 'height', s.cooldown > 0 ? pct(left, s.cooldown) : '0%');
      const short = h.mana < s.mana || h.fury < s.furyCost;
      if (this.changed(`short${i}`, String(short))) this.nodes.get(`slot${i}`)!.classList.toggle('short', short);
    });
    // L'élite réveillé le plus proche a droit à son nom et à ses jauges.
    let foe: (typeof w.enemies)[number] | null = null;
    let nearest = 700;
    for (const e of w.enemies) {
      const d = e.elite && e.state !== 'sleep' ? Math.hypot(e.x - h.x, e.y - h.y) : Infinity;
      if (d < nearest) { nearest = d; foe = e; }
    }
    this.style('foe', 'opacity', foe ? '1' : '0');
    if (foe?.elite) {
      const mods = foe.elite.mods.map((m) => T.elites[m as keyof typeof T.elites]).join(', ');
      this.text('foeName', foe.boss ? `${bossText(foe.kind).name} · ${fill(T.phase, { n: foe.boss.phase + 1 })}` : `${T.monsters[foe.kind as keyof typeof T.monsters]} · ${mods}`);
      if (this.changed('foe.boss', String(foe.boss !== null))) this.nodes.get('foe')!.classList.toggle('boss', foe.boss !== null);
      this.style('foeLife', 'width', pct(foe.life, foe.def.life));
      this.style('foeRupture', 'width', foe.state === 'broken' ? '100.0%' : pct(foe.elite.rupture, foe.elite.ruptureMax));
    }
    [T.afflictions.chilled, T.afflictions.shocked, T.afflictions.poisoned].forEach((label, i) => {
      const left = [h.chilled, h.shocked, h.poison > 0 ? h.poisoned : 0][i]!;
      this.text(`ill${i}`, left > 0 ? `${label} ${Math.ceil(left)} s` : '');
    });
    this.text('ill3', h.heat >= 1 ? T.afflictions.heat : '');
    this.notice -= dt;
    this.style('notice', 'opacity', this.notice > 0 ? '1' : '0');
    this.minimap.update(w);
    this.quests(w);
    const deal = dealText(w);
    this.text('deal', deal);
    this.style('deal', 'opacity', deal ? '1' : '0');
    const offer = this.minimap.large ? null : offerText(w, this.bindings.label('attack'));
    this.style('offer', 'opacity', offer ? '1' : '0');
    if (offer) {
      this.text('offerName', offer.name);
      this.text('offerText', offer.text);
      this.text('offerAsk', offer.ask);
      if (this.changed('offer.ready', String(offer.ready))) this.nodes.get('offer')!.classList.toggle('ready', offer.ready);
    }
    this.text('wave', w.peaceful ? `${T.village.title} · ${this.destination}` : w.zone ? fill(w.zone.boss ? bossText(w.zone.boss.id).lair : T.regions[w.zone.id as keyof typeof T.regions].title, { n: w.level }) : `${T.arena}${w.wave > 0 ? ` · ${fill(T.wave, { n: w.wave })}` : ''}`);
    this.text('exit', !w.zone || w.peaceful ? '' : w.exitOpen ? T.exitOpen : Math.hypot(w.zone.exit.x - h.x, w.zone.exit.y - h.y) < 300 ? (w.zone.boss ? bossText(w.zone.boss.id).closed : T.exitClosed) : '');
    const c = w.character;
    this.style('xp', 'width', pct(c.xp, c.xpNext));
    this.text('xpText', fill(T.level, { n: c.level }) + (c.renown > 0 ? ` · ${fill(T.renown, { n: c.renown })}` : ''));
    const todo = [!w.peaceful && !c.bag.includes(null) && fill(T.items.bagFull, { key: this.bindings.label('inventory') }), !c.specialization && c.level >= c.specializationLevel && fill(T.toSpecialize, { key: this.bindings.label('passives') }), c.points > 0 && fill(T.toSpend, { n: c.points, key: this.bindings.label('passives') }), c.gemToPlace && fill(T.supports.toPlace, { key: this.bindings.label('skills') })].filter(Boolean).join(' | ');
    this.text('points', todo);
    this.style('points', 'opacity', todo ? '1' : '0');
    this.text('kills', w.peaceful ? '' : fill(T.kills, { n: w.kills }));
    this.text('perf', `${Math.round(fps)} i/s · ${w.enemies.length} ${w.enemies.length < 2 ? 'ennemi' : 'ennemis'} · graine ${w.seed}`);
    // Même durée quel que soit le nombre d'images par seconde.
    this.vignette *= Math.exp(-5 * dt);
    if (this.vignette < 0.005) this.vignette = 0;
    this.style('vignette', 'opacity', this.vignette.toFixed(3));
  }
}
