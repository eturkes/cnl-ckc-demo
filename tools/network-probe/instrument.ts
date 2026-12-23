// What the lane reads of the network's drawing: the Canvas 2D calls of the last frame, recorded at the platform's own API.
// `install` runs as an init script, so it closes over nothing outside its body.

/** One drawn text row: its text, its canvas point (CSS px) and its alpha. */
export type Word = readonly [text: string, x: number, y: number, alpha: number];
/** One bar filled over the words: left, top, width, height (CSS px). */
export type Bar = readonly [x: number, y: number, w: number, h: number];

export interface DrawingRecord {
  /** Frames drawn since the page opened; a canvas taken out of the page still counts. */
  frames: number;
  words: Word[];
  bars: Bar[];
}

declare global {
  interface Window {
    networkDrawing: DrawingRecord;
  }
}

export function install(): void {
  const record: DrawingRecord = { frames: 0, words: [], bars: [] };
  window.networkDrawing = record;
  const ours = new WeakSet<HTMLCanvasElement>();
  const watched = (canvas: HTMLCanvasElement): boolean => {
    if (ours.has(canvas)) return true;
    if (canvas.closest('[data-network-canvas]') === null) return false;
    ours.add(canvas);
    return true;
  };
  const begin = () => {
    record.frames += 1;
    record.words = [];
    record.bars = [];
  };
  const proto = CanvasRenderingContext2D.prototype;
  const wrap = <K extends 'clearRect' | 'fillRect' | 'fillText'>(
    name: K,
    note: (ctx: CanvasRenderingContext2D, args: Parameters<CanvasRenderingContext2D[K]>) => void,
  ) => {
    const own = proto[name] as (...args: unknown[]) => void;
    Object.defineProperty(proto, name, {
      configurable: true,
      writable: true,
      value(this: CanvasRenderingContext2D, ...args: Parameters<CanvasRenderingContext2D[K]>) {
        if (watched(this.canvas)) note(this, args);
        Reflect.apply(own, this, args);
      },
    });
  };
  // A WebGL frame clears the label canvas; a Canvas 2D one fills it whole.
  wrap('clearRect', begin);
  wrap('fillRect', (ctx, [x, y, w, h]) => {
    if (x === 0 && y === 0 && w >= ctx.canvas.clientWidth && h >= ctx.canvas.clientHeight) begin();
    else record.bars.push([x, y, w, h]);
  });
  wrap('fillText', (ctx, [text, x, y]) => {
    record.words.push([text, x, y, ctx.globalAlpha]);
  });
}
