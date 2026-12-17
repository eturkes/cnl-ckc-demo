// g4i W3's layer controls, graded (`.agent/contracts/g4i.md`; `.agent/contracts/c2m.md` M14): the synthetic two-layer
// fixture opened clean, an arm mismatch refused, each planted fault refused by its own reading — or, on a host whose
// browser denies the plant, read `unplantable` on the fixture's own witness of the request and the denial.

/** Each fault and the premise its refusal names; null = a missing layer, read as a generation never drawn. */
export const LAYER_FAULTS = /** @type {[string, string | null][]} */ ([
  ['split', null],
  ['no-geometry', null],
  ['no-labels', null],
  ['desynchronized', 'the geometry canvas is desynchronized'],
  ['preserve', 'the geometry canvas preserves its drawing buffer'],
  ['offscreen', 'a canvas was transferred offscreen'],
  ['z-order', 'the label canvas sits below the geometry canvas'],
  ['low-res', 'the labels canvas backs '],
]);

/**
 * Faults a host's browser cannot plant, each with the context attribute the fixture requests: Chrome on macOS returns
 * no desynchronized WebGL2 context.
 */
export const UNPLANTABLE = /** @type {const} */ ({
  linux: /** @type {Record<string, string>} */ ({}),
  darwin: /** @type {Record<string, string>} */ ({ desynchronized: 'desynchronized' }),
});

/** A missing layer reads as a generation never drawn; a broken premise opens with its name. @param {string} reading @param {string | null} premise */
export const refusedAs = (reading, premise) =>
  premise === null
    ? /^content: generation \d+ never drawn$/u.test(reading)
    : reading.startsWith('endpoint: ') &&
      reading
        .slice(10)
        .split('; ')
        .some((p) => p.startsWith(premise));

/** @param {unknown} x @returns {x is Record<string, unknown>} */
const isObject = (x) => typeof x === 'object' && x !== null;

/**
 * The fixture's witness (`window.__budgetFixture`) shows the attribute requested true and returned false.
 *
 * @param {unknown} witness
 * @param {string} attribute
 */
const denied = (witness, attribute) =>
  isObject(witness) &&
  isObject(witness['requested']) &&
  isObject(witness['returned']) &&
  witness['requested'][attribute] === true &&
  witness['returned'][attribute] === false;

/**
 * The layer control's misses (empty = every control fired) and the faults read unplantable.
 *
 * @param {ReadonlyMap<string, string> | null} outcomes fault → its page's reading (`opened` or the refusal)
 * @param {ReadonlyMap<string, unknown>} witnesses fault → the fixture's witness, for the host's unplantable faults
 * @param {'linux' | 'darwin'} platform
 * @param {string} campaignArm
 * @returns {{ misses: string[], unplantable: string[] }}
 */
export const layerMisses = (outcomes, witnesses, platform, campaignArm) => {
  if (outcomes === null) return { misses: ['never ran'], unplantable: [] };
  const listed = UNPLANTABLE[platform];
  /** @type {string[]} */
  const unplantable = [];
  /** @type {string[]} */
  const misses = [];
  if (outcomes.get('clean') !== 'opened') misses.push(`clean: ${String(outcomes.get('clean'))}`);
  if (outcomes.get('arm-mismatch') !== `content: the page loaded arm fixture2, not ${campaignArm}`)
    misses.push(`arm-mismatch: ${String(outcomes.get('arm-mismatch'))}`);
  for (const [fault, premise] of LAYER_FAULTS) {
    const reading = outcomes.get(fault);
    const attribute = Object.hasOwn(listed, fault) ? listed[fault] : undefined;
    if (attribute === undefined) {
      if (!refusedAs(reading ?? '', premise)) misses.push(`${fault}: ${String(reading)}`);
    } else if (reading === 'opened' && denied(witnesses.get(fault), attribute))
      unplantable.push(fault);
    else
      misses.push(
        `${fault}: ${String(reading)} (unplantable here only when opened with ${attribute} requested true and returned false)`,
      );
  }
  return { misses, unplantable };
};
