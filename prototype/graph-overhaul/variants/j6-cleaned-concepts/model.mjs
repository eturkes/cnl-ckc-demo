// Fold referents, never rules. Loops attach complete advice to a concept, not a self-relation.
export function cleanedNetwork(g) {
  const bare = new Set(['patient', 'benefit', 'risk']);
  const clean = (id) => id.replace(/-example$/u, '');
  const text = (id) => id.replaceAll('-', ' ');
  const nodes = new Map();
  const sourceNodes = new Map(g.network.nodes.map(n => [n.id, n]));
  const add = (original, rule) => {
    const id = clean(original);
    const before = sourceNodes.get(original);
    const node = nodes.get(id) ?? { id, label: text(id), roles: [], rules: [] };
    for (const role of before.roles) if (!node.roles.includes(role)) node.roles.push(role);
    if (!node.rules.includes(rule)) node.rules.push(rule);
    nodes.set(id, node);
    return id;
  };
  const edges = g.network.edges.map(e => {
    const sourceBare = bare.has(e.source), targetBare = bare.has(e.target);
    if (sourceBare && targetBare) throw new Error(`No clinical endpoint for ${e.id}`);
    const source = add(sourceBare ? e.target : e.source, e.rule);
    const target = add(targetBare ? e.source : e.target, e.rule);
    const folded = sourceBare || targetBare;
    const example = e.source.endsWith('-example') || e.target.endsWith('-example');
    const originalReading = `${text(e.source)} — ${e.verb} — ${text(e.target)}`;
    return { ...e, source, target,
      verb: folded ? (sourceBare ? `For the patient: clinicians ${e.verb} ${text(e.target)}` : `${e.verb} ${text(e.target)}`) : e.verb,
      detail: [e.detail, example ? 'Example stated by the guideline.' : '', folded ? `Attached advice, not a self-relation. Original reading: ${originalReading}.` : ''].filter(Boolean).join(' '),
      folded,
    };
  });
  return { nodes: [...nodes.values()], edges };
}
