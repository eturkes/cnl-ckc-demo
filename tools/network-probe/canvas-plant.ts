// The lane's planted defects at the page's adapter seam (`firing.md` `network:check`): `?plant=<name>` wraps the shipped
// adapter with one, and without a name the page mounts it as it is.

import { mountNetworkCanvas as mount } from '../../src/network/canvas.ts';

export type { NetworkCanvas } from '../../src/network/canvas.ts';

type View = Parameters<ReturnType<typeof mount>['show']>[0];
type Scene = View['scene'];

const plant = new URLSearchParams(location.search).get('plant');

/** Two shown labels traded: every place right, two names wrong. */
const swapped = (scene: Scene): Scene => {
  const [a, b] = ['opioid-therapy', 'acute-pain'].map((id) =>
    scene.layout.nodes.find((n) => n.id === id),
  );
  if (a === undefined || b === undefined) throw new Error('mislabel: no such concepts');
  const nodes = scene.layout.nodes.map((n) =>
    n === a ? { ...n, label: b.label } : n === b ? { ...n, label: a.label } : n,
  );
  return { ...scene, layout: { ...scene.layout, nodes } };
};
/** Every loop in force: a superseded reading loses its strike. */
const inForce = (scene: Scene): Scene => ({
  ...scene,
  network: {
    ...scene.network,
    loops: scene.network.loops.map((loop) => ({ ...loop, superseded: false })),
  },
});
const SCENES: Readonly<Record<string, (scene: Scene) => Scene>> = {
  mislabel: swapped,
  unstruck: inForce,
};

export const mountNetworkCanvas: typeof mount = (container, onSelect, options) => {
  const inner = mount(container, plant === 'deaf' ? () => undefined : onSelect, options);
  if (plant === 'dead-wheel')
    container.addEventListener(
      'wheel',
      (event) => {
        event.stopImmediatePropagation();
      },
      { capture: true },
    );
  if (plant === 'cancel-tap')
    container.addEventListener(
      'pointercancel',
      (event) => {
        event.stopImmediatePropagation();
        const { pointerId, clientX, clientY } = event;
        event.target?.dispatchEvent(
          new PointerEvent('pointerup', { pointerId, clientX, clientY, bubbles: true }),
        );
      },
      { capture: true },
    );
  const scenes = new WeakMap<Scene, Scene>();
  const seen = (view: View): View => {
    const change = plant === null ? undefined : SCENES[plant];
    if (change === undefined) return view;
    let scene = scenes.get(view.scene);
    if (scene === undefined) scenes.set(view.scene, (scene = change(view.scene)));
    return { ...view, scene };
  };
  let last: View | null = null;
  return {
    ...inner,
    show(view) {
      last = seen(view);
      inner.show(last);
    },
    highlight(lines) {
      if (plant !== 'dark') inner.highlight(lines);
    },
    kinds(on) {
      if (plant === 'all-kinds') return;
      inner.kinds(on);
      if (plant === 'refit' && last !== null) inner.show(last);
    },
    destroy() {
      if (plant !== 'leak') inner.destroy();
    },
  };
};
