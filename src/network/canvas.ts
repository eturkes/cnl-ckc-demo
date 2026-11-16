// Tester-only reference adapter; discarded at harvest. Defect variants change FAULT alone.
import cytoscape from 'cytoscape';
import type { Core } from 'cytoscape';

import type { NetworkScene } from './asset.js';
import { frameFocus } from './focus.js';
import { ANCHORS, frameFull, METRICS } from './geometry.js';

const FAULT: string = 'none';
export type NetworkCanvasView =
  | { kind: 'full'; scene: NetworkScene }
  | {
      kind: 'focus';
      scene: NetworkScene;
      subject: string | null;
      nodes: [string, number, number][];
      lines: string[];
    };
export interface NetworkCanvas {
  show(view: NetworkCanvasView): void;
  destroy(): void;
}

export const mountNetworkCanvas = (
  container: HTMLElement,
  onSelect: (id: string) => void,
): NetworkCanvas => {
  const tokens = getComputedStyle(container);
  const token = (name: string) => {
    const value = tokens.getPropertyValue(name).trim();
    if (!value) throw new Error(`missing ${name}`);
    return value;
  };
  const text = token('--text');
  const muted = token('--text-muted');
  const outline = token('--surface-sunken');
  const edge = token('--graph-edge');
  let cy: Core | undefined;
  let current: NetworkCanvasView | undefined;
  let built: NetworkScene | undefined;
  const anchor = (id: string) => ANCHORS.some((a) => a === id);
  const sync = () => {
    if (!cy || !current) return;
    const c = cy;
    const view = current;
    const z = c.zoom();
    const divisor = FAULT === 'sizes' ? 1 : z;
    const nodes = new Set(
      view.kind === 'full'
        ? view.scene.layout.nodes.map((n) => n.id)
        : view.nodes.map(([id]) => id),
    );
    const lines = new Set(
      view.kind === 'full' ? view.scene.network.lines.map((l) => l.id) : view.lines,
    );
    c.batch(() => {
      for (const n of view.scene.layout.nodes) {
        const node = c.getElementById(n.id);
        const visible = nodes.has(n.id);
        const reveal =
          view.kind === 'focus' ||
          FAULT === 'always' ||
          (FAULT === 'strict' ? n.reveal < z : n.reveal <= z);
        const diameter = anchor(n.id) ? METRICS.anchorDot : METRICS.dot;
        node.style({
          display: visible ? 'element' : 'none',
          width: diameter / divisor,
          height: diameter / divisor,
          label: reveal ? n.label.join('\n') : '',
          'font-family': METRICS.font.family,
          'font-weight': METRICS.font.weight,
          'font-size': METRICS.font.size / divisor,
          'line-height': METRICS.font.lineHeight,
          'text-outline-width': METRICS.outline / divisor,
          'text-margin-y':
            (METRICS.radius + METRICS.labelGap + METRICS.outline - diameter / 2) / divisor,
        });
      }
      for (const block of view.scene.layout.blocks) {
        const n = view.scene.layout.nodes.find((n) => n.id === block.id);
        if (!n) throw new Error('missing subject');
        const shown = view.kind === 'focus' && view.subject === block.id;
        const label = block.readings.flat();
        c.getElementById(`block:${block.id}`).style({
          display: shown ? 'element' : 'none',
          label: (FAULT === 'cap' ? label.slice(0, 2) : label).join('\n'),
          'font-family': METRICS.font.family,
          'font-weight': METRICS.font.weight,
          'font-size': METRICS.font.size / divisor,
          'line-height': METRICS.font.lineHeight,
          'text-outline-width': METRICS.outline / divisor,
          'text-margin-y':
            (METRICS.radius +
              METRICS.labelGap +
              n.H +
              (FAULT === 'gap' ? 0 : METRICS.labelGap) +
              METRICS.outline) /
            divisor,
        });
      }
      for (const l of view.scene.network.lines)
        c.getElementById(l.id).style({
          display: lines.has(l.id) ? 'element' : 'none',
          width: METRICS.lineWidth / divisor,
        });
    });
  };
  const show = (view: NetworkCanvasView) => {
    current = view;
    if (built !== view.scene) {
      cy?.destroy();
      built = view.scene;
      const elements: cytoscape.ElementDefinition[] = view.scene.network.concepts.map((n) => ({
        data: { id: n.id },
        style: {
          'background-color': token(
            tokens.getPropertyValue(`--concept-${n.class}`).trim() !== ''
              ? `--concept-${n.class}`
              : '--concept-other',
          ),
        },
      }));
      elements.push(...view.scene.network.lines.map((l) => ({ data: { ...l } })));
      elements.push(
        ...view.scene.layout.blocks.map((b) => ({
          data: { id: `block:${b.id}` },
          classes: 'block',
        })),
      );
      cy = cytoscape({
        container,
        elements,
        layout: { name: 'preset' },
        autoungrabify: true,
        autounselectify: true,
        boxSelectionEnabled: false,
        style: [
          {
            selector: 'node',
            style: {
              'text-halign': 'center',
              'text-valign': 'bottom',
              'text-wrap': 'wrap',
              'text-max-width': '1000000000px',
              color: text,
              'text-outline-color': outline,
              'border-width': 0,
              'min-zoomed-font-size': 0,
            },
          },
          {
            selector: 'node.block',
            style: { width: 0, height: 0, 'background-opacity': 0, color: muted },
          },
          { selector: 'edge', style: { 'line-color': edge, 'curve-style': 'straight' } },
        ],
      });
      cy.on('zoom', sync);
      cy.on('tap', 'node', (event) => {
        const id = (event.target as cytoscape.NodeSingular).id();
        if (!id.startsWith('block:')) onSelect(id);
      });
    }
    const c = cy;
    if (!c) throw new Error('no renderer');
    c.minZoom(1e-9);
    c.maxZoom(1);
    const sizes = new Map(view.scene.layout.nodes.map((n) => [n.id, n]));
    const focus =
      view.kind === 'focus'
        ? { subject: view.subject, nodes: view.nodes.map(([id, x, y]) => ({ id, x, y })) }
        : null;
    const points = focus?.nodes ?? view.scene.layout.nodes;
    c.batch(() => {
      for (const n of points) {
        c.getElementById(n.id).position(n);
        const b = c.getElementById(`block:${n.id}`);
        if (b.length) b.position(n);
      }
    });
    const canvas = { width: container.clientWidth, height: container.clientHeight };
    const frame = focus
      ? frameFocus(
          focus,
          sizes,
          view.scene.layout.blocks.find((b) => b.id === focus.subject) ?? null,
          canvas,
        )
      : frameFull(view.scene.layout, canvas);
    c.zoom(frame.zoom);
    c.pan(frame.pan);
    c.minZoom(frame.zoom);
    c.maxZoom(view.kind === 'full' ? 1 : 1);
    sync();
  };
  const observer = new ResizeObserver(() => {
    if (current) {
      cy?.resize();
      show(current);
    }
  });
  observer.observe(container);
  return {
    show,
    destroy: () => {
      observer.disconnect();
      cy?.destroy();
    },
  };
};
