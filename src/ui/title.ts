import { type DamageNumbers, SCALES } from '../game/settings';
import { fill, T } from '../i18n';
import { act, move, point, restore } from './navigator';
import { el } from './panels';
import { TitleScene } from './title-art';

const t = T.menu;
type View = 'wait' | 'prompt' | 'main' | 'games' | 'confirm' | 'options' | 'bye';
type Volume = 'music' | 'sfx' | 'ambience' | 'shake';
export interface Game { id: string; name: string; detail: string }
export interface TitleHost {
  readonly settings: Record<Volume, number> & { scale: number; numbers: DamageNumbers; infos: boolean; full: boolean };
  /** Tenue portée, montrée sur l'écran titre. */
  /** Parties à reprendre, la dernière jouée d'abord. */
  games(): Game[];
  /** Partie qu'une nouvelle effacerait. */
  doomed(): Game | null;
  /** Premier appui : le son et le plein écran ont besoin d'un geste. */
  wake(): void;
  sound(name: 'menuMove' | 'menuOk' | 'menuBack' | 'menuStart'): void;
  play(id: string): void;
  fresh(): void;
  looks(): void;
  challenge(): void;
  /** Record du défi en cours, déjà mis en forme, ou rien. */
  record(): string;
  controls(): void;
  volume(kind: Volume, value: number, final: boolean): void;
  scale(value: number): void;
  full(): void;
  export(): void;
  import(done: (ok: boolean) => void): void;
  quit(): void;
}

/** Écran titre et menu de démarrage. Tout se fait à la souris, au clavier ou à la manette. */
export class Title {
  readonly root = el('div', 'title');
  view: View = 'wait';
  private readonly canvas = el('canvas', '');
  private readonly panel = el('div', 'title-panel');
  private readonly scene = new TitleScene();
  /** Place de la souris, de -1 à 1 : le décor la suit un peu. */
  private pointer = 0;
  private size = { w: 0, h: 0, at: 0 };
  private shown = false;
  private frame = 0;
  private drawn = 0;
  private born = performance.now();
  private leaving = false;
  private note = '';

  constructor(parent: HTMLElement, private readonly host: TitleHost) {
    const crest = el('div', 'logo');
    const sign = el('div', 'sign');
    sign.setAttribute('role', 'img');
    sign.setAttribute('aria-label', 'Unskilled');
    crest.append(sign);
    crest.append(el('p', '', T.subtitle));
    this.root.append(this.canvas, crest, this.panel);
    this.root.addEventListener('click', () => { if (this.view === 'prompt') this.wake(); });
    // Le curseur suit la souris.
    this.root.addEventListener('pointermove', (e) => {
      this.pointer = (e.clientX / innerWidth) * 2 - 1;
      const b = (e.target as HTMLElement).closest?.<HTMLElement>('button:not(:disabled), input, select');
      if (b && document.activeElement !== b && this.root.contains(b) && !(document.activeElement instanceof HTMLInputElement && e.buttons)) { point(this.root, b); this.host.sound('menuMove'); }
    });
    parent.append(this.root);
    this.draw();
  }

  get isOpen(): boolean {
    return !this.root.hidden && !this.leaving;
  }

  /** Le jeu est chargé : on peut appuyer. */
  ready(): void {
    if (this.view === 'wait') this.show('prompt');
  }

  /** Retour au menu depuis une partie. */
  open(): void {
    this.leaving = false;
    this.root.hidden = false;
    this.root.classList.remove('leaving');
    cancelAnimationFrame(this.frame);
    this.draw();
    this.show('main');
  }

  /** Disparaît en fondu, puis `then` : la partie commence derrière. */
  close(then: () => void = () => {}): void {
    if (!this.isOpen) return;
    this.leaving = true;
    (document.activeElement as HTMLElement | null)?.blur();
    this.root.classList.add('leaving');
    then();
    setTimeout(() => {
      if (!this.leaving) return;
      this.root.hidden = true;
      cancelAnimationFrame(this.frame);
    }, 900);
  }

  /** Une touche de menu. Vrai si elle a servi. */
  key(code: string, repeat = false): boolean {
    if (this.view === 'wait') return true;
    if (this.view === 'prompt') {
      if (!repeat) this.wake();
      return true;
    }
    const dir = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[code];
    if (dir) { if (move(this.root, ...dir)) this.host.sound('menuMove'); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { if (!repeat) act(this.root); return true; }
    if (code === 'Escape' || code === 'Backspace') { if (!repeat && this.view !== 'main') this.back(); return true; }
    return code === 'Tab';
  }

  private wake(): void {
    this.host.wake();
    this.host.sound('menuStart');
    this.show('main');
  }

  private back(): void {
    this.host.sound('menuBack');
    const from = this.view;
    this.show('main');
    point(this.root, this.panel.querySelector<HTMLElement>(`[data-go="${from === 'options' ? 'options' : from === 'confirm' ? 'new' : from === 'games' ? 'continue' : 'quit'}"]`));
  }

  private button(go: string, label: string, run: () => void, small = ''): HTMLButtonElement {
    const b = el('button', '', label);
    b.type = 'button';
    b.dataset.go = go;
    if (small) b.append(el('small', '', small));
    b.addEventListener('click', () => { this.host.sound(go === 'back' ? 'menuBack' : 'menuOk'); run(); });
    return b;
  }

  private start(run: () => void): void {
    this.host.sound('menuStart');
    this.close(run);
  }

  private show(view: View): void {
    this.view = view;
    this.root.dataset.view = view;
    const p = this.panel, h = this.host, back = () => this.button('back', T.bindings.back, () => this.back());
    p.replaceChildren();
    // Relance le fondu d'entrée.
    p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
    if (view === 'prompt') { p.append(el('p', 'press', t.press)); return; }
    if (view === 'main') {
      const games = h.games(), next = this.button('continue', t.continue, () => (games.length > 1 ? this.show('games') : this.start(() => h.play(games[0]!.id))), games.length === 1 ? `${games[0]!.name} · ${games[0]!.detail}` : games.length ? fill(t.games, { n: games.length }) : t.none);
      next.disabled = games.length === 0;
      p.append(this.button('new', t.fresh, () => (h.doomed() ? this.show('confirm') : this.start(() => h.fresh()))), next, this.button('challenge', t.challenge, () => h.challenge(), h.record() ? fill(t.challengeBest, { score: h.record() }) : t.challengeText), this.button('looks', t.looks, () => h.looks()), this.button('options', t.options, () => this.show('options')), this.button('quit', t.quit, () => { h.quit(); this.show('bye'); }));
      point(this.root, games.length ? next : p.querySelector<HTMLElement>('button'));
      return;
    }
    if (view === 'games') p.append(el('h2', '', t.choose), ...h.games().map((g) => this.button(`game-${g.id}`, g.name, () => this.start(() => h.play(g.id)), g.detail)), back());
    if (view === 'confirm') {
      const g = h.doomed()!;
      p.append(el('h2', '', t.sure), el('p', '', fill(t.sureText, { name: g.name, detail: g.detail.toLowerCase() })), this.button('back', t.keep, () => this.back()), this.button('erase', t.erase, () => this.start(() => h.fresh())));
    }
    if (view === 'bye') p.append(el('h2', '', t.bye), el('p', '', t.byeText), this.button('back', t.stay, () => this.back()));
    if (view === 'options') this.options(back());
    point(this.root, p.querySelector<HTMLElement>('button, input'));
  }

  private options(back: HTMLElement): void {
    const h = this.host, s = h.settings, rows = el('div', 'options');
    const row = (label: string, control: HTMLElement, value = el('span', '')) => { const r = el('label', 'option'); r.append(el('span', '', label), control, value); rows.append(r); };
    for (const kind of ['music', 'sfx', 'ambience', 'shake'] as const) {
      const range = el('input', ''), value = el('i', '');
      Object.assign(range, { type: 'range', min: '0', max: '1', step: '0.05' });
      range.value = String(s[kind]);
      range.dataset.v = kind;
      const tell = () => { value.textContent = `${Math.round(Number(range.value) * 100)}\u00a0%`; };
      tell();
      range.addEventListener('input', () => { tell(); h.volume(kind, Number(range.value), false); });
      range.addEventListener('change', () => h.volume(kind, Number(range.value), true));
      row(T.settings[kind], range, value);
    }
    const size = el('select', '');
    size.append(...SCALES.map((k) => { const o = el('option', '', `${Math.round(k * 100)}\u00a0%`); o.value = String(k); return o; }));
    size.value = String(s.scale);
    size.addEventListener('change', () => h.scale(Number(size.value)));
    row(T.settings.scale, size);
    const buttons = el('div', 'option-buttons'), note = el('p', 'title-note', this.note), full = this.button('full', '', () => h.full());
    full.classList.add('title-full');
    this.note = '';
    buttons.append(full, this.button('controls', T.bindings.title, () => h.controls()), this.button('import', T.save.imp, () => h.import((ok) => { this.note = ok ? T.save.imported : T.save.invalid; this.show('options'); })), this.button('export', T.save.export, () => h.export()));
    buttons.querySelector<HTMLButtonElement>('[data-go="export"]')!.disabled = h.games().length === 0;
    this.panel.append(el('h2', '', t.options), rows, buttons, note, back);
    this.refresh();
  }

  /** Le plein écran se quitte aussi au clavier : le bouton suit. */
  refresh(): void {
    const b = this.panel.querySelector('.title-full');
    if (b) b.textContent = document.fullscreenElement ? t.fullOn : t.fullOff;
  }

  /** Reprend le curseur après un écran ouvert par-dessus. */
  resume(): void {
    if (this.isOpen && this.view !== 'prompt' && this.view !== 'wait') restore(this.root);
  }

  private readonly draw = (): void => {
    this.frame = requestAnimationFrame(this.draw);
    const now = performance.now();
    // Trente images par seconde suffisent à un décor calme.
    if (now - this.drawn < 30 || document.hidden) return;
    this.drawn = now;
    const { clientWidth, clientHeight } = this.root;
    if (clientWidth === 0) return;
    // La fenêtre change de taille : l'image s'étire, puis se repeint quand elle se pose.
    if (this.size.w !== clientWidth || this.size.h !== clientHeight) this.size = { w: clientWidth, h: clientHeight, at: now };
    if (now - this.size.at > 200 || !this.shown) {
      const z = TitleScene.zoom(clientHeight * devicePixelRatio), w = Math.ceil((clientWidth * devicePixelRatio) / z), h = Math.ceil((clientHeight * devicePixelRatio) / z);
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${(w * z) / devicePixelRatio}px`; this.canvas.style.height = `${(h * z) / devicePixelRatio}px`; }
      this.shown = true;
    }
    const c = this.canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    this.scene.draw(c, this.canvas.width, this.canvas.height, (now - this.born) / 1000 + 20, this.pointer);
  };
}
