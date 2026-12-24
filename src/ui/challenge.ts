import { type Challenge, challengeOf, mondayOf, type Run, type Score, TRIAL, weekOf } from '../core/challenge';
import { DATA } from '../data';
import { idleSprite } from '../dragon';
import { type Bindings, SKILL_ACTIONS } from '../game/bindings';
import { type Board, cleanName, goodName, type Ladder, NAME, type Refusal, type Row } from '../game/ladder';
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
  readonly ladder: Ladder;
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
  private view: 'brief' | 'pause' | 'result' | 'ladder' = 'brief';
  /** Écran d'où l'on a ouvert le classement. */
  private from: () => void = () => {};
  /** Dernière partie finie, et ce que le serveur en a dit. */
  private sent: { run: Run; board: Board | null; why: Refusal | null; busy: boolean } | null = null;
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
    if (this.view === 'ladder') { this.from(); return; }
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
    row.append(this.button('go', best ? t.again : t.go, () => this.host.launch(), 'menuStart'), ...this.toLadder(c.week, () => this.brief(Date.now())), this.button('back', T.bindings.back, () => this.back(), null));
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
    if (this.sent?.run !== run) this.sent = { run, board: null, why: null, busy: false };
    const s = run.score, won = run.state === 'won', best = this.host.records.of(run.challenge.week)!, table = el('table');
    const line = (label: string, detail: string, key: keyof Score) => { const r = el('tr'); r.append(el('th', '', label), el('td', '', detail), el('td', 'n', points(s[key]))); table.append(r); };
    line(t.lines.kills, String(run.kills), 'kills');
    line(t.lines.elites, String(run.elites), 'elites');
    line(bossText(run.challenge.boss).short, won ? t.beaten : `${Math.round((s.boss / TRIAL.boss) * 100)}\u00a0%`, 'boss');
    line(t.lines.dodges, run.dodges > TRIAL.dodges ? fill(t.capped, { n: run.dodges, max: TRIAL.dodges }) : String(run.dodges), 'dodges');
    line(t.lines.time, won ? clock(run.time) : t.noTime, 'time');
    const row = el('div', 'trial-buttons');
    row.append(this.button('again', t.again, () => this.host.launch(), 'menuStart'), ...this.toLadder(run.challenge.week, () => this.result(run, record)), this.button('leave', t.menu, () => this.host.leave()));
    this.open('result', el('h1', won ? '' : 'lost', won ? t.won : t.lost), el('p', 'trial-total', points(s.total)), el('p', record ? 'trial-record' : 'trial-best', record ? t.record : fill(t.best, { score: points(best.score), time: clock(best.seconds), n: best.tries })), table, this.entry(run), row);
  }

  private toLadder(week: number, from: () => void): HTMLElement[] {
    return this.host.ladder.open ? [this.button('ladder', t.ladder.open, () => { this.from = from; void this.ladder(week); })] : [];
  }

  private placed(b: Board): string {
    return fill(t.ladder.rank, { n: b.me!.rank, total: points(b.total) });
  }

  /** Champ de pseudo et son bouton. Un nom est proposé : à la manette, on ne peut pas écrire. */
  private naming(id: string, label: string, act: (name: string) => void): HTMLElement {
    const form = el('div', 'trial-name'), input = el('input'), names = t.ladder.names;
    input.type = 'text';
    input.maxLength = NAME.max;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', t.ladder.name);
    input.value = this.host.ladder.name || `${names[Math.floor(Math.random() * names.length)]} ${1000 + Math.floor(Math.random() * 9000)}`;
    const go = this.button(id, label, () => act(cleanName(input.value)));
    form.append(input, go);
    return form;
  }

  /** Sous le score : demande de pseudo, envoi, ou place obtenue. */
  private entry(run: Run): HTMLElement {
    const box = el('div', 'trial-entry'), { ladder } = this.host, s = this.sent!, l = t.ladder;
    if (!ladder.open || run.score.total <= 0) return box;
    const redraw = () => {
      if (this.sent !== s) return;
      const typing = document.activeElement !== null && box.contains(document.activeElement);
      box.replaceChildren(...lines());
      if (typing || !document.activeElement || document.activeElement === document.body) point(this.root, this.root.querySelector<HTMLElement>('[data-trial=again]'));
    };
    const send = (name: string) => {
      if (s.busy) return;
      if (!goodName(name)) { s.why = 'name'; redraw(); return; }
      s.busy = true;
      s.why = null;
      redraw();
      void ladder.send(run, name).then((r) => {
        s.busy = false;
        if (r.ok) s.board = r.value; else s.why = r.why;
        redraw();
      });
    };
    const lines = (): HTMLElement[] => {
      if (s.busy) return [el('p', 'trial-best', l.checking)];
      if (s.board?.me) return [el('p', 'trial-record', s.board.me.score === run.score.total ? fill(l.placed, { rank: this.placed(s.board) }) : fill(l.kept, { rank: this.placed(s.board), score: points(s.board.me.score) }))];
      const out: HTMLElement[] = s.why ? [el('p', 'trial-why', l.refusals[s.why])] : [];
      if (!ladder.name || s.why === 'name' || s.why === 'taken') return [...out, el('p', '', l.ask), this.naming('send', l.send, send), el('p', 'trial-past', `${l.auto} ${l.keep}`)];
      if (s.why === 'net' || s.why === 'busy') out.push(this.button('send', l.retry, () => send(ladder.name)));
      return out;
    };
    box.append(...lines());
    // Un joueur déjà inscrit n'a rien à faire : le serveur garde son meilleur score.
    if (ladder.name && !s.board && !s.why && !s.busy) queueMicrotask(() => send(ladder.name));
    return box;
  }

  /** Les cent premiers de la semaine, et la place du joueur s'il est plus loin. */
  private async ladder(week: number, note = ''): Promise<void> {
    const l = t.ladder, { ladder } = this.host, list = el('div', 'trial-board'), about = el('p', 'trial-week', l.loading), row = el('div', 'trial-buttons'), name = el('div', 'trial-entry');
    if (note) name.append(el('p', 'trial-record', note));
    row.append(this.button('back', l.back, () => this.back(), null));
    this.open('ladder', el('h1', '', l.title), about, list, name, row);
    const r = await ladder.board(week);
    if (this.view !== 'ladder' || !list.isConnected) return;
    if (!r.ok) { about.textContent = l.refusals[r.why]; return; }
    const { top, total, me } = r.value;
    about.textContent = total ? fill(l.count, { n: total }) : l.empty;
    if (total) {
      const table = el('table'), line = (e: Row) => {
        const tr = el('tr', e.me ? 'me' : ''), who = el('th', '', e.name);
        if (e.me) who.append(el('small', '', l.you));
        tr.append(el('td', 'rank', String(e.rank)), who, el('td', '', e.won ? clock(e.seconds) : '—'), el('td', 'n', points(e.score)));
        table.append(tr);
      };
      top.forEach(line);
      if (me && me.rank > top.length) line(me);
      list.append(table);
      list.querySelector('.me')?.scrollIntoView({ block: 'center' });
    }
    if (me) row.prepend(this.button('rename', l.rename, () => {
      const ask = (why: Refusal | null) => {
        name.replaceChildren(...(why ? [el('p', 'trial-why', l.refusals[why])] : []), this.naming('save', l.save, (to) => {
          if (!goodName(to)) { ask('name'); return; }
          void ladder.rename(to).then((a) => { if (!name.isConnected) return; if (a.ok) void this.ladder(week, l.renamed); else ask(a.why); });
        }));
        point(this.root, name.querySelector('input'));
      };
      ask(null);
    }));
  }

  /** Haut et bas font défiler le classement. Vrai si la liste a bougé. */
  scroll(dy: number): boolean {
    const list = this.view === 'ladder' && this.isOpen && dy ? this.root.querySelector('.trial-board') : null, at = list?.scrollTop;
    list?.scrollBy({ top: dy * 90 });
    return !!list && list.scrollTop !== at;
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
