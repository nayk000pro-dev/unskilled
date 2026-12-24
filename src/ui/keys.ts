import { type Bindings, SKILL_ACTIONS } from '../game/bindings';

/** Remplace les {touches} d'un texte par des dessins de touches, avec les réglages du joueur. */
export function withKeys(text: string, b: Bindings): (string | HTMLElement)[] {
  const keys: Record<string, string> = {
    move: b.moveLabel(), attack: b.label('attack'), roll: b.label('roll'), jump: b.label('jump'), mount: b.label('mount'), mounts: b.label('mounts'), skill2: b.label('skill2'), others: SKILL_ACTIONS.slice(2).map((a) => b.label(a)).join(' '),
    f1: b.label('lifeFlask'), f2: b.label('manaFlask'), inventory: b.label('inventory'), passives: b.label('passives'), powers: b.label('powers'), skills: b.label('skills'), map: b.label('map'), craft: b.label('craft'),
  };
  return text.split(/(\{\w+\})/).map((part) => {
    if (!part.startsWith('{')) return part;
    const key = document.createElement('kbd');
    key.textContent = keys[part.slice(1, -1)] ?? '';
    return key;
  });
}
