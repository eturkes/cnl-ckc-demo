import type { Question } from '../../shared/data.js';

// Boundaries, not display copy. Preserve runs that have several endings, e.g.
// "should clinicians", and keep modifiers with their modal ("often should").
const lengths: Record<string, number> = {
  'acute-first': 4,
  'chronic-first': 4,
  'chronic-active': 3,
  'chronic-arthritis-back': 2,
  'scope-not': 3,
  'which-opioid': 3,
  'oud-refer': 2,
  'scope-who': 3,
  thresholds: 3,
  'no-abrupt-stop': 3,
  dismissal: 2,
  'toxicology-when': 3,
  'starting-dose': 2,
  'methadone-fentanyl': 3,
  'older-adults': 3,
  'sleep-apnea': 3,
  benzodiazepines: 3,
  naloxone: 4,
  'pdmp-when': 3,
  'short-taper': 3,
  'goals-exit': 4,
};

export function split(question: Question) {
  const words = question.text.split(' ');
  const [first = '', next, third] = words;
  const count =
    lengths[question.id] ??
    (third === 'clinicians' || (first === 'How' && third === 'should')
      ? 2
      : next === 'should' && third === 'pain'
        ? 4
        : 1);
  return {
    question,
    parts: [first, words.slice(1, count + 1).join(' '), words.slice(count + 1).join(' ')],
  };
}

type Entry = ReturnType<typeof split>;
export function banks(entries: Entry[], current: Entry) {
  let remaining = entries;
  return current.parts.map((part, i) => {
    const total = remaining.length;
    const options = Map.groupBy(remaining, (entry) => entry.parts[i]!);
    remaining = options.get(part)!;
    return {
      total,
      options: [...options]
        .map(([word, choices]) => ({
          word,
          count: choices.length,
          example: choices.find((e) => e === current) ?? choices[0]!,
        }))
        .sort((a, b) => b.count - a.count),
    };
  });
}
