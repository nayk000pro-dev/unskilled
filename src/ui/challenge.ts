import { type Challenge, challengeOf, mondayOf, type Run, type Score, TRIAL, weekOf } from '../core/challenge';
import { DATA } from '../data';
import { idleSprite } from '../dragon';
import { type Bindings, SKILL_ACTIONS } from '../game/bindings';
import type { Records } from '../game/records';
import { bossText, fill, skillWords, T } from '../i18n';
import './challenge.css';
import { icon } from './icons';
import { point } from './navigator';
import { el } from './panels';

const t = T.challenge;
export const points = (n: number): string => n.toLocaleString('fr-FR');
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const day = (ms: number): string => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const regionName = (id: string): string => T.regions[id as keyof typeof T.regions].title.split(' · ')[0]!;
const styleName = (id: string): string => T.classes.list[id as keyof typeof T.classes.list].name;

export interface ChallengeHost {
  readonly records: Records;
  readonly bindings: Bindings;
  sound(name: 'menuMove' | 'menuOk' | 'menuBack' | 'menuStart'): void;
  /** Commence une tentative, ou la recommence. */
  launch(): void;
  resume(): void;
  /** Rend sa partie au joueur et revient au menu. */
  leave(): void;
  controls(): void;
  /** Le menu reprend le curseur. */
  closed(): void;
}

/** Écrans du défi : présentation, pause et résultat, plus le score en cours de partie. */
export class ChallengeScreen {
  readonly root = el('div', 'trial');
  private readonly ticker = el('div', 'trial-ticker');
  private view: 'brief' | 'pause' | 'result' = 'brief';
  private shown = '';

  constructor(parent: HTMLElement, private readonly host: ChallengeHost) {
    this.root.hidden = this.ticker.hidden = true;
    this.root.addEventListener('pointermove', (e) => {
      const b = (e.target as HTMLElement).closest?.<HTMLElement>('button');
      if (b && document.activeElement !== b) { point(this.root, b); this.host.sound('menuMove'); }
    });
    parent.append(this.ticker, this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  close(): void {
    this.root.hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Échap, ou le bouton de retour d'une manette. */
  back(): void {
    this.host.sound('menuBack');
    if (this.view === 'pause') { this.host.resume(); return; }
    if (this.view === 'result') { this.host.leave(); return; }
    this.close();
    this.host.closed();
  }

  private button(id: string, label: string, act: () => void, sound: 'menuOk' | 'menuStart' | null = 'menuOk'): HTMLButtonElement {
    const b = el('button', '', label);
    b.type = 'button';
    b.dataset.trial = id;
    b.addEventListener('click', () => { if (sound) this.host.sound(sound); act(); });
    return b;
  }

  private open(view: ChallengeScreen['view'], ...parts: (Node | string)[]): void {
    this.view = view;
    this.root.dataset.view = view;
    const box = el('div', 'trial-box');
    box.append(...parts);
    this.root.replaceChildren(box);
    this.root.hidden = false;
    this.root.scrollTop = 0;
    point(this.root, box.querySelector<HTMLElement>('button'));
  }

  brief(now: number): void {
    const c = challengeOf(DATA, weekOf(now)), best = this.host.records.of(c.week), left = Math.max(1, Math.ceil((mondayOf(c.week + 1) - now) / 3_600_000));
    const stage = el('div', 'trial-stage'), foe = el('figure'), hero = el('figure');
    hero.append(idleSprite(c.style), el('figcaption', '', styleName(c.style)));
    foe.append(idleSprite(c.boss), el('figcaption', '', bossText(c.boss).short));
    stage.append(hero, el('b', '', t.versus), foe);
    const row = el('div', 'trial-buttons');
    row.append(this.button('go', best ? t.again : t.go, () => this.host.launch(), 'menuStart'), this.button('back', T.bindings.back, () => this.back(), null));
    const old = this.host.records.before(c.week).slice(0, 3), past = el('p', 'trial-past', old.length ? `${t.past} ${old.map(([w, b]) => `${day(mondayOf(w))} : ${points(b.score)}`).join(' · ')}` : '');
    this.open('brief', el('h1', '', t.title), el('p', 'trial-week', `${fill(t.week, { day: day(mondayOf(c.week)) })} · ${left > 48 ? fill(t.days, { n: Math.floor(left / 24) }) : fill(t.hours, { n: left })}`), stage,
      el('p', '', fill(t.rules, { region: regionName(c.zone), boss: bossText(c.boss).short, level: c.level })), this.skills(c), this.scale(),
      el('p', 'trial-best', best ? fill(t.best, { score: points(best.score), time: clock(best.seconds), n: best.tries }) : t.first), row, past);
  }

  /** Compétences du héros prêté, avec leurs touches. */
  private skills(c: Challenge): HTMLElement {
    const list = el('ul', 'trial-skills');
    DATA.heroes[c.style]!.loadout.forEach((id, i) => {
      const li = el('li'), glyph = el('span'), words = el('div');
      glyph.innerHTML = icon(id);
      const [name, text] = skillWords(id, c.style);
      words.append(el('b', '', name), el('kbd', '', this.host.bindings.label(SKILL_ACTIONS[i]!)));
      li.title = text;
      li.append(glyph, words);
      list.append(li);
    });
    return list;
  }

  private scale(): HTMLElement {
    const list = el('ul', 'trial-scale');
    for (const text of [fill(t.scale.kills, { n: TRIAL.kill, e: TRIAL.elite }), fill(t.scale.boss, { n: points(TRIAL.boss) }), fill(t.scale.dodges, { n: TRIAL.dodge, max: TRIAL.dodges }), fill(t.scale.time, { n: points(TRIAL.time), s: TRIAL.second })]) list.append(el('li', '', text));
    return list;
  }

  pause(run: Run): void {
    const row = el('div', 'trial-buttons');
    row.append(this.button('resume', T.resume, () => this.host.resume()), this.button('again', t.restart, () => this.host.launch(), 'menuStart'), this.button('controls', T.bindings.title, () => this.host.controls()), this.button('leave', t.quit, () => this.host.leave()));
    this.open('pause', el('h1', '', T.pause), el('p', 'trial-best', fill(t.now, { score: points(run.score.total), time: clock(run.time) })), el('p', '', t.pauseText), row);
  }

  result(run: Run, record: boolean): void {
    const s = run.score, won = run.state === 'won', best = this.host.records.of(run.challenge.week)!, table = el('table');
    const line = (label: string, detail: string, key: keyof Score) => { const r = el('tr'); r.append(el('th', '', label), el('td', '', detail), el('td', 'n', points(s[key]))); table.append(r); };
    line(t.lines.kills, String(run.kills), 'kills');
    line(t.lines.elites, String(run.elites), 'elites');
    line(bossText(run.challenge.boss).short, won ? t.beaten : `${Math.round((s.boss / TRIAL.boss) * 100)}\u00a0%`, 'boss');
    line(t.lines.dodges, run.dodges > TRIAL.dodges ? fill(t.capped, { n: run.dodges, max: TRIAL.dodges }) : String(run.dodges), 'dodges');
    line(t.lines.time, won ? clock(run.time) : t.noTime, 'time');
    const row = el('div', 'trial-buttons');
    row.append(this.button('again', t.again, () => this.host.launch(), 'menuStart'), this.button('leave', t.menu, () => this.host.leave()));
    this.open('result', el('h1', won ? '' : 'lost', won ? t.won : t.lost), el('p', 'trial-total', points(s.total)), el('p', record ? 'trial-record' : 'trial-best', record ? t.record : fill(t.best, { score: points(best.score), time: clock(best.seconds), n: best.tries })), table, row);
  }

  /** Score et temps pendant la partie. `run` nul : rien à montrer. */
  tick(run: Run | null): void {
    this.ticker.hidden = !run;
    if (!run) return;
    const text = `${points(run.score.total - run.score.time)} · ${clock(run.time)}`;
    if (text === this.shown) return;
    this.shown = text;
    this.ticker.replaceChildren(el('i', '', t.short), el('b', '', text));
  }
}
