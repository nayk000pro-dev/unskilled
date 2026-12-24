import type { Commands } from '../core/types';
import { SKILL_ACTIONS, type Bindings } from './bindings';

const SYSTEM = new Set(['F1', 'Escape', 'Enter']);

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  onKey: (code: string) => void = () => {};

  constructor(surface: HTMLElement, private readonly bindings: Bindings) {
    window.addEventListener('keydown', (e) => {
      // Seule la saisie d'un nombre garde le clavier : cases et curseurs du debug ne le bloquent pas.
      if (e.target instanceof HTMLInputElement && e.target.type === 'number') return;
      if (SYSTEM.has(e.code) || bindings.uses(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (!e.shiftKey && !e.altKey && !e.ctrlKey) bindings.learn(e.code, e.key);
        this.pressed.add(e.code);
        this.onKey(e.code);
      }
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      // Alt seul ouvrirait le menu du navigateur.
      if (bindings.uses(e.code)) e.preventDefault();
      this.down.delete(e.code);
    });
    window.addEventListener('mousemove', (e) => { this.mouseX = e.clientX; this.mouseY = e.clientY; });
    surface.addEventListener('mousedown', (e) => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const code = `Mouse${e.button}`;
      // Empêche le défilement automatique de la molette.
      if (e.button > 0) e.preventDefault();
      this.down.add(code);
      this.pressed.add(code);
    });
    window.addEventListener('mouseup', (e) => {
      const code = `Mouse${e.button}`;
      // Les boutons latéraux feraient quitter la page.
      if (e.button > 2 && bindings.uses(code)) e.preventDefault();
      this.down.delete(code);
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.reset());
  }

  reset(): void {
    this.down.clear();
    this.pressed.clear();
  }

  /** Commandes du pas courant. Les appuis brefs ne sont consommés qu'une fois. */
  read(aimX: number, aimY: number): Commands {
    const b = this.bindings;
    const tapped = (c: string) => this.pressed.has(c);
    const held = (c: string) => this.down.has(c) || tapped(c);
    // Directions relatives à l'écran, converties dans le plan à plat.
    const sx = Number(held(b.get('right'))) - Number(held(b.get('left')));
    const sy = Number(held(b.get('down'))) - Number(held(b.get('up')));
    const cmd: Commands = {
      moveX: sy + sx,
      moveY: sy - sx,
      aimX,
      aimY,
      attack: held(b.get('attack')),
      slots: SKILL_ACTIONS.slice(1).map((a) => held(b.get(a))),
      roll: tapped(b.get('roll')),
      jump: tapped(b.get('jump')),
      mount: tapped(b.get('mount')),
      lifeFlask: tapped(b.get('lifeFlask')),
      manaFlask: tapped(b.get('manaFlask')),
    };
    this.pressed.clear();
    return cmd;
  }
}
