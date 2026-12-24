import * as exact from './exact';
import type { Keystone, PassivesDef } from '../data/schemas';
import type { Mod } from './items';

export type NodeKind = 'start' | 'small' | 'notable' | 'keystone';
export interface PassiveNode {
  id: string;
  kind: NodeKind;
  x: number; y: number;
  sector: string;
  mods: Mod[];
  /** Identifiant de texte : classe, notable ou nœud clé. */
  name: string | null;
  keystone: Keystone | null;
  links: string[];
}
export type PassiveTree = ReadonlyMap<string, PassiveNode>;

const TURN = Math.PI * 2;

/**
 * Construit l'arbre commun : trois anneaux reliés par des rayons, des amas de nœuds
 * autour, et les nœuds clés tout au bord. Les données ne décrivent que le contenu des secteurs.
 */
export function buildTree(def: PassivesDef): PassiveTree {
  const nodes = new Map<string, PassiveNode>();
  const add = (id: string, kind: NodeKind, angle: number, radius: number, sector: string, mods: Mod[], name: string | null = null, keystone: Keystone | null = null): PassiveNode => {
    const node: PassiveNode = { id, kind, x: exact.cos(angle) * radius, y: exact.sin(angle) * radius, sector, mods, name, keystone, links: [] };
    nodes.set(id, node);
    return node;
  };
  const link = (a: PassiveNode, b: PassiveNode) => { a.links.push(b.id); b.links.push(a.id); };
  const count = def.sectors.length;
  const wedge = TURN / count;
  const nearest = (ring: PassiveNode[], angle: number) => ring.reduce((best, n) => {
    const off = (m: PassiveNode) => 1 - exact.cos(exact.atan2(m.y, m.x) - angle);
    return off(n) < off(best) ? n : best;
  });

  const rings = [4, 6, 8].map((perSector, r) => {
    const ring: PassiveNode[] = [];
    def.sectors.forEach((s, k) => {
      for (let i = 0; i < perSector; i++) {
        const angle = wedge * (k + (i + 0.5) / perSector - 0.5);
        // Un notable à mi-chemin récompense les premiers niveaux.
        if (r === 1 && i === 2) ring.push(add(s.notable.id, 'notable', angle, 360, s.id, s.notable.mods, s.notable.id));
        else ring.push(add(`${s.id}-${r}-${i}`, 'small', angle, [200, 360, 540][r]!, s.id, [s.small[(i + r) % s.small.length]!]));
      }
    });
    ring.forEach((n, i) => link(n, ring[(i + 1) % ring.length]!));
    return ring;
  });

  def.sectors.forEach((s, k) => {
    for (const side of [-1, 1]) {
      const angle = wedge * (k + side * 0.22);
      for (const r of [0, 1]) {
        const spoke = add(`${s.id}-rayon-${r}-${side}`, 'small', angle, [280, 450][r]!, s.id, [s.small[(r + (side > 0 ? 1 : 0)) % s.small.length]!]);
        link(spoke, nearest(rings[r]!, angle));
        link(spoke, nearest(rings[r + 1]!, angle));
      }
    }
    s.clusters.forEach((c, i) => {
      const angle = wedge * (k + [-0.25, 0.25, 0][i]!);
      const small = (n: number, da: number, radius: number) => add(`${c.id}-${n}`, 'small', angle + da, radius, s.id, [c.small]);
      const entry = small(0, 0, 620), left = small(1, -0.09, 690), right = small(2, 0.09, 690), top = small(3, 0, 740);
      const notable = add(c.id, 'notable', angle, 810, s.id, c.mods, c.id);
      link(entry, nearest(rings[2]!, angle));
      link(entry, left); link(entry, right); link(left, top); link(right, top); link(top, notable);
      if (c.keystone) link(notable, add(c.keystone, 'keystone', angle, 910, s.id, [], c.keystone, c.keystone));
    });
  });
  for (const [cls, sector] of Object.entries(def.starts)) {
    const k = def.sectors.findIndex((s) => s.id === sector);
    const start = add(`depart-${cls}`, 'start', wedge * k, 100, sector, [], cls);
    link(start, rings[0]![k * 4 + 1]!);
    link(start, rings[0]![k * 4 + 2]!);
  }
  return nodes;
}

/** Vrai si tous les nœuds pris se rejoignent depuis le départ de la classe. */
export function connected(tree: PassiveTree, start: string, taken: ReadonlySet<string>): boolean {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    for (const id of tree.get(queue.pop()!)!.links) {
      if (!taken.has(id) || seen.has(id)) continue;
      seen.add(id);
      queue.push(id);
    }
  }
  return [...taken].every((id) => seen.has(id));
}
