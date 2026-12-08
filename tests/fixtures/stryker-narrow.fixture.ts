// `tests/stryker-config.test.ts` SK4's input: a run narrowed to `selected case` must never enter the excluded suite.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

describe('excluded suite', () => {
  beforeAll(() => {
    throw new Error('excluded suite hook ran');
  });
  afterEach(() => {
    throw new Error('excluded suite afterEach ran');
  });
  it('different case', () => {
    expect(false).toBe(true);
  });
});

describe('kept suite', () => {
  it('selected case', () => {
    expect(true).toBe(true);
  });
});
