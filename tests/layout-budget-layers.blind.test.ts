import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { layerMisses, UNPLANTABLE } from '../tools/layout-budget/layers.mjs';
import { holds } from './support/property';

const outcomes = () =>
  new Map([
    ['clean', 'opened'],
    ['arm-mismatch', 'content: the page loaded arm fixture2, not tested-arm'],
    ['split', 'content: generation 4 never drawn'],
    ['no-geometry', 'content: generation 4 never drawn'],
    ['no-labels', 'content: generation 4 never drawn'],
    ['desynchronized', 'opened'],
    ['preserve', 'endpoint: the geometry canvas preserves its drawing buffer'],
    ['offscreen', 'endpoint: a canvas was transferred offscreen'],
    ['z-order', 'endpoint: the label canvas sits below the geometry canvas'],
    ['low-res', 'endpoint: the labels canvas backs 343 for 686'],
  ]);
const denied = {
  requested: { desynchronized: true, preserveDrawingBuffer: false },
  returned: { desynchronized: false },
};
const witness = (w: unknown) => new Map([['desynchronized', w]]);

describe('T7 layer witness', () => {
  it('M14 names only desynchronized on darwin, none on Linux', () => {
    expect(UNPLANTABLE).toEqual({ linux: [], darwin: ['desynchronized'] });
  });
  it('M14 opens the witnessed Metal denial, not the same Linux result', () => {
    expect(layerMisses(outcomes(), witness(denied), 'darwin', 'tested-arm')).toEqual({
      misses: [],
      unplantable: ['desynchronized'],
    });
    expect(layerMisses(outcomes(), witness(denied), 'linux', 'tested-arm')).toEqual({
      misses: ['desynchronized: opened'],
      unplantable: [],
    });
  });
  it.each([
    ['landed plant', { ...denied, returned: { desynchronized: true } }],
    ['missing attribute', { ...denied, returned: {} }],
    ['no witness', undefined],
    ['unrequested', { ...denied, requested: { desynchronized: false } }],
    ['non-boolean result', { ...denied, returned: { desynchronized: 0 } }],
    ['non-boolean request', { ...denied, requested: { desynchronized: 'true' } }],
  ] as const)('M14 misses %s', (_name, supplied) => {
    expect(layerMisses(outcomes(), witness(supplied), 'darwin', 'tested-arm')).toEqual({
      misses: ['desynchronized: opened'],
      unplantable: [],
    });
  });
  it('M14 a non-open outcome cannot count as an unplantable fault', () => {
    const result = 'endpoint: the geometry canvas is desynchronized';
    expect(
      layerMisses(
        outcomes().set('desynchronized', result),
        witness(denied),
        'darwin',
        'tested-arm',
      ),
    ).toEqual({ misses: ['desynchronized: ' + result], unplantable: [] });
  });
  it('M14 unrelated faults must report their named refusals', () => {
    const wrong = 'endpoint: the geometry canvas is desynchronized';
    const lines = outcomes().set('preserve', wrong).set('no-labels', 'opened');
    const result = layerMisses(lines, witness(denied), 'darwin', 'tested-arm');
    expect(result.misses).toEqual(
      expect.arrayContaining(['preserve: ' + wrong, 'no-labels: opened']),
    );
    expect(result.misses).toHaveLength(2);
  });
  it('M14 compares booleans exactly, never truthy/falsy or a missing attribute', () => {
    const any = fc.oneof(fc.jsonValue(), fc.constant(undefined));
    holds(
      fc.property(
        any,
        any,
        fc.constantFrom('opened', 'wrong', undefined),
        (request, result, outcome) => {
          const lines = outcomes();
          if (outcome === undefined) lines.delete('desynchronized');
          else lines.set('desynchronized', outcome);
          const grading = layerMisses(
            lines,
            witness({
              requested: { desynchronized: request },
              returned: { desynchronized: result },
            }),
            'darwin',
            'tested-arm',
          );
          const valid = request === true && result === false && outcome === 'opened';
          expect(grading.unplantable).toHaveLength(Number(valid));
          expect(grading.misses).toHaveLength(Number(!valid));
        },
      ),
    );
  });
});
