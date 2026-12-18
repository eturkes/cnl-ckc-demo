// k3st `## Cases` API (`g4.md` `### Line styles` Y3 + Y4): the reference arm's style state, a pure seam
// (`glref-styles.ts` `lineStyles`) that `arm-glref.ts` holds — an unknown id or kind throws by name and leaves the
// state unchanged; `show` clears the highlight and keeps the kinds; `destroy` drops both.
import { describe, expect, it } from 'vitest';
import { KINDS, lineStyles } from '../tools/layout-budget/glref-styles.ts';

const VIEW = ['l1', 'l2', 'l3'];

describe('k3st line-style state (glref)', () => {
  it('A1 an id outside the view throws naming it, and the highlight stays as it was', () => {
    const s = lineStyles('glref');
    s.highlight(['l1'], VIEW);
    expect(() => {
      s.highlight(['l2', 'gone'], VIEW);
    }).toThrow('glref: highlight names no line of the view: "gone"');
    expect(s.state()).toEqual({ highlight: ['l1'], kinds: null });
    expect([s.lit('l1'), s.lit('l2')]).toEqual([true, false]);
    expect(() => {
      s.highlight('l1', VIEW);
    }).toThrow('glref: highlight takes an array of line ids or null');
    expect(s.state()).toEqual({ highlight: ['l1'], kinds: null });
  });

  it('A2 an unknown kind throws naming it, and the kinds stay as they were', () => {
    const s = lineStyles('glref');
    s.kinds(['recommendation']);
    expect(() => {
      s.kinds(['supporting', 'guideline']);
    }).toThrow('glref: unknown line kind "guideline"');
    expect(s.state()).toEqual({ highlight: null, kinds: ['recommendation'] });
    expect(KINDS.map((k) => s.drawn(k))).toEqual([true, false, false]);
    expect(() => {
      s.kinds('recommendation');
    }).toThrow('glref: kinds takes an array of document kinds');
    expect(s.state()).toEqual({ highlight: null, kinds: ['recommendation'] });
  });

  it('A3 null clears; show clears the highlight and keeps the kinds; destroy drops both', () => {
    const s = lineStyles('glref');
    expect(KINDS.every((k) => s.drawn(k))).toBe(true);
    s.highlight(['l1', 'l3'], VIEW);
    s.highlight(null, VIEW);
    expect(s.state().highlight).toBeNull();
    s.highlight(['l2'], VIEW);
    s.kinds(['implementation']);
    s.show();
    expect(s.state()).toEqual({ highlight: null, kinds: ['implementation'] });
    s.highlight(['l2'], VIEW);
    s.destroy();
    expect(s.state()).toEqual({ highlight: null, kinds: null });
  });

  it('A4 a highlighted line that kinds hides keeps its highlight and shows it again once restored', () => {
    const s = lineStyles('glref');
    s.highlight(['l1', 'l2'], VIEW);
    s.kinds(['recommendation']);
    s.kinds([...KINDS]);
    expect([s.lit('l1'), s.lit('l2'), s.lit('l3')]).toEqual([true, true, false]);
    expect(KINDS.every((k) => s.drawn(k))).toBe(true);
    s.kinds([]);
    expect(KINDS.some((k) => s.drawn(k))).toBe(false);
    expect(s.state().highlight).toEqual(['l1', 'l2']);
  });
});
