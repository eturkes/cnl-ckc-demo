import { describe, expect, it } from 'vitest';
import { LAYER_FAULTS, layerMisses, UNPLANTABLE } from '../tools/layout-budget/layers.mjs';

// g4i W3's layer controls graded (c2m M14): every fault refused by its own reading, or on macOS the desynchronized plant
// read unplantable on the fixture's witness of the request and the denial alone.

const ARM = 'gl2';
const REFUSED: Record<string, string> = {
  clean: 'opened',
  'arm-mismatch': `content: the page loaded arm fixture2, not ${ARM}`,
  split: 'content: generation 3 never drawn',
  'no-geometry': 'content: generation 2 never drawn',
  'no-labels': 'content: generation 2 never drawn',
  desynchronized: 'endpoint: the geometry canvas is desynchronized',
  preserve: 'endpoint: the geometry canvas preserves its drawing buffer',
  offscreen: 'endpoint: a canvas was transferred offscreen',
  'z-order': 'endpoint: the label canvas sits below the geometry canvas',
  'low-res': 'endpoint: the labels canvas backs 343×812 for 1029×2436 device px',
};
const outcomes = (over: Record<string, string> = {}) =>
  new Map(Object.entries({ ...REFUSED, ...over }));
/** The fixture's witness on the M3: desynchronized asked, a WebGL2 context returned without it. */
const DENIED = {
  requested: { desynchronized: true, preserveDrawingBuffer: false },
  returned: { alpha: true, antialias: true, desynchronized: false, preserveDrawingBuffer: false },
};
const witnessed = (w: unknown) => new Map([['desynchronized', w]]);

describe('g4i W3 on Linux (unchanged)', () => {
  it('passes when every fault is refused by its own reading, the clean fixture opened and the mismatch refused', () => {
    expect(layerMisses(outcomes(), new Map(), 'linux', ARM)).toEqual({
      misses: [],
      unplantable: [],
    });
    expect(LAYER_FAULTS).toHaveLength(8);
    expect(UNPLANTABLE).toEqual({ linux: [], darwin: ['desynchronized'] });
  });
  it('names each miss: the clean fixture refused, the mismatch opened, a fault refused by another reading or never run', () => {
    expect(layerMisses(outcomes({ clean: 'endpoint: x' }), new Map(), 'linux', ARM).misses).toEqual(
      ['clean: endpoint: x'],
    );
    expect(
      layerMisses(outcomes({ 'arm-mismatch': 'opened' }), new Map(), 'linux', ARM).misses,
    ).toEqual(['arm-mismatch: opened']);
    expect(
      layerMisses(
        outcomes({ preserve: 'content: generation 2 never drawn' }),
        new Map(),
        'linux',
        ARM,
      ).misses,
    ).toEqual(['preserve: content: generation 2 never drawn']);
    const short = outcomes();
    short.delete('z-order');
    expect(layerMisses(short, new Map(), 'linux', ARM).misses).toEqual(['z-order: undefined']);
    expect(layerMisses(null, new Map(), 'linux', ARM)).toEqual({
      misses: ['never ran'],
      unplantable: [],
    });
  });
  it('a denied desynchronized plant is a miss on Linux, witness or not', () => {
    const r = layerMisses(outcomes({ desynchronized: 'opened' }), witnessed(DENIED), 'linux', ARM);
    expect(r.misses).toEqual(['desynchronized: opened']);
    expect(r.unplantable).toEqual([]);
  });
});

describe('c2m M14 the unplantable desynchronized plant on macOS', () => {
  it('the original grader refuses the Mac reading (the grader-change evidence)', () => {
    expect(
      layerMisses(outcomes({ desynchronized: 'opened' }), new Map(), 'linux', ARM).misses,
    ).toEqual(['desynchronized: opened']);
  });
  it('reads unplantable on an opened page witnessing the request true and the context false', () => {
    expect(
      layerMisses(outcomes({ desynchronized: 'opened' }), witnessed(DENIED), 'darwin', ARM),
    ).toEqual({
      misses: [],
      unplantable: ['desynchronized'],
    });
  });
  it('fails closed on every other reading of the listed fault', () => {
    const cases: [string, unknown][] = [
      ['opened', null],
      ['opened', { requested: { desynchronized: false }, returned: { desynchronized: false } }],
      ['opened', { requested: { desynchronized: true }, returned: { desynchronized: true } }],
      ['opened', { requested: { desynchronized: true }, returned: {} }],
      ['opened', { requested: { desynchronized: true }, returned: { desynchronized: 'false' } }],
      ['opened', { requested: { desynchronized: true }, returned: null }],
      ['opened', { requested: { desynchronized: true } }],
      ['endpoint: the geometry canvas is desynchronized', DENIED],
      ['content: generation 2 never drawn', DENIED],
    ];
    for (const [reading, w] of cases)
      expect(
        layerMisses(outcomes({ desynchronized: reading }), witnessed(w), 'darwin', ARM),
        JSON.stringify([reading, w]),
      ).toEqual({
        misses: [`desynchronized: ${reading}`],
        unplantable: [],
      });
  });
  it('keeps every other fault refused by name on macOS', () => {
    const r = layerMisses(
      outcomes({ desynchronized: 'opened', offscreen: 'opened' }),
      witnessed(DENIED),
      'darwin',
      ARM,
    );
    expect(r).toEqual({ misses: ['offscreen: opened'], unplantable: ['desynchronized'] });
  });
});

describe('c2m W3 survivor cases (consultant-25 rulings L001–L009)', () => {
  const linux = (over: Record<string, string>) =>
    layerMisses(outcomes(over), new Map(), 'linux', ARM);
  it("L001–L004: a fault refused under another fault's premise is a miss", () => {
    const cases: [string, string][] = [
      ['desynchronized', 'endpoint: a canvas was transferred offscreen'],
      ['offscreen', 'endpoint: the geometry canvas preserves its drawing buffer'],
      ['z-order', 'endpoint: a canvas was transferred offscreen'],
      ['low-res', 'endpoint: the label canvas sits below the geometry canvas'],
    ];
    for (const [fault, reading] of cases)
      expect(linux({ [fault]: reading }), fault).toEqual({
        misses: [`${fault}: ${reading}`],
        unplantable: [],
      });
  });
  it('L005, L006: a missing layer fires only on a refusal that is the never-drawn generation alone', () => {
    for (const reading of [
      'endpoint: unrelated; content: generation 4 never drawn',
      'content: generation 4 never drawn is not the reason',
    ])
      expect(linux({ split: reading }), reading).toEqual({
        misses: [`split: ${reading}`],
        unplantable: [],
      });
  });
  it('L007: a generation of several digits fires', () => {
    expect(linux({ split: 'content: generation 12 never drawn' })).toEqual({
      misses: [],
      unplantable: [],
    });
  });
  it('L008: a premise refusal must open as an endpoint refusal', () => {
    const reading = 'different:a canvas was transferred offscreen';
    expect(linux({ offscreen: reading })).toEqual({
      misses: [`offscreen: ${reading}`],
      unplantable: [],
    });
  });
  it('L009: a refusal naming the planted premise among others fires', () => {
    expect(
      linux({
        offscreen:
          'endpoint: the geometry canvas preserves its drawing buffer; a canvas was transferred offscreen',
      }),
    ).toEqual({ misses: [], unplantable: [] });
  });
});
