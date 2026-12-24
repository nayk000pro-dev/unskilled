import type { Task } from '../core/quests';
import { materialsText } from './items';
import { fill, T } from './index';

const t = T.village;
export type Folk = keyof typeof t.people;
export const person = (who: string) => t.people[who as Folk];

/** « Vaincre des navets · 12 / 40 » */
export function goalText(task: Pick<Task, 'goal' | 'what' | 'count' | 'region'>, n: number): string {
  const what = task.goal === 'find' ? t.finds[task.what as keyof typeof t.finds] : t.kinds[task.what as keyof typeof t.kinds];
  return `${fill(t.goals[task.goal === 'boss' && task.what ? 'named' : task.goal], { what: what ?? '' })}${task.region && task.goal !== 'boss' ? ` ${T.regions[task.region as keyof typeof T.regions].origin}` : ''} · ${n} / ${task.count}`;
}

export function rewardText(task: Task): string {
  return [materialsText(task.cost), fill(task.seeds > 1 ? t.quests.seeds : t.quests.seed, { n: task.seeds }), task.gem ? t.quests.gem : ''].filter(Boolean).join(', ');
}

/** Texte d'une réplique de `core/life.ts`. */
export function sayText(say: string): string {
  const [topic, a, b] = say.split('.') as [string, string, string?];
  if (topic === 'chat' && b !== undefined) return t.chats[Number(a)]![Number(b)]!;
  if (topic === 'line') return person(a).lines[Number(b)]!;
  if (topic === 'news') return t.news[a as keyof typeof t.news][Number(b)]!;
  if (topic === 'dog') return t.dogTalk[Number(a)]!;
  if (topic === 'pingu') return t.penguinTalk[Number(a)]!;
  if (topic === 'crab') return t.crabTalk[Number(a)]!;
  if (topic === 'pet') return t.chatTalk[Number(a)]!;
  return t[topic as 'hey' | 'poule' | 'poussin' | 'chat' | 'salut' | 'enfant' | 'musicien' | 'touche' | 'chien' | 'voleur' | 'alerte' | 'ronde' | 'soupe' | 'etoiles' | 'neige' | 'pingouin' | 'plage' | 'crabe'][Number(a)]!;
}
