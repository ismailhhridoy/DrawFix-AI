/**
 * Clause cross-reference graph. A clause that says "see Table 4.3.6" is linked to the
 * chunk that holds Table 4.3.6, so retrieval can pull in both.
 */
export interface GraphNode {
  id: string;
  /** Clause label, e.g. "Sec 1.13.5.2, 1.13.5.4". */
  clause: string;
  text: string;
}

const REFERENCE = /\b(?:Sec(?:tion)?s?\.?|Table|Clause)\s+(\d+(?:\.\d+)+)/gi;
const NUMBER = /\d+(?:\.\d+)+/g;

export function buildClauseGraph(nodes: GraphNode[]): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  const own = (num: string, id: string) => owners.set(num, [...(owners.get(num) ?? []), id]);

  for (const n of nodes) {
    for (const num of n.clause.match(NUMBER) ?? []) own(num, n.id);
    // A chunk that starts a table owns that table number.
    for (const m of n.text.matchAll(/^[ \t]*Table[ \t]+(\d+(?:\.\d+)+)/gim)) own(m[1], n.id);
  }

  const graph = new Map<string, string[]>();
  for (const n of nodes) {
    const links = new Set<string>();
    for (const m of n.text.matchAll(REFERENCE)) {
      for (const id of owners.get(m[1]) ?? []) if (id !== n.id) links.add(id);
    }
    graph.set(n.id, [...links]);
  }
  return graph;
}

/** Chunks referenced by the hits, in hit order, without repeating a hit. */
export function linkedIds(graph: Map<string, string[]>, hitIds: string[], limit = 2): string[] {
  const seen = new Set(hitIds);
  const out: string[] = [];
  for (const id of hitIds) {
    for (const next of graph.get(id) ?? []) {
      if (out.length >= limit) return out;
      if (!seen.has(next)) {
        seen.add(next);
        out.push(next);
      }
    }
  }
  return out;
}
