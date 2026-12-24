import type { SkillDef, SupportDef } from '../data/schemas';
import type { Shares } from './elements';

/** Compétence telle qu'elle est jouée, gemmes de soutien et statistiques comprises. */
export interface ActiveSkill {
  def: SkillDef;
  leech: number;
  echo: number;
  deathBlast: number;
  multi: number;
  bounces: number;
  rupture: number;
  /** Part des dégâts ajoutée par les gemmes dans chaque élément. */
  elements: Shares;
}

/** Applique les gemmes et les bonus généraux (zone, recharge) à une compétence. */
export function applySupports(base: SkillDef, supports: readonly SupportDef[], area = 0, haste = 0, thrift = 0): ActiveSkill {
  // Chaque gemme multiplie à son tour : deux défauts ne s'annulent pas.
  const factor = (k: 'damage' | 'area' | 'speed' | 'cooldown' | 'mana' | 'fury' | 'furyGain' | 'rupture') => supports.reduce((a, s) => a * (1 + (s[k] ?? 0)), 1);
  const sum = (k: 'leech' | 'echo' | 'deathBlast' | 'bounces' | 'cold' | 'lightning' | 'poison') => supports.reduce((a, s) => a + (s[k] ?? 0), 0);
  const damage = factor('damage'), size = factor('area') * (1 + area), slow = 1 / factor('speed'), rupture = factor('rupture'), fury = factor('furyGain');
  const hit = <T extends { damage: number; fury: number; stagger: number }>(h: T): T => ({ ...h, damage: h.damage * damage, fury: h.fury * fury, stagger: h.stagger * (1 + (rupture - 1) * 0.5) });
  const swing = <T extends { damage: number; fury: number; stagger: number; range: number; windup: number; active: number; recover: number }>(s: T): T =>
    ({ ...hit(s), range: s.range * size, windup: s.windup * slow, active: s.active * slow, recover: s.recover * slow });
  const common = { mana: Math.round(base.mana * factor('mana') * (1 - thrift)), furyCost: Math.round(base.furyCost * factor('fury')), cooldown: (base.cooldown * factor('cooldown')) / (1 + haste) };
  let def: SkillDef;
  switch (base.kind) {
    case 'combo': def = { ...base, ...common, steps: base.steps.map(swing) }; break;
    case 'strike': def = { ...base, ...common, swing: swing(base.swing), ...(base.damagePerFury ? { damagePerFury: base.damagePerFury * damage } : {}) }; break;
    case 'dash': def = { ...base, ...common, width: base.width * size, hit: hit(base.hit) }; break;
    case 'spin': def = { ...base, ...common, furyPerSecond: base.furyPerSecond * factor('fury'), tick: base.tick * slow, range: base.range * size, hit: hit(base.hit) }; break;
    case 'wave': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'shout': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, furyGain: base.furyGain * fury, hit: hit(base.hit) }; break;
    case 'shot': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'trap': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'vault': def = { ...base, ...common, furyGain: base.furyGain * fury, hit: hit(base.hit) }; break;
    case 'storm': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, tick: base.tick * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'rune': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'summon': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, tick: base.tick * slow, hit: hit(base.hit) }; break;
    case 'blot': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, damagePerFury: base.damagePerFury * damage, hit: hit(base.hit) }; break;
    case 'scythe': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'grasp': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, width: base.width * size, hit: hit(base.hit) }; break;
    case 'fade': def = { ...base, ...common, furyGain: base.furyGain * fury, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'orbit': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, tick: base.tick * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'reap': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'shell': def = { ...base, ...common, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'whistle': def = { ...base, ...common, windup: base.windup * slow, recover: base.recover * slow, radius: base.radius * size, hit: hit(base.hit) }; break;
    case 'leap': def = { ...base, ...common, radius: base.radius * size, hit: hit(base.hit) }; break;
  }
  return { elements: { cold: sum('cold'), lightning: sum('lightning'), poison: sum('poison') }, def, leech: sum('leech'), echo: sum('echo'), deathBlast: sum('deathBlast'), bounces: sum('bounces'), multi: Math.max(1, ...supports.map((s) => s.multi ?? 1)), rupture };
}
