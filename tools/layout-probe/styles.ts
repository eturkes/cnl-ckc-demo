// k3st Y1–Y4 on the forced 2D route (`.agent/contracts/k3st.md` `## layout:check`, `g4.md` `### Line styles`) from the
// classified ink (`bundles.ts`): each drawn path matched one to one to a line of its direction whose kind's pattern
// (Y1), strike (Y2) and look (Y3) it paints; the lit lines after every other and before the dots (Y3); ink on a slot
// of the unfiltered fan named by Y4; every label halo stroked solid (Y1). Pure, CSS px.
import { atLength, dashRuns, dotCentres, pointAt } from '../layout-budget/styles.mjs';
import {
  candidatesOf,
  classify,
  goldBars,
  pairKey,
  RUN_TOL,
  type Bundle,
  type Candidate,
  type Classified,
  type Disk,
  type PathInk,
  type LineIn,
  type Point,
  type Poly,
  type Rect,
  type Sub,
} from './bundles.js';
import type { Call } from './observe.js';

type Req = (ok: boolean, rule: string, detail: string) => void;
type Rule = 'Y1' | 'Y2' | 'Y3';
interface Fault {
  rule: Rule;
  why: string;
}
const HIGHLIGHT_WIDTH = 2.5;
const LINE_WIDTH = 1.5;
const fmt = (n: number) => n.toFixed(3);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether P's ink over [s0, s1] (half-width h) lies wholly off the canvas: the one reason a piece may be missing. */
export const offCanvas = (cand: Candidate, s0: number, s1: number, h: number, screen: Rect) => {
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
  const reach = h + 1;
  for (let i = 0; i <= n; i++) {
    const q = pointAt(cand.p, atLength(cand.p, s0 + ((s1 - s0) * i) / n));
    if (
      q.x >= screen.left - reach &&
      q.x <= screen.right + reach &&
      q.y >= screen.top - reach &&
      q.y <= screen.bottom + reach
    )
      return false;
  }
  return true;
};

/** The ink a path paints along P: merged butt-or-capped runs, and its points (disks, capped zero-length dashes). */
export const inkOf = (b: Bundle) => {
  const runs: { s0: number; s1: number; cap: string }[] = [];
  for (const i of [...b.ink]
    .filter((i) => i.cap !== 'disk' && i.s1 > i.s0)
    .sort((u, v) => u.s0 - v.s0)) {
    const last = runs.at(-1);
    if (last && last.cap === i.cap && i.s0 <= last.s1 + RUN_TOL) last.s1 = Math.max(last.s1, i.s1);
    else runs.push({ s0: i.s0, s1: i.s1, cap: i.cap });
  }
  const points = b.ink
    .filter((i) => i.cap === 'disk' || i.s1 <= i.s0)
    .map((i) => ({ s: i.s0, r: i.r, cap: i.cap === 'disk' ? 'round' : i.cap }));
  return { runs, points };
};

/**
 * Y1: the first way a path's ink departs from its kind's pattern on P. `shared` = the pool's pieces this centreline
 * holds alike with another (collinear lines), each read as this one would; a piece the pattern lacks may come from
 * there: `needs` names the ones taken, `loose` those off the canvas, which may stay undrawn.
 */
export const patternFault = (
  b: Bundle,
  kind: string,
  w: number,
  screen: Rect,
  shared: readonly (readonly PathInk[])[] = [],
): { why: string | null; needs: number[][]; loose?: number[][] } => {
  const { runs, points } = inkOf(b);
  const L = b.cand.length;
  const h = w / 2;
  /** Each piece this path takes from the shared ones: the shared pieces that would serve, allocated at grading. */
  const needs: number[][] = [];
  const loose: number[][] = [];
  const found = (opts: number[], s0: number, s1: number) => {
    (offCanvas(b.cand, s0, s1, h, screen) ? loose : needs).push(opts);
  };
  const take = (s0: number, s1: number, ok: (i: PathInk) => boolean) => {
    const opts = shared.flatMap((ink, j) => (ink.length > 0 && ink.every(ok) ? [j] : []));
    if (opts.length) found(opts, s0, s1);
    return opts.length > 0;
  };
  const held = () => (loose.length ? { needs, loose } : { needs });
  const capped = runs.find((r) => r.cap !== 'butt');
  if (kind === 'implementation' || kind === 'recommendation') {
    if (points.length)
      return {
        why: `a ${points[0]?.cap ?? ''} dot at s = ${fmt(points[0]?.s ?? NaN)} on a ${kind} line`,
        ...held(),
      };
    if (capped) return { why: `a run ends in ${capped.cap} caps (${kind}: butt)`, ...held() };
  }
  if (kind === 'implementation') {
    const gold = dashRuns(b.cand.p, 1);
    const left = [...runs];
    for (const g of gold) {
      const i = left.findIndex(
        (r) => Math.abs(r.s0 - g.s0) <= RUN_TOL && Math.abs(r.s1 - g.s1) <= RUN_TOL,
      );
      if (i >= 0) left.splice(i, 1);
      else if (
        !take(
          g.s0,
          g.s1,
          (x) =>
            x.cap === 'butt' &&
            Math.abs(x.s0 - g.s0) <= RUN_TOL &&
            Math.abs(x.s1 - g.s1) <= RUN_TOL,
        ) &&
        !offCanvas(b.cand, g.s0, g.s1, h, screen)
      )
        return {
          why: `run [${fmt(g.s0)}, ${fmt(g.s1)}] of ${String(gold.length)} unpainted (painted ${runs
            .slice(0, 3)
            .map((r) => `[${fmt(r.s0)}, ${fmt(r.s1)}]`)
            .join(' ')}${runs.length > 3 ? ' …' : ''})`,
          ...held(),
        };
    }
    const extra = left[0];
    if (extra)
      return { why: `painted [${fmt(extra.s0)}, ${fmt(extra.s1)}] off 10k + [0, 6]`, ...held() };
    return { why: null, ...held() };
  }
  if (kind === 'recommendation') {
    let at = 0;
    const all = [...runs];
    for (const [j, ink] of shared.entries())
      if (ink.every((x) => x.cap === 'butt' && x.s1 > x.s0)) {
        found([j], ink[0]?.s0 ?? NaN, ink.at(-1)?.s1 ?? NaN);
        all.push(...ink.map((x) => ({ s0: x.s0, s1: x.s1, cap: x.cap })));
      }
    all.sort((u, v) => u.s0 - v.s0);
    for (const r of [...all, { s0: L, s1: L }]) {
      if (r.s0 > at + RUN_TOL && !offCanvas(b.cand, at, r.s0, h, screen))
        return {
          why: `unpainted [${fmt(at)}, ${fmt(r.s0)}] of a solid line [0, ${fmt(L)}]`,
          ...held(),
        };
      at = Math.max(at, r.s1);
    }
    return { why: null, ...held() };
  }
  if (kind === 'supporting') {
    const run = runs[0];
    if (run)
      return {
        why: `painted a ${run.cap} run [${fmt(run.s0)}, ${fmt(run.s1)}] where dots belong`,
        ...held(),
      };
    const square = points.find((p) => p.cap !== 'round');
    if (square) return { why: `a ${square.cap}-capped dot at s = ${fmt(square.s)}`, ...held() };
    const gold = dotCentres(b.cand.p, 1);
    const left = [...points];
    for (const g of gold) {
      const i = left.findIndex((p) => Math.abs(p.s - g.s) <= RUN_TOL);
      const found = left[i];
      if (found) {
        if (Math.abs(found.r - h) > RUN_TOL / 10)
          return {
            why: `dot radius ${fmt(found.r)} at s = ${fmt(g.s)}, expected ${fmt(h)}`,
            ...held(),
          };
        left.splice(i, 1);
      } else if (
        !take(
          g.s,
          g.s,
          (x) =>
            (x.cap === 'disk' || x.cap === 'round') &&
            x.s1 <= x.s0 &&
            Math.abs(x.s0 - g.s) <= RUN_TOL &&
            Math.abs(x.r - h) <= RUN_TOL / 10,
        ) &&
        !offCanvas(b.cand, g.s, g.s, h, screen)
      )
        return {
          why: `dot ${String(Math.round(g.s / 4))} at s = ${fmt(g.s)} unpainted`,
          ...held(),
        };
    }
    const extra = left[0];
    if (extra) return { why: `a dot at s = ${fmt(extra.s)} off 4k`, ...held() };
    return { why: null, ...held() };
  }
  return { why: `unknown line kind ${kind}`, ...held() };
};

/** Y2: the two bars on a superseded line, none on any other. */
export const strikeFault = (b: Bundle, superseded: boolean, w: number): string | null => {
  if (!superseded) return b.bars.length ? 'a strike on a line that is not superseded' : null;
  const gold = goldBars(b.cand, w);
  const left = [...gold];
  /** Filled pieces (a quad, or two triangles of one) per gold bar: their corners must cover its four. */
  const covered = new Map<(typeof gold)[number], Point[]>();
  for (const bar of b.bars.filter((x) => x.corners)) {
    const g = gold.find((g) =>
      (bar.corners ?? []).every((c) => g.corners.some((d: Point) => dist(c, d) <= RUN_TOL)),
    );
    if (!g)
      return `a filled strike piece off ±60° to P at its middle (${JSON.stringify(bar.corners)})`;
    covered.set(g, [...(covered.get(g) ?? []), ...(bar.corners ?? [])]);
  }
  for (const [g, corners] of covered) {
    if (!g.corners.every((d: Point) => corners.some((c) => dist(c, d) <= RUN_TOL)))
      return 'a filled strike bar covers part of its quad';
    left.splice(left.indexOf(g), 1);
  }
  for (const bar of b.bars.filter((x) => x.ink)) {
    if (bar.ink) {
      const [one, ...rest] = bar.ink;
      if (!one || rest.length || one.cap !== 'butt' || one.from > RUN_TOL || one.to < 8 - RUN_TOL)
        return `a strike bar paints ${bar.ink.map((i) => `[${fmt(i.from)}, ${fmt(i.to)}] ${i.cap}`).join(' ') || 'nothing'} of its 8 px (one butt run)`;
      if (Math.abs(bar.width - w) > 1e-6)
        return `a strike bar ${fmt(bar.width)} px wide, expected ${fmt(w)}`;
    }
    const i = left.findIndex(
      (g) =>
        (dist(bar.a, g.a) <= RUN_TOL && dist(bar.b, g.b) <= RUN_TOL) ||
        (dist(bar.a, g.b) <= RUN_TOL && dist(bar.b, g.a) <= RUN_TOL),
    );
    if (i < 0)
      return `a strike bar off ±60° to P at its middle (${JSON.stringify(bar.a)} → ${JSON.stringify(bar.b)})`;
    left.splice(i, 1);
  }
  return left.length ? `${String(left.length)} of 2 strike bars missing` : null;
};

/** Y3: a lit line in the highlight colour at 2.5 px, every other in the edge colour at 1.5 px. */
export const lookFault = (
  b: Bundle,
  lit: boolean,
  colours: Record<string, string>,
): string | null => {
  const colour = colours[lit ? '--graph-highlight' : '--graph-edge'];
  const w = lit ? HIGHLIGHT_WIDTH : LINE_WIDTH;
  const pieces = [...b.ink, ...b.bars, ...b.heads];
  const off = pieces.find((p) => p.colour !== colour);
  if (off) return `drawn in ${off.colour}, expected ${String(colour)} (${lit ? 'lit' : 'unlit'})`;
  const wide = [
    ...b.ink.map((i) => i.width),
    ...b.bars.filter((x) => x.ink).map((x) => x.width),
  ].find((x) => Math.abs(x - w) > 1e-6);
  return wide === undefined
    ? null
    : `${fmt(wide)} px wide, expected ${fmt(w)} (${lit ? 'lit' : 'unlit'})`;
};

const RANK: Record<Rule, number> = { Y1: 0, Y2: 1, Y3: 2 };

export const gradeStyles = (input: {
  classified: Classified;
  lines: readonly LineIn[];
  hidden: readonly LineIn[];
  lit: ReadonlySet<string>;
  points: ReadonlyMap<string, Point>;
  rimOf: (id: string) => number;
  screen: Rect;
  colours: Record<string, string>;
  texts: readonly Call[];
  firstDot: number;
  req: Req;
}): { explained: Set<unknown>; matched: Map<Bundle, LineIn> } => {
  const { classified, lines, lit, screen, colours, req } = input;
  const pool = classified.pool;
  /** Every clause a path breaks against a line (pattern Y1, strike Y2, look Y3); none = it paints that line. */
  const fault = (
    b: Bundle,
    l: LineIn,
  ): { faults: Fault[]; needs: number[][]; loose: number[][] } => {
    const isLit = lit.has(l.id);
    const w = isLit ? HIGHLIGHT_WIDTH : LINE_WIDTH;
    const here = pool.flatMap((item, k) => {
      const ink = item.inks.get(b.cand.key);
      return ink ? [{ k, ink }] : [];
    });
    const pattern = patternFault(
      b,
      l.kind ?? 'recommendation',
      w,
      screen,
      here.map((x) => x.ink),
    );
    const faults: Fault[] = [];
    if (pattern.why) faults.push({ rule: 'Y1', why: pattern.why });
    const strike = strikeFault(b, l.superseded ?? false, w);
    if (strike) faults.push({ rule: 'Y2', why: strike });
    const look = lookFault(b, isLit, colours);
    if (look) faults.push({ rule: 'Y3', why: look });
    const items = (all: number[][]) => all.map((opts) => opts.map((j) => here[j]?.k ?? -1));
    return { faults, needs: items(pattern.needs), loose: items(pattern.loose ?? []) };
  };
  // One to one per direction: a path takes a line whose kind, strike and look it paints (augmenting paths).
  const byDirection = new Map<string, { bundles: Bundle[]; lines: LineIn[] }>();
  const slot = (s: string, t: string) => {
    const k = `${s}\0${t}`;
    let d = byDirection.get(k);
    if (!d) byDirection.set(k, (d = { bundles: [], lines: [] }));
    return d;
  };
  for (const l of lines) slot(l.source, l.target).lines.push(l);
  for (const b of classified.bundles.values()) slot(b.cand.source, b.cand.target).bundles.push(b);
  // A line whose every visible piece lies on a collinear neighbour's, its head off the canvas, founded no path: it
  // shows through the pool alone, or not at all.
  const pooled = new Map<string, Bundle>();
  for (const cand of pool.flatMap((item) => item.cands ?? []))
    if (!classified.bundles.has(cand.key) && !pooled.has(cand.key)) {
      const b: Bundle = { cand, ink: [], bars: [], heads: [], order: Infinity };
      pooled.set(cand.key, b);
      slot(cand.source, cand.target).bundles.push(b);
    }
  const matched = new Map<Bundle, LineIn>();
  const needs: { opts: number[]; line: LineIn }[] = [];
  const loose: typeof needs = [];
  for (const { bundles, lines: ls } of byDirection.values()) {
    if (!bundles.length || !ls.length) continue;
    const faults = bundles.map((b) => ls.map((l) => fault(b, l)));
    const owner = new Map<number, number>();
    const tryAssign = (i: number, seen: Set<number>): boolean => {
      for (const [j] of ls.entries()) {
        if (seen.has(j) || (faults[i]?.[j]?.faults.length ?? 1) > 0) continue;
        seen.add(j);
        const prior = owner.get(j);
        if (prior === undefined || tryAssign(prior, seen)) {
          owner.set(j, i);
          return true;
        }
      }
      return false;
    };
    for (const [i] of bundles.entries()) tryAssign(i, new Set());
    for (const [j, i] of owner) {
      const b = bundles[i] as Bundle;
      const l = ls[j] as LineIn;
      matched.set(b, l);
      for (const opts of faults[i]?.[j]?.needs ?? []) needs.push({ opts, line: l });
      for (const opts of faults[i]?.[j]?.loose ?? []) loose.push({ opts, line: l });
    }
    const taken = new Set(owner.values());
    for (const [i, b] of bundles.entries()) {
      if (taken.has(i) || pooled.get(b.cand.key) === b) continue;
      // The nearest free line: the fewest broken clauses, each reported under its own row.
      const row = faults[i] ?? [];
      const free = [...ls.keys()].filter((j) => !owner.has(j));
      const best = free.sort(
        (u, v) =>
          (row[u]?.faults.length ?? 9) - (row[v]?.faults.length ?? 9) ||
          RANK[row[v]?.faults[0]?.rule ?? 'Y1'] - RANK[row[u]?.faults[0]?.rule ?? 'Y1'],
      )[0];
      const l = best === undefined ? undefined : ls[best];
      const found = best === undefined ? undefined : row[best];
      if (l && found?.faults.length)
        for (const f of found.faults)
          req(
            false,
            f.rule,
            `${l.id} ${l.kind ?? 'recommendation'}${l.superseded ? ' superseded' : ''}${lit.has(l.id) ? ' lit' : ''} (${b.cand.source} → ${b.cand.target}): ${f.why}`,
          );
      else
        req(
          false,
          'Y1',
          `${b.cand.source} → ${b.cand.target}: a drawn path beyond the lines of its direction`,
        );
    }
  }
  // Each shared piece serves one need (augmenting paths): a need on the canvas left unserved lacks its piece, one off it
  // takes what is left.
  const owner = new Map<number, number>();
  const wants = [...needs, ...loose];
  const serve = (n: number, seen: Set<number>): boolean => {
    for (const k of wants[n]?.opts ?? []) {
      if (seen.has(k)) continue;
      seen.add(k);
      const prior = owner.get(k);
      if (prior === undefined || serve(prior, seen)) {
        owner.set(k, n);
        return true;
      }
    }
    return false;
  };
  for (const [n, { line }] of needs.entries())
    if (!serve(n, new Set()))
      req(
        false,
        'Y1',
        `${line.id}: a piece of a stretch it shares with a collinear line is drawn once for both`,
      );
  for (const [n] of loose.entries()) serve(needs.length + n, new Set());
  const spare = pool.findIndex((_, k) => !owner.has(k));
  if (spare >= 0)
    req(
      false,
      'Y1',
      `ink on several collinear lines' common stretch belongs to no line's pattern (${[...(pool[spare]?.inks.keys() ?? [])].map((k) => k.replaceAll('\0', ' ')).join(' | ')})`,
    );
  // Y3 order: every unlit line, then every lit one, then the concept dots.
  const orders = (b: Bundle) => [...b.ink, ...b.bars, ...b.heads].map((p) => p.order);
  let lastUnlit = -Infinity;
  let firstLit = Infinity;
  let lastLine = -Infinity;
  for (const [b, l] of matched) {
    const o = orders(b);
    if (lit.has(l.id)) firstLit = Math.min(firstLit, ...o);
    else lastUnlit = Math.max(lastUnlit, ...o);
    lastLine = Math.max(lastLine, ...o);
  }
  req(lastUnlit < firstLit, 'Y3', 'a lit line draws before an unlit one');
  req(lastLine < input.firstDot, 'Y3', 'a line draws after the concept dots');
  // Y1 halo: a label halo strokes solid whatever the lines left in the dash state.
  for (const t of input.texts)
    if (t.state.dash.some((d) => d > 0))
      req(
        false,
        'Y1',
        `halo ${JSON.stringify(t.args[0])} stroked under dash [${t.state.dash.join(', ')}]`,
      );
  // Y4: ink on a centreline only the unfiltered fan holds = a hidden kind drawn, or the fan not re-spread.
  const explained = new Set<unknown>();
  if (input.hidden.length && classified.stray.length) {
    const full = candidatesOf([...lines, ...input.hidden], input.points, input.rimOf);
    const strays = classified.stray;
    const again = classify(
      {
        subs: strays.filter((s) => 'state' in s.piece).map((s) => s.piece as Sub),
        polys: strays.filter((s) => 'v' in s.piece).map((s) => s.piece as Poly),
        disks: strays
          .filter((s) => !('state' in s.piece) && !('v' in s.piece))
          .map((s) => s.piece as Disk),
      },
      full,
    );
    const hiddenDirections = new Set(input.hidden.map((l) => `${l.source}\0${l.target}`));
    const back = new Map(strays.map((s) => [s.piece, s]));
    for (const b of again.bundles.values()) {
      const name = pairKey(b.cand.source, b.cand.target).replace('\0', '/');
      req(
        false,
        'Y4',
        hiddenDirections.has(`${b.cand.source}\0${b.cand.target}`)
          ? `${name}: ink on the unfiltered fan's slot ${fmt(b.cand.o)} (a switched-off kind drawn, or its slot kept)`
          : `${name}: ink on the unfiltered fan's slot ${fmt(b.cand.o)} (the fan not re-spread over the drawn lines)`,
      );
    }
    const left = new Set<unknown>([...again.stray.map((s) => s.piece)]);
    for (const s of strays) if (!left.has(s.piece) && back.has(s.piece)) explained.add(s.piece);
  }
  return { explained, matched };
};
