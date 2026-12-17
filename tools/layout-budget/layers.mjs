// c2m red witness: the original layer grading (moved), no unplantable reading.
export const LAYER_FAULTS = [
  ['split', null], ['no-geometry', null], ['no-labels', null],
  ['desynchronized', 'the geometry canvas is desynchronized'],
  ['preserve', 'the geometry canvas preserves its drawing buffer'],
  ['offscreen', 'a canvas was transferred offscreen'],
  ['z-order', 'the label canvas sits below the geometry canvas'],
  ['low-res', 'the labels canvas backs '],
];
export const UNPLANTABLE = { linux: {}, darwin: {} };
export const refusedAs = (reading, premise) =>
  premise === null
    ? /^content: generation \d+ never drawn$/u.test(reading)
    : reading.startsWith('endpoint: ') && reading.slice(10).split('; ').some((p) => p.startsWith(premise));
export const layerMisses = (outcomes, _w, _p, campaignArm) => ({
  misses: outcomes === null ? ['never ran'] : [
    ...(outcomes.get('clean') === 'opened' ? [] : [`clean: ${String(outcomes.get('clean'))}`]),
    ...(outcomes.get('arm-mismatch') === `content: the page loaded arm fixture2, not ${campaignArm}` ? [] : [`arm-mismatch: ${String(outcomes.get('arm-mismatch'))}`]),
    ...LAYER_FAULTS.filter(([f, premise]) => !refusedAs(outcomes.get(f) ?? '', premise)).map(([f]) => `${f}: ${String(outcomes.get(f))}`),
  ],
  unplantable: [],
});
