// A scope condition's wording (`.agent/contracts/n3.md` S1). Every exclusion sentence the bag holds
// reads "If X then it is false that a recommendation applies to the patient.", so X alone is a
// faithful span of it; any other form shows as the whole sentence, quoted on its own.
const TEMPLATE = /^If (.+) then it is false that a recommendation applies to the patient\.$/u;
// A span holding a further conditional could reattach "if" or "then" to the wrong clause.
const NESTED = /\b(?:if|then)\b/iu;

/** X of a single-conditional exclusion sentence, verbatim; null where the sentence has another form. */
export const conditionSpan = (text: string): string | null => {
  const span = TEMPLATE.exec(text)?.[1]?.trim();
  return span === undefined || span === '' || NESTED.test(span) ? null : span;
};
