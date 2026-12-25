// The question set (MAIN's draft for review). A document may answer several questions; its order in a
// question = the order the answer shows it. derive.mjs refuses an unknown id and lists any document no
// question reaches. Short ids: "05" = rec05, "05-7" = rec05-imp07, "s37-14" as is.
// 'core' marks the short starting list: at least one question per topic, the twelve recommendations covered.
const T = (id, title, questions) => ({ id, title, questions });
const Q = (id, text, docs, core = false) => ({ id, text, docs: docs.split(/\s+/u), core });

export const TOPICS = [
  T('acute-pain', 'Acute pain', [
    Q('acute-first', 'Which treatments come first for acute pain?', '01 01-1 s19-15 s22-02 s22-04 s20-17 s20-15 s40-17', true),
    Q('acute-evaluate', 'How should clinicians evaluate acute pain before they treat it?', 's20-04 s20-13 s20-14'),
    Q('acute-medicines', 'Which medicines suit acute pain from migraine, kidney stones, back problems or injuries?', 's21-02 s20-12 s20-18'),
    Q('acute-opioids', 'When are opioids appropriate for acute pain?', '01 01-6 01-2 s40-18 s22-02 s22-08'),
    Q('acute-on-long-term', 'What if a patient on long-term opioids has new acute pain?', '01-4 s22-15 s22-08 s32-02'),
  ]),
  T('chronic-pain', 'Subacute and chronic pain', [
    Q('chronic-first', 'Which treatments come first for subacute and chronic pain?', '02 02-14 02-15 02-16 s25-15 s25-08 s3-01', true),
    Q('chronic-evaluate', 'What should an evaluation of chronic pain cover?', '02-1 s25-04 s25-05 s25-12'),
    Q('chronic-active', 'What can physical and mind-body therapies do for chronic pain?', '02-2 02-3 s26-01 s25-17 s25-18 s26-13 s26-14 s26-12'),
    Q('chronic-psychological', 'How can psychological therapies help with chronic pain?', 's26-07 s26-09 s26-13'),
    Q('chronic-arthritis-back', 'Which nonopioid medicines help osteoarthritis and low back pain?', '02-6 02-7 02-9 s27-02 s25-15'),
    Q('chronic-nerve-fibromyalgia', 'Which medicines help nerve pain and fibromyalgia?', '02-10 02-11 s24-24 s27-09 s27-13'),
    Q('nsaid-caution', 'When do NSAIDs and other nonopioid medicines need caution?', '02-8 02-5 s21-03 s21-05 s27-03 s27-05 s26-16 s25-09 s25-16'),
    Q('combine', 'When should clinicians combine therapies, and how should they choose a procedure?', 's30-05 s30-06 s30-18 s30-19 s30-07 s30-08 s30-20 s30-03 s30-02'),
  ]),
  T('deciding', 'Deciding on opioid therapy', [
    Q('chronic-opioids', 'When should clinicians consider opioids for subacute or chronic pain?', '02 02-14 02-15 02-16 02-17 s24-26 s4-08', true),
    Q('goals-exit', 'What should clinicians and patients agree about goals and an exit plan?', '02 02-18 02-19 02-22 s28-05 s28-10 s28-11 s28-24'),
    Q('unintended-long-term', 'How can acute treatment be kept from becoming long-term opioid therapy?', '02-20 02-21 07-4 s28-13 s40-14 s44-08 s22-05'),
    Q('risk-assess', 'How should clinicians assess the risk of harm before and during therapy?', '08 08-1 08-15 s46-11 s49-05 s49-02 s49-03 s45-01 07-9 s8-06', true),
  ]),
  T('talking', 'Talking with patients', [
    Q('discuss-before', 'What should clinicians discuss with patients before opioids start?', '01 02 01-5 02-26 02-24 s22-11 s22-13 s23-02 s23-03 s23-12 s23-13 s29-03 s29-04 s29-02 s62-04 s23-01', true),
    Q('take-store', 'What should patients know about taking, storing and disposing of opioids?', 's23-09 s23-20 s23-08 s23-14 s23-15 s23-16 s48-06'),
    Q('constipation', 'How can constipation from opioids be prevented?', 's23-04 s23-05 s23-06 s29-08'),
    Q('driving-work', 'What should patients know about driving and work while they take opioids?', '08-14 s23-10 s29-11 s23-11 s48-14'),
    Q('keep-talking', 'What should clinicians keep discussing as therapy continues?', '07-14 s29-17 s29-21 s29-19 s29-20'),
  ]),
  T('starting', 'Choosing the opioid and the dose', [
    Q('which-opioid', 'Which type of opioid should be prescribed first?', '03 03-1 03-2 s31-07 s31-10', true),
    Q('long-acting', 'When is an extended-release or long-acting opioid appropriate?', '03-2 s31-04 03-4 03-5 s32-02 s32-03 s31-07'),
    Q('methadone-fentanyl', 'What extra care do methadone and fentanyl patches need?', '03-6 03-7 03-8 s32-06 s31-12 s31-13 s44-04'),
    Q('as-needed', 'Should opioids for acute pain be taken as needed or on a schedule?', '01-3 s22-05 s31-08 s23-20'),
    Q('starting-dose', 'What starting dose is advised?', '04 04-5 s32-20 s34-22 s34-05', true),
    Q('raising-dose', 'When should the dose be raised, and when not?', '04 04-7 04-8 04-9 s32-13 s34-09 s34-10 s34-06 s34-07 s34-23 s32-19 s32-21 s32-22 s33-08'),
    Q('mme', 'How are opioid doses converted to morphine equivalents?', 's33-01 09-16 09-15'),
    Q('thresholds', 'Are the dose thresholds strict limits?', '04-1 04-3 s34-14 05-25 s59-15 s34-16'),
  ]),
  T('duration-follow-up', 'Duration and follow-up', [
    Q('acute-duration', 'How long should opioids be prescribed for acute pain?', '06 06-2 06-9 06-3 s42-21 s40-19 s42-23', true),
    Q('pain-continues', 'What if severe acute pain lasts longer than expected?', '06-4 06-5 06-7 06-6 s42-07 s40-14'),
    Q('short-taper', 'When and how should a short course of opioids be tapered?', '06-13 06-14 06-15 s42-15 s42-16 s42-24 s23-07 s41-08 05-26'),
    Q('first-follow-up', 'How soon should follow-up happen after opioids start or increase for longer-lasting pain?', '07 07-2 07-3 07-4 s44-04 s43-16 s44-19', true),
    Q('ongoing-review', 'How often should long-term opioid therapy be reviewed?', '07 07-6 07-8 07-9 s37-01'),
    Q('visit-content', 'What should a follow-up visit check?', '07-12 07-14 07-13 s44-17 s44-18 s44-08 s28-10 s45-02'),
    Q('remote-follow-up', 'How can clinicians follow up patients who cannot easily visit?', '07-11 07-10 s44-13 s44-15'),
  ]),
  T('tapering', 'Continuing, tapering and stopping', [
    Q('continue-or-taper', 'When should opioid therapy continue, and when should it be tapered?', '05 07-15 s37-14 s37-07 s35-01 05-4 s37-15 s37-21 s37-13 s8-05', true),
    Q('taper-speed', 'How fast should a taper go?', '05-27 05-12 05-11 05-10 05-14 05-15 05-18 s39-01 s38-20 s39-07'),
    Q('no-abrupt-stop', 'Why should opioids not be stopped abruptly?', '05 02-23 s37-05 s39-17 s39-18 s39-09 s8-10', true),
    Q('plan-taper', 'How should clinicians and patients plan a taper together?', '05-7 05-5 s37-17 s37-16 s37-19 s38-02 s38-03 s38-04 s38-05 s37-22 s35-24 s38-23'),
    Q('support-taper', 'What support do patients need before and during a taper?', '05-6 05-8 05-9 05-13 05-21 05-23 05-24 s38-08 s38-11 s38-12 s38-16 s38-17 s38-25 s37-23 05-20'),
    Q('withdrawal', 'How should withdrawal symptoms be managed when opioids are reduced?', 's39-10 05-14 s39-19 s39-20 s39-21'),
    Q('cannot-taper', 'What if a patient cannot taper opioids?', '05-22 05-16 s39-12 s39-22 s60-09'),
    Q('to-buprenorphine', 'How can a patient move from another opioid to buprenorphine for pain?', 's60-10 s39-23 s39-24 s39-16 s40-01 s40-16'),
  ]),
  T('safety', 'Overdose prevention and monitoring', [
    Q('naloxone', 'When and how should clinicians offer naloxone?', '08 08-3 08-4 08-6 s34-10 08-5 08-7 s50-17 s50-03 s46-15', true),
    Q('pdmp-when', 'When and how should prescription monitoring (PDMP) data be checked?', '09 09-1 09-3 09-2 09-4 s52-04 s52-18 s51-17 s51-18', true),
    Q('pdmp-act', 'What should clinicians do about what the PDMP shows?', '09-5 09-6 09-10 09-12 09-17 09-14 09-15 09-18 09-19 09-20 09-7 s51-21 s51-11'),
    Q('toxicology-when', 'When and how should toxicology testing be used in opioid therapy?', '10 10-3 10-1 10-5 10-4 10-6 10-7 10-8 10-9 10-10 s54-02 s54-07 s54-08 s54-09 s54-19 s53-07 s53-09 s53-11 s53-12 s53-13 s53-17 09-21', true),
    Q('toxicology-unexpected', 'What should clinicians do about an unexpected toxicology result?', '10-14 10-12 10-11 10-13 09-22 s54-14 s54-15 s53-10 s54-20 s53-16'),
    Q('dismissal', 'Should a clinician dismiss a patient over monitoring, test results or a diagnosis?', '09-8 10-2 12-4 s8-10 s50-18 s52-19 s51-19 s53-15'),
    Q('benzodiazepines', 'Can opioids be prescribed together with benzodiazepines or other sedatives?', '11 11-1 11-4 11-5 09-13 08-16 s55-12 s55-13 s55-15 s56-02', true),
    Q('benzodiazepine-taper', 'How should benzodiazepines be tapered in patients who also take opioids?', '11-6 11-7 11-8 s37-12 s37-10 s37-11 s56-04 s56-20 s56-21 s55-14'),
  ]),
  T('particular-patients', 'Patients who need particular care', [
    Q('pregnancy', 'What should clinicians consider for pain and opioids before, during and after pregnancy?', '08-9 05-19 s47-05 s47-01 s47-06 s47-07 s47-08 s47-09 s47-17 s47-18 s47-16', true),
    Q('pregnancy-oud', 'How should opioid use disorder be treated in pregnancy?', '08-11 s37-09 s47-01 s47-17 s47-21'),
    Q('older-adults', 'What extra care does pain treatment need in adults aged 65 or older?', '08-12 08-13 s34-04 s48-02 s48-04 s48-06 02-11 s25-16 s27-14 s25-09', true),
    Q('kidney-liver', 'How does opioid therapy change for patients with kidney or liver disease?', '08-12 03-5 04-5 s34-04 s34-05'),
    Q('mental-health', 'How should pain be treated alongside depression or anxiety?', '08-2 07-13 02-13 s48-12 s48-09 s48-10 s48-11 s48-16 s48-17 s27-11 s45-02'),
    Q('sleep-apnea', 'Can opioids be prescribed to a patient with sleep apnea?', '08-8 s46-16'),
    Q('substance-use', 'How should pain be treated in patients with a substance use disorder?', '08-17 08-18 08-16 s49-11 s49-10 s49-03'),
    Q('previous-overdose', 'What should happen after a nonfatal opioid overdose?', '08-19 08-21 08-20 s49-14 s39-07'),
  ]),
  T('oud', 'Opioid use disorder', [
    Q('oud-treat', 'How should clinicians treat opioid use disorder?', '12 s56-12 s60-03 s57-08 12-5 11-3 s56-19 s58-12 s58-13 s56-22 12-8', true),
    Q('oud-recognise', 'How is opioid use disorder recognized and diagnosed, and what comes next?', '12-1 12-2 s57-04 s57-05 s57-06 s57-07 s58-10 s22-07'),
    Q('oud-medicines', 'How are buprenorphine and naltrexone started, and what follows if naltrexone stops?', 's59-03 s59-06 s59-07 s59-12 s59-14 s60-02'),
    Q('oud-refer', 'Where can patients get treatment for opioid use disorder if their clinician cannot provide it?', '12-7 12-9 s60-05 s60-07 12-8'),
    Q('oud-pain', 'How should pain be treated in a patient with opioid use disorder?', 's57-02 s60-11 s60-12 s60-13 s60-14 s60-15 s60-16 s60-17 s60-18 s58-20'),
    Q('misuse', 'What about opioid misuse that is not a use disorder?', 's60-08 s60-10'),
  ]),
  T('access', 'Fair access to care', [
    Q('inequity', 'How can clinicians and health systems reduce inequities in pain care?', 's19-07 s62-05 s8-11 06-6 s42-07 s54-09 10-4 09-4', true),
    Q('payers', 'What should insurers and health systems do to support good pain care?', '05-25 02-4 s61-08 s61-09 s62-03 08-7 s46-15'),
    Q('low-cost', 'How can patients with low incomes get pain care?', '02-25 s26-08 s26-15 s8-11'),
  ]),
  T('about-guideline', 'About the guideline', [
    Q('scope-who', 'Who is this guideline for?', 's9-05 s9-09 s9-10 s7-05 s9-13 s10-08 s10-11', true),
    Q('scope-not', 'Which patients and settings does it not cover?', 's3-03 s7-02 s10-04 s9-01 s10-15 s10-13 s10-14 s11-01'),
    Q('how-strict', 'How strictly should the recommendations be applied?', 's18-01 s3-02 s8-12 s6-02 s18-07 s8-14 s62-09 s9-04 04-1'),
    Q('grades', 'What do recommendation categories A and B mean?', 's12-01 s12-02 s12-03'),
    Q('principles', 'Which principles guide pain care throughout?', 's19-08 s18-03 s18-06 s61-02 s61-03 s61-07 s8-09 s62-04 s3-01'),
  ]),
];
