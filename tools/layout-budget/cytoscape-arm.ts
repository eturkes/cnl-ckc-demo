// The clinical network's renderer adapter: the one module that draws with Cytoscape (`focus.ts`
// runs fcose headless). Every size on screen stays fixed (model size = screen size / zoom), every
// position comes from the build-time layout or a focus view, and a label shows once the zoom
// reaches its reveal. Contract `.agent/contracts/g4.md` `## Canvas adapter`; rendered output is
// graded by `pnpm layout:check` alone.

import cytoscape from 'cytoscape';

import type { LayoutAsset, LayoutBlock, NetworkScene } from './asset.ts';
import { frameFocus } from './focus.ts';
import {
  ANCHORS,
  METRICS,
  frameFull,
  type Canvas,
  type Frame,
  type LaidOutNode,
  type Size,
} from './geometry.ts';

export type { NetworkScene } from './asset.ts';

export type NetworkCanvasView =
  | { readonly kind: 'full'; readonly scene: NetworkScene }
  | {
      readonly kind: 'focus';
      readonly scene: NetworkScene;
      readonly subject: string | null;
      /** `[id, x, y]` at zoom 1: a `layout.focus` entry, or `layoutFocus`'s view for a trace. */
      readonly nodes: readonly (readonly [string, number, number])[];
      /** The line ids the view draws. */
      readonly lines: readonly string[];
    };

export interface NetworkCanvas {
  show(view: NetworkCanvasView): void;
  destroy(): void;
}

const { font, outline, dot, anchorDot, radius, labelGap, lineWidth, maxZoom } = METRICS;

/** The canvas font as `document.fonts` names it: nothing is measured before this face loads. */
export const NETWORK_FONT = `${String(font.weight)} ${String(font.size)}px "${font.family}"`;

const PALETTE = [
  '--text',
  '--text-muted',
  '--surface-sunken',
  '--graph-edge',
  '--concept-other',
] as const;

const tokenOf = (computed: CSSStyleDeclaration, token: string, missing: string[]): string => {
  const value = computed.getPropertyValue(token).trim();
  if (value === '') missing.push(token);
  return value;
};

/** Every colour comes from a token, read at mount; a missing token fails the mount by name. */
const paletteOf = (container: HTMLElement, scene: NetworkScene) => {
  const computed = getComputedStyle(container);
  const missing: string[] = [];
  const base = Object.fromEntries(PALETTE.map((t) => [t, tokenOf(computed, t, missing)])) as Record<
    (typeof PALETTE)[number],
    string
  >;
  const fills = new Map(
    scene.network.classes.map((c) => [
      c.id,
      c.filled ? tokenOf(computed, `--concept-${c.id}`, missing) : base['--concept-other'],
    ]),
  );
  if (missing.length > 0) throw new Error(`network palette is undefined: ${missing.join(', ')}`);
  return { base, fills };
};

/** The block node's own body: one invisible screen px, so its label hangs from the concept's point. */
const BLOCK_DOT = 1;
/** Never re-wrap: the asset's lines are the wrap (HarfBuzz over the shipped face). */
const NO_WRAP = '1000000px';

/**
 * Screen px from a node's point down to its label's text top. Cytoscape hangs a bottom label from
 * the node body's bottom edge and draws its outline around the text, so the outline's top lands at
 * `R + labelGap` below the point, as the model box says.
 */
const labelMargin = (dotSize: number): number => radius + labelGap + outline - dotSize / 2;

const elementsOf = (
  scene: NetworkScene,
  { base, fills }: ReturnType<typeof paletteOf>,
): cytoscape.ElementDefinition[] => {
  const classOf = new Map(scene.network.concepts.map((c) => [c.id, c.class]));
  const sizes = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  const anchors = new Set<string>(ANCHORS);
  return [
    ...scene.layout.nodes.map((n) => {
      const size = anchors.has(n.id) ? anchorDot : dot;
      return {
        group: 'nodes' as const,
        data: {
          id: n.id,
          text: n.label.join('\n'),
          dot: size,
          margin: labelMargin(size),
          // An unfilled class and the codebook's no-class state share the grey.
          fill: fills.get(classOf.get(n.id) ?? '') ?? base['--concept-other'],
        },
        position: { x: n.x, y: n.y },
        classes: 'concept',
      };
    }),
    ...scene.layout.blocks.map((b: LayoutBlock) => {
      const owner = sizes.get(b.id);
      return {
        group: 'nodes' as const,
        data: {
          id: `block:${b.id}`,
          owner: b.id,
          text: b.readings.flatMap((r) => r).join('\n'),
          dot: BLOCK_DOT,
          margin: labelMargin(BLOCK_DOT) + (owner?.H ?? 0) + labelGap,
          fill: 'transparent',
        },
        position: { x: owner?.x ?? 0, y: owner?.y ?? 0 },
        classes: 'block away',
      };
    }),
    ...scene.network.lines.map((l) => ({
      group: 'edges' as const,
      data: { id: l.id, source: l.source, target: l.target, kind: l.kind },
      classes: 'line',
    })),
  ];
};

const stylesheet = (
  palette: ReturnType<typeof paletteOf>['base'],
  zoom: () => number,
): cytoscape.StylesheetJson =>
  [
    {
      selector: 'node',
      style: {
        shape: 'ellipse',
        'background-color': 'data(fill)',
        'border-width': 0,
        width: (e: cytoscape.NodeSingular) => (e.data('dot') as number) / zoom(),
        height: (e: cytoscape.NodeSingular) => (e.data('dot') as number) / zoom(),
        label: '',
        color: palette['--text'],
        'font-family': font.family,
        'font-weight': font.weight,
        'font-size': () => font.size / zoom(),
        'line-height': font.lineHeight,
        'text-outline-color': palette['--surface-sunken'],
        'text-outline-width': () => outline / zoom(),
        'text-outline-opacity': 1,
        'text-wrap': 'wrap',
        'text-max-width': NO_WRAP,
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': (e: cytoscape.NodeSingular) => (e.data('margin') as number) / zoom(),
        // A shown label is part of its concept's tap target: a 10 px dot alone is too small to hit.
        'text-events': 'yes',
      },
    },
    { selector: 'node.shown', style: { label: 'data(text)' } },
    {
      selector: 'node.block',
      style: {
        label: 'data(text)',
        color: palette['--text-muted'],
        'background-opacity': 0,
        events: 'no',
      },
    },
    {
      selector: 'edge',
      style: {
        width: () => lineWidth / zoom(),
        'line-color': palette['--graph-edge'],
        'target-arrow-color': palette['--graph-edge'],
        'target-arrow-shape': 'triangle',
        // Bezier keeps parallel lines between one pair apart; `straight` draws them as one stroke.
        'curve-style': 'bezier',
        events: 'no',
      },
    },
    { selector: '.away', style: { display: 'none' } },
  ] as cytoscape.StylesheetJson;

interface SceneIndex {
  readonly scene: NetworkScene;
  /** Concepts by reveal ascending: the labels shown at zoom `z` are a prefix. */
  readonly byReveal: readonly { readonly id: string; readonly reveal: number }[];
  readonly framed: { readonly nodes: readonly LaidOutNode[] };
  readonly sizes: ReadonlyMap<string, Size>;
  readonly blocks: ReadonlyMap<string, Size>;
}

const indexOf = (scene: NetworkScene): SceneIndex => {
  const layout: LayoutAsset = scene.layout;
  const anchors = new Set<string>(ANCHORS);
  return {
    scene,
    framed: { nodes: layout.nodes.map((n) => ({ ...n, anchor: anchors.has(n.id) })) },
    byReveal: layout.nodes
      .map((n) => ({ id: n.id, reveal: n.reveal }))
      .sort((a, b) => a.reveal - b.reveal || (a.id < b.id ? -1 : 1)),
    sizes: new Map(layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }])),
    blocks: new Map(layout.blocks.map((b) => [b.id, { W: b.W, H: b.H }])),
  };
};

/** How many of `byReveal` show at `zoom`: the first index whose reveal exceeds it. */
const shownCount = (byReveal: SceneIndex['byReveal'], zoom: number): number => {
  let low = 0;
  let high = byReveal.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if ((byReveal[mid] as { reveal: number }).reveal <= zoom) low = mid + 1;
    else high = mid;
  }
  return low;
};

export const mountNetworkCanvas = (
  container: HTMLElement,
  onSelect: (conceptId: string) => void,
): NetworkCanvas => {
  let cy: cytoscape.Core | null = null;
  let index: SceneIndex | null = null;
  let view: NetworkCanvasView | null = null;
  /** Labels shown by the reveal rule: the first `shown` entries of `index.byReveal`. */
  let shown = 0;
  let zoomNow = 1;
  let fontReady = typeof document === 'undefined' || document.fonts.check(NETWORK_FONT);
  let destroyed = false;
  const observer = new ResizeObserver(() => {
    if (cy === null || view === null) return;
    cy.resize();
    frame(view);
  });

  const canvas = (): Canvas => ({ width: container.clientWidth, height: container.clientHeight });

  /** The reveal rule at the current zoom: toggle only the labels whose reveal lies between. */
  const reveal = (core: cytoscape.Core, at: SceneIndex) => {
    const next = shownCount(at.byReveal, zoomNow);
    if (next === shown) return;
    const [from, to, add] = next > shown ? [shown, next, true] : [next, shown, false];
    core.batch(() => {
      for (let i = from; i < to; i++) {
        const node = core.getElementById((at.byReveal[i] as { id: string }).id);
        if (add) node.addClass('shown');
        else node.removeClass('shown');
      }
    });
    shown = next;
  };

  const onZoom = () => {
    if (cy === null || index === null) return;
    zoomNow = cy.zoom();
    if (view?.kind === 'full') reveal(cy, index);
    cy.style().update();
  };

  const build = (scene: NetworkScene): cytoscape.Core => {
    const palette = paletteOf(container, scene);
    const core = cytoscape({
      container,
      elements: elementsOf(scene, palette),
      style: stylesheet(palette.base, () => zoomNow),
      layout: { name: 'preset' },
      boxSelectionEnabled: false,
      autoungrabify: true,
      autounselectify: true,
      minZoom: 1e-3,
      maxZoom,
    });
    core.on('zoom', onZoom);
    core.on('tap', 'node.concept', (event) => {
      onSelect((event.target as cytoscape.NodeSingular).id());
    });
    observer.observe(container);
    return core;
  };

  const frame = (current: NetworkCanvasView) => {
    if (cy === null || index === null) return;
    let target: Frame;
    if (current.kind === 'full') {
      target = frameFull(index.framed, canvas());
      cy.minZoom(target.zoom);
      cy.maxZoom(maxZoom);
    } else {
      const nodes = current.nodes.map(([id, x, y]) => ({ id, x, y }));
      const block = current.subject === null ? null : (index.blocks.get(current.subject) ?? null);
      target = frameFocus({ subject: current.subject, nodes }, index.sizes, block, canvas());
      cy.minZoom(1);
      cy.maxZoom(1);
    }
    cy.viewport({ zoom: target.zoom, pan: { ...target.pan } });
    // `viewport` emits no zoom event when the zoom is unchanged; the sizes must still match it.
    onZoom();
  };

  const apply = (next: NetworkCanvasView) => {
    if (cy === null || index?.scene !== next.scene) {
      cy?.destroy();
      index = indexOf(next.scene);
      shown = 0;
      cy = build(next.scene);
    }
    const core = cy;
    view = next;
    core.batch(() => {
      const nodes = core.nodes();
      const lines = core.edges();
      if (next.kind === 'full') {
        for (const n of next.scene.layout.nodes)
          core.getElementById(n.id).position({ x: n.x, y: n.y });
        nodes.filter('.concept').removeClass('away');
        nodes.filter('.block').addClass('away');
        lines.removeClass('away');
        nodes.removeClass('shown');
      } else {
        const members = new Set(next.nodes.map(([id]) => id));
        const drawn = new Set(next.lines);
        for (const [id, x, y] of next.nodes) core.getElementById(id).position({ x, y });
        for (const node of nodes) {
          const id = node.id();
          const own = node.hasClass('block')
            ? node.data('owner') === next.subject
            : members.has(id);
          if (own) node.removeClass('away');
          else node.addClass('away');
          if (node.hasClass('block') && own)
            node.position(core.getElementById(id.slice(6)).position());
        }
        for (const line of lines) {
          if (drawn.has(line.id())) line.removeClass('away');
          else line.addClass('away');
        }
        nodes.filter('.concept').removeClass('shown');
        for (const id of members) core.getElementById(id).addClass('shown');
      }
    });
    // Every `shown` class was cleared above: the frame's zoom handler re-applies the reveal rule.
    shown = 0;
    frame(next);
  };

  if (!fontReady) {
    void document.fonts.load(NETWORK_FONT).then(() => {
      fontReady = true;
      if (!destroyed && view !== null) apply(view);
    });
  }

  return {
    show(next) {
      if (destroyed) return;
      view = next;
      // Cytoscape caches every label's measured size by its text and font: a label measured in a
      // fallback face stays wrong after the face loads, so nothing is built before it loads.
      if (fontReady) apply(next);
    },
    destroy() {
      destroyed = true;
      observer.disconnect();
      cy?.destroy();
      cy = null;
    },
  };
};
