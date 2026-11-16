// Browser-executed Canvas calls are evidence; no renderer-authored records enter this layer.
export interface State {
  transform: number[];
  font: string;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
  width: number;
  fill: string;
  stroke: string;
  alpha: number;
  join: CanvasLineJoin;
}
export interface Call {
  name: string;
  args: unknown[];
  state: State;
  left?: number;
  right?: number;
}
const clock = new Map<number, FrameRequestCallback>();
let requestId = 0;
window.requestAnimationFrame = (callback) => {
  clock.set(++requestId, callback);
  return requestId;
};
window.cancelAnimationFrame = (id) => {
  clock.delete(id);
};
export const flush = () => {
  for (let round = 0; clock.size; round++) {
    if (round > 20) throw new Error('animation clock never drains');
    const batch = [...clock.values()];
    clock.clear();
    for (const callback of batch) callback(performance.now());
  }
};
let calls: Call[] = [];
let lastTransform: Call | undefined;
let host: HTMLElement | undefined;
const measurements = new Map<string, { left: number; right: number }>();
export const observe = (container: HTMLElement) => {
  host = container;
  calls = [];
  lastTransform = undefined;
};
export const frame = () => calls;
const prototype = CanvasRenderingContext2D.prototype;
for (const name of [
  'fillText',
  'strokeText',
  'arc',
  'moveTo',
  'lineTo',
  'quadraticCurveTo',
  'stroke',
  'fill',
  'fillRect',
  'setTransform',
  'beginPath',
  'closePath',
] as const) {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- interception preserves the actual context through Reflect.apply
  const original = prototype[name] as unknown as (...args: unknown[]) => unknown;
  Object.defineProperty(prototype, name, {
    configurable: true,
    writable: true,
    value: function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      const result: unknown = Reflect.apply(original, this, args);
      if (!host?.contains(this.canvas)) return result;
      const m = this.getTransform();
      const state: State = {
        transform: [m.a, m.b, m.c, m.d, m.e, m.f],
        font: this.font,
        align: this.textAlign,
        baseline: this.textBaseline,
        width: this.lineWidth,
        fill: typeof this.fillStyle === 'string' ? this.fillStyle : 'non-solid',
        stroke: typeof this.strokeStyle === 'string' ? this.strokeStyle : 'non-solid',
        alpha: this.globalAlpha,
        join: this.lineJoin,
      };
      const call: Call = { name, args, state };
      if (name === 'fillText' || name === 'strokeText') {
        const text = String(args[0]);
        const key = `${state.font}\0${state.align}\0${state.baseline}\0${text}`;
        let measured = measurements.get(key);
        if (!measured) {
          const metrics = this.measureText(text);
          measured = { left: metrics.actualBoundingBoxLeft, right: metrics.actualBoundingBoxRight };
          measurements.set(key, measured);
        }
        Object.assign(call, measured);
      }
      if (name === 'setTransform') lastTransform = call;
      if (
        name === 'fillRect' &&
        Number(args[0]) === 0 &&
        Number(args[1]) === 0 &&
        Number(args[2]) === host.clientWidth &&
        Number(args[3]) === host.clientHeight
      )
        calls = lastTransform ? [lastTransform] : [];
      calls.push(call);
      return result;
    },
  });
}
