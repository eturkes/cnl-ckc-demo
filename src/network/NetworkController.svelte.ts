// The network page's state (.agent/contracts/g5.md P1–P12): the two assets, the open view, the
// document kinds switched on, the trace and its layout. The model (model.ts) decides what a view
// holds; this class decides when.

import { SvelteSet } from 'svelte/reactivity';

import type { DocumentKind, NetworkScene } from './asset.ts';
import type { NetworkCanvasView } from './canvas.ts';
import type { Light } from './light.ts';
import {
  ALL_KINDS,
  DOCUMENT_KINDS,
  PAINS,
  canvasOf,
  drawsLine,
  focusInputOf,
  indexNetwork,
  readLayout,
  readNetwork,
  sceneOf,
  sizesOf,
  viewOf,
  type NetworkIndex,
  type NetworkView,
  type PainId,
  type ViewSpec,
} from './model.ts';

/** One source of a settled answer with its live proof, as the page hands it over (gi-interfaces.md). */
export interface NetworkTrace {
  readonly question: string;
  /** The document the proof rests on: an answer can rest on several, each with its own proof. */
  readonly source: string;
  /** The proof's clause lines. */
  readonly lines: readonly number[];
  readonly evaluationDate: string | null;
}

export type NetworkLoad =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly message: string }
  | { readonly status: 'ready'; readonly index: NetworkIndex };

type DrawingLoad =
  | { readonly status: 'loading' | 'mismatch' }
  | { readonly status: 'unavailable'; readonly message: string }
  | { readonly status: 'ready'; readonly scene: NetworkScene };

type LaidOut = readonly (readonly [string, number, number])[];
/** A trace's own layout; `none` = nothing asked yet, or nothing to place. */
type Arrangement =
  | { readonly status: 'none' | 'pending' }
  | { readonly status: 'failed'; readonly message: string }
  | { readonly status: 'ready'; readonly nodes: LaidOut };

/** What stands over the canvas when it shows no view. */
export type NetworkNotice =
  | { readonly kind: 'loading' | 'mismatch' | 'nothing' | 'arranging' }
  | { readonly kind: 'unavailable' | 'failed'; readonly message: string };

export interface NetworkSources {
  readonly network: string;
  readonly layout: string;
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
const isPain = (id: string): id is PainId => (PAINS as readonly string[]).includes(id);

const read = async (url: string, signal: AbortSignal): Promise<unknown> => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
  return (await response.json()) as unknown;
};

const sameSpec = (a: ViewSpec, b: ViewSpec): boolean => {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'pain':
      return b.kind === 'pain' && a.pain === b.pain;
    case 'concept':
      return b.kind === 'concept' && a.concept === b.concept;
    case 'rule':
      return b.kind === 'rule' && a.sentence === b.sentence;
    case 'trace':
      return b.kind === 'trace' && a.lines === b.lines;
    default:
      return true;
  }
};

export class NetworkController implements Light {
  network = $state.raw<NetworkLoad>({ status: 'loading' });
  spec = $state.raw<ViewSpec>({ kind: 'full' });
  trace = $state.raw<NetworkTrace | null>(null);
  /** The document kinds switched on. */
  readonly kinds = new SvelteSet<DocumentKind>(DOCUMENT_KINDS);

  #drawing = $state.raw<DrawingLoad>({ status: 'loading' });
  #arranged = $state.raw<Arrangement>({ status: 'none' });
  #drawFailure = $state.raw<string | null>(null);
  /** R2: the relation under the pointer, and the one holding focus. */
  #pointed = $state.raw<string | null>(null);
  #held = $state.raw<string | null>(null);
  /** The pain view last opened: where an emptied trace view returns. */
  #pain: PainId = 'acute-pain';
  /** A trace request made before the asset was ready. */
  #wanted = false;
  #run = 0;
  #layoutLoad: Promise<unknown> | undefined;
  readonly #abort = new AbortController();
  readonly #sources: NetworkSources;

  readonly index = $derived(this.network.status === 'ready' ? this.network.index : null);
  readonly scene = $derived(this.#drawing.status === 'ready' ? this.#drawing.scene : null);
  readonly view = $derived.by((): NetworkView | null => {
    // A view without a row of some kind never asks the set about it: its size is the dependency.
    void this.kinds.size;
    return this.index === null ? null : viewOf(this.index, this.spec, this.kinds);
  });
  /** P12: what the adapter shows, or null when this view draws nothing. */
  readonly canvasView = $derived.by((): NetworkCanvasView | null => {
    const { scene, spec } = this;
    if (scene === null) return null;
    // The full view draws the scene whatever the kinds: a chip must not reset its camera.
    if (spec.kind === 'full') return { kind: 'full', scene };
    const { view } = this;
    if (view === null) return null;
    if (spec.kind !== 'trace') return canvasOf(spec, view, scene);
    const arranged = this.#arranged;
    return canvasOf(spec, view, scene, arranged.status === 'ready' ? arranged.nodes : null);
  });
  /** R1: the kinds the adapter draws on the full view, in their one order. */
  readonly drawnKinds = $derived(DOCUMENT_KINDS.filter((kind) => this.kinds.has(kind)));
  /** R2: the line the canvas lights: the pointer's relation, else the focused one, while the canvas draws it. */
  readonly lit = $derived.by((): string | null => {
    const relation = this.#pointed ?? this.#held;
    const view = this.canvasView;
    if (relation === null || view === null || this.#drawFailure !== null) return null;
    return drawsLine(view, relation) ? relation : null;
  });
  readonly notice = $derived.by((): NetworkNotice | null => {
    const drawing = this.#drawing;
    if (this.spec.kind === 'boundaries') return null;
    if (drawing.status === 'loading' || drawing.status === 'mismatch')
      return { kind: drawing.status };
    if (drawing.status === 'unavailable') return { kind: 'unavailable', message: drawing.message };
    if (this.#drawFailure !== null) return { kind: 'failed', message: this.#drawFailure };
    if (this.canvasView !== null) return null;
    const arranged = this.#arranged;
    if (this.spec.kind === 'trace' && arranged.status === 'pending') return { kind: 'arranging' };
    if (this.spec.kind === 'trace' && arranged.status === 'failed')
      return { kind: 'failed', message: arranged.message };
    return { kind: 'nothing' };
  });

  constructor(sources: NetworkSources) {
    this.#sources = sources;
  }

  /** P1: both assets, each fetched once; the layout again only after it failed. */
  async load(): Promise<void> {
    const { signal } = this.#abort;
    this.network = { status: 'loading' };
    const layout = (this.#layoutLoad ??= read(this.#sources.layout, signal));
    // Awaited below, so a layout that fails while the network still loads is no unhandled
    // rejection; a failed fetch is forgotten, so a later load asks again.
    layout.catch(() => {
      if (this.#layoutLoad === layout) this.#layoutLoad = undefined;
    });
    let index: NetworkIndex;
    try {
      index = indexNetwork(readNetwork(await read(this.#sources.network, signal)));
    } catch (error) {
      if (!signal.aborted) this.network = { status: 'failed', message: messageOf(error) };
      return;
    }
    if (signal.aborted) return;
    this.network = { status: 'ready', index };
    this.#enter(index);
    try {
      const scene = sceneOf(index.asset, readLayout(await layout));
      if (signal.aborted) return;
      this.#drawing = scene === null ? { status: 'mismatch' } : { status: 'ready', scene };
    } catch (error) {
      if (!signal.aborted) this.#drawing = { status: 'unavailable', message: messageOf(error) };
      return;
    }
    void this.#arrange();
  }

  /** P3: the first view — a trace already asked for, else acute pain. */
  #enter(index: NetworkIndex): void {
    if (this.#wanted && this.trace !== null) this.spec = { kind: 'trace', lines: this.trace.lines };
    else if (index.concepts.has(this.#pain)) this.spec = { kind: 'pain', pain: this.#pain };
    this.#wanted = false;
  }

  /** Opens a view the asset holds; any other view changes nothing. */
  open(spec: ViewSpec): void {
    const { index } = this;
    if (index === null) return;
    const known =
      spec.kind === 'pain'
        ? index.concepts.has(spec.pain)
        : spec.kind === 'concept'
          ? index.concepts.has(spec.concept)
          : spec.kind === 'rule'
            ? index.sentences.has(spec.sentence)
            : spec.kind !== 'trace' || this.trace !== null;
    if (!known) return;
    if (spec.kind === 'pain') this.#pain = spec.pain;
    if (sameSpec(spec, this.spec)) return;
    this.#unlight();
    this.spec = spec;
    this.#drawFailure = null;
    void this.#arrange();
  }

  /** P8: a concept by id — a pain type's view is its pain view; an unknown id changes nothing. */
  select(id: string): void {
    this.open(isPain(id) ? { kind: 'pain', pain: id } : { kind: 'concept', concept: id });
  }

  toggleKind(kind: DocumentKind): void {
    if (!this.kinds.delete(kind)) this.kinds.add(kind);
  }

  /** P9: the trace the page holds. It moves the reader only out of a trace view it empties. */
  setTrace(trace: NetworkTrace | null): void {
    if (trace === this.trace) return;
    this.trace = trace;
    this.#run += 1;
    this.#arranged = { status: 'none' };
    if (this.spec.kind !== 'trace') return;
    this.#unlight();
    this.#drawFailure = null;
    if (trace !== null) this.spec = { kind: 'trace', lines: trace.lines };
    else if (this.index?.concepts.has(this.#pain) === true)
      this.spec = { kind: 'pain', pain: this.#pain };
    else this.spec = { kind: 'full' };
    void this.#arrange();
  }

  /** P9: opens the held trace, now or once the asset is ready. */
  requestTrace(): void {
    if (this.trace === null) return;
    if (this.index === null) this.#wanted = true;
    else this.open({ kind: 'trace', lines: this.trace.lines });
  }

  point(relation: string | null): void {
    this.#pointed = relation;
  }

  hold(relation: string | null): void {
    this.#held = relation;
  }

  /** A view that goes takes its items with it, and an element removed reports no leave. */
  #unlight(): void {
    this.#pointed = null;
    this.#held = null;
  }

  /** The adapter's verdict on the last `show`: its error, or null once it drew. */
  drawn(failure: string | null): void {
    this.#drawFailure = failure;
  }

  destroy(): void {
    this.#run += 1;
    this.#abort.abort();
  }

  /**
   * P6: a trace has no layout entry, so the page lays it out — once per trace, over every kind, so
   * a chip redraws its lines without moving its concepts. The focus module brings fcose: it loads
   * here alone.
   */
  async #arrange(): Promise<void> {
    const { index, scene, trace } = this;
    if (index === null || scene === null || trace === null) return;
    if (this.spec.kind !== 'trace' || this.#arranged.status !== 'none') return;
    const whole = viewOf(index, { kind: 'trace', lines: trace.lines }, ALL_KINDS);
    if (whole === null) return;
    const input = focusInputOf(whole);
    if (input.ids.length === 0) return;
    const run = ++this.#run;
    this.#arranged = { status: 'pending' };
    try {
      const { layoutFocus } = await import('./focus.ts');
      if (run !== this.#run) return;
      const laid = layoutFocus(input, sizesOf(scene.layout), null);
      this.#arranged = { status: 'ready', nodes: laid.nodes.map((n) => [n.id, n.x, n.y] as const) };
    } catch (error) {
      if (run === this.#run) this.#arranged = { status: 'failed', message: messageOf(error) };
    }
  }
}
