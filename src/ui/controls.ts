import { ACTIONS, type Action, type Bindings } from '../game/bindings';
import { T } from '../i18n';

/** Écran de reconfiguration des touches, ouvert depuis le menu de départ ou de pause. */
export class ControlsMenu {
  readonly root = document.createElement('div');
  private readonly status = document.createElement('p');
  private readonly buttons = new Map<Action, HTMLButtonElement>();
  private waiting: Action | null = null;

  constructor(parent: HTMLElement, private readonly bindings: Bindings) {
    const t = T.bindings;
    this.root.className = 'overlay controls-menu';
    this.root.hidden = true;
    const title = document.createElement('h1');
    title.textContent = t.title;
    const list = document.createElement('div');
    list.className = 'keys';
    for (const action of ACTIONS) {
      const name = document.createElement('span');
      name.textContent = t.actions[action];
      const button = this.button('', () => this.listen(action));
      button.dataset.action = action;
      this.buttons.set(action, button);
      list.append(name, button);
    }
    this.status.className = 'tip';
    const row = document.createElement('div');
    row.className = 'row';
    row.append(
      this.button(t.reset, () => { this.stop(t.hint); this.bindings.reset(); }),
      this.button(t.back, () => this.close()),
    );
    this.root.append(title, list, this.status, row);
    parent.append(this.root);
    bindings.onChange(() => this.refresh());
    // En capture : la touche choisie ne doit déclencher ni le jeu ni un bouton.
    window.addEventListener('keydown', (e) => {
      if (!this.waiting) return;
      this.swallow(e);
      if (e.repeat) return;
      if (e.code === 'Escape') this.stop(t.hint);
      else {
        if (!e.shiftKey && !e.altKey && !e.ctrlKey) bindings.learn(e.code, e.key);
        this.choose(e.code);
      }
    }, true);
    window.addEventListener('mousedown', (e) => {
      if (!this.waiting) return;
      this.swallow(e);
      this.choose(`Mouse${e.button}`);
      // Le clic qui suit cet appui ne doit pas activer le bouton survolé.
      const types = ['mouseup', 'click', 'auxclick', 'contextmenu'];
      const block = (c: Event) => {
        this.swallow(c);
        if (c.type !== 'mouseup') return;
        setTimeout(() => {
          for (const type of types) window.removeEventListener(type, block, true);
        });
      };
      for (const type of types) window.addEventListener(type, block, true);
    }, true);
    window.addEventListener('blur', () => this.waiting && this.stop(t.hint));
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Une touche est attendue : les menus ne doivent pas la prendre. */
  get listening(): boolean {
    return this.waiting !== null;
  }

  cancel(): void {
    this.stop(T.bindings.hint);
  }

  open(): void {
    this.root.hidden = false;
    this.stop(T.bindings.hint);
  }

  close(): void {
    this.stop('');
    this.root.hidden = true;
  }

  private button(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', () => { b.blur(); onClick(); });
    return b;
  }

  private listen(action: Action): void {
    this.waiting = action;
    this.status.textContent = T.bindings.press;
    this.refresh();
  }

  private choose(code: string): void {
    const action = this.waiting!;
    if (this.bindings.assign(action, code)) this.stop(T.bindings.hint);
    else this.status.textContent = T.bindings.reserved;
  }

  private stop(message: string): void {
    this.waiting = null;
    this.status.textContent = message;
    this.refresh();
  }

  private swallow(e: Event): void {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  private refresh(): void {
    for (const [action, b] of this.buttons) {
      b.textContent = action === this.waiting ? '...' : this.bindings.label(action);
      b.classList.toggle('waiting', action === this.waiting);
    }
  }
}
