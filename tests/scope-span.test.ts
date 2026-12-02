// n3 S1 span rule (`.agent/contracts/n3.md`): a single-conditional exclusion sentence yields its
// antecedent verbatim; any other form yields null, so the page quotes the whole sentence.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { conditionSpan } from '../src/questions/scope.js';

import { holds } from './support/property.js';

const SUFFIX = ' then it is false that a recommendation applies to the patient.';
const clause = fc
  .stringMatching(/^[a-z][a-z -]{0,40}[a-z]$/u)
  .filter((text) => !/\b(?:if|then)\b/iu.test(text));

describe('n3 condition span', () => {
  it('S1.1 each shipped form yields its antecedent verbatim, conjunctions and negations kept', () => {
    expect(conditionSpan(`If a patient receives a palliative-care${SUFFIX}`)).toBe(
      'a patient receives a palliative-care',
    );
    const compound =
      'a patient receives a hospital-care and the patient does not provably receive a pain-management-prescription at a facility-discharge';
    expect(conditionSpan(`If ${compound}${SUFFIX}`)).toBe(compound);
    const comparison = 'a patient has an age and the age includes less than 18 years';
    expect(conditionSpan(`If ${comparison}${SUFFIX}`)).toBe(comparison);
  });

  it('S1.2 a template sentence yields its antecedent (property)', () => {
    holds(fc.property(clause, (x) => conditionSpan(`If ${x}${SUFFIX}`) === x.trim()));
  });

  it('S1.3 a near miss sharing the suffix, an empty antecedent or a nested conditional yields null', () => {
    expect(conditionSpan(`When a patient receives a palliative-care${SUFFIX}`)).toBeNull();
    expect(
      conditionSpan(
        'If a patient receives a palliative-care then it is false that a recommendation applies to the clinician.',
      ),
    ).toBeNull();
    expect(conditionSpan(`If${SUFFIX}`)).toBeNull();
    expect(
      conditionSpan(`If a patient has a pain then if a patient has a fever${SUFFIX}`),
    ).toBeNull();
    expect(
      conditionSpan(
        'Every opioid-pain-clinical-practice-guideline is not a clinical-practice-law.',
      ),
    ).toBeNull();
  });

  it('S1.5 the template binds the whole sentence and trims only the padding around the antecedent', () => {
    expect(conditionSpan(`Note. If a patient has a pain${SUFFIX}`)).toBeNull();
    expect(conditionSpan(`If a patient has a pain${SUFFIX} It continues.`)).toBeNull();
    expect(conditionSpan(`If   ${SUFFIX.trimStart()}`)).toBeNull();
    expect(conditionSpan(`If  a patient has a pain ${SUFFIX}`)).toBe('a patient has a pain');
  });

  it('S1.4 a sentence off the template yields null (property)', () => {
    holds(
      fc.property(fc.string(), (text) => text.endsWith(SUFFIX) || conditionSpan(text) === null),
    );
  });
});
