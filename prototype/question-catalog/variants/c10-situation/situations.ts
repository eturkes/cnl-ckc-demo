// The twelve topics as situations. Each ending rewrites its topic's title and adds nothing to it; the stem before it
// makes the sentence, in the words the KB's own conditions open with ("a patient", "a clinician").
export const SITUATIONS: { stem: string; endings: [topic: string, ending: string][] }[] = [
  {
    stem: 'A patient',
    endings: [
      ['acute-pain', 'has acute pain'],
      ['chronic-pain', 'has subacute or chronic pain'],
      ['particular-patients', 'needs particular care'],
      ['oud', 'has opioid use disorder'],
      ['access', 'needs fair access to care'],
    ],
  },
  {
    stem: 'A clinician',
    endings: [
      ['deciding', 'is deciding on opioid therapy'],
      ['talking', 'is talking with patients'],
      ['starting', 'is choosing the opioid and the dose'],
      ['duration-follow-up', 'is setting duration and follow-up'],
      ['tapering', 'is continuing, tapering or stopping'],
      ['safety', 'is preventing overdose and monitoring'],
    ],
  },
  { stem: 'You', endings: [['about-guideline', 'want to know about the guideline']] },
];
export const situationOf = (topic: string): string => {
  const at = SITUATIONS.find((s) => s.endings.some(([id]) => id === topic));
  return at === undefined ? '' : at.stem + ' ' + at.endings.find(([id]) => id === topic)![1];
};
