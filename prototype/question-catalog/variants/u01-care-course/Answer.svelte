<script lang="ts">
  import { KIND_LABEL, pdfHref, recordedNote, type Catalog, type HashState, type Question } from '../../shared/data.js';
  import { capital, columnOf, COLUMNS, MOMENTS, momentOf, plural, questionOf, questionsOf, stopsOf, topicOf } from './course.js';
  import PathStrip from './PathStrip.svelte';
  import Row from './Row.svelte';
  import StopView, { LEAD, SHORT } from './StopView.svelte';

  interface Props { c: Catalog; question: Question; at: { passage: string; n: number } | null; list: HashState }
  let { c, question, at, list }: Props = $props();

  const parsed = $derived(stopsOf(c, question));
  const every = $derived([...parsed.stops.flatMap((s) => [...s.list, ...s.examples]), ...parsed.gone.flatMap((g) => g.list)]);
  const gone = $derived(parsed.gone.reduce((n, g) => n + g.list.length, 0));
  const sentences = $derived(every.filter((s) => s.form === 'sentence').length);

  // A passage shows whole when it is the recommendation, when little would hide, or when the reader opened it.
  let whole = $state(false);
  // svelte-ignore state_referenced_locally
  let opened = $state.raw<ReadonlySet<string>>(new Set(at === null ? [] : [at.passage]));
  const full = (i: number): boolean => {
    const s = parsed.stops[i]!;
    const n = s.list.length + s.examples.length;
    return whole || s.passage.kind === 'recommendation' || opened.has(s.passage.id) || n <= (i === 0 ? LEAD : SHORT) + 2;
  };
  const showing = $derived(gone + parsed.stops.reduce((n, s, i) => n + (full(i) ? s.list.length + s.examples.length : Math.min(s.list.length, i === 0 ? LEAD : SHORT)), 0));

  const x = $derived((columnOf(question.topic) / COLUMNS) * 600);
  const here = $derived(momentOf(question.topic));
  const scope = $derived(c.exclusions);
  const pageOf = (document: string): string => 'page ' + String(c.passages[document]?.page ?? '');

  /** Related questions by where they sit on the line; the next moment always closes the list. */
  const onward = $derived.by(() => {
    const related = question.related.map((id) => questionOf(c, id)!);
    const pick = (keep: (at: number, topic: string) => boolean) => related.filter((q) => keep(momentOf(q.topic), q.topic));
    const next = here >= 0 && here < COLUMNS - 1 ? MOMENTS[here + 1]!.flatMap((t) => questionsOf(c, t).filter((q) => q.core && !related.includes(q))) : [];
    const groups =
      here >= 0
        ? [
            { title: 'Earlier on the path', items: pick((m) => m >= 0 && m < here) },
            { title: 'At this moment', items: pick((m) => m === here) },
            { title: 'Later on the path', items: [...pick((m) => m > here), ...next] },
            { title: 'Beside the path', items: pick((m) => m < 0) },
          ]
        : [
            { title: 'On the path', items: pick((m) => m >= 0) },
            { title: 'Beside the path', items: pick((m) => m < 0) },
          ];
    return groups.filter((g) => g.items.length > 0);
  });
</script>

<PathStrip {c} {question} {list} />

<div class="page">
  <svg class="elbow" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={'M' + String(x) + ' 0V50H130V100'} />
  </svg>

  <main>
    <header>
      <h1 id="question" tabindex="-1">{question.text}</h1>
      <p>
        {plural(every.length, 'statement')} from {plural(question.passages.length, 'passage')} of the CDC 2022 guideline{showing < every.length ? ', ' + String(showing) + ' shown' : ''}.
        {#if gone > 0}{gone} no longer {gone === 1 ? 'applies' : 'apply'}.{/if}
        {#if showing < every.length}
          <button type="button" class="all" onclick={() => (whole = true)}>Show all {every.length}</button>
        {:else if whole}
          <button type="button" class="all" onclick={() => { whole = false; opened = new Set(at === null ? [] : [at.passage]); }}>Show the short view</button>
        {/if}
      </p>
      <div class="notes">
      <details class="scope">
        <summary>
          The recommendations do not apply if {scope[0]!.condition}, if {scope[1]!.condition}, or in {plural(scope.length - 2, 'more case')}. <span>Show all {scope.length}</span>
        </summary>
        <ul>
          {#each scope as e (e.condition)}
            <li>{capital(e.condition)} <small>({e.sources.map((s) => pageOf(s.document)).join(', ')})</small></li>
          {/each}
        </ul>
      </details>
      <p class="run">
        {recordedNote(c)}
        {#if sentences > 0}{plural(sentences, 'statement')} here {sentences === 1 ? 'is the knowledge base’s own sentence' : 'are the knowledge base’s own sentences'}, hyphens dropped.{/if}
        <span class="hint">Select a statement to see its evidence. Grey words repeat the statement above.</span>
      </p>
      </div>
    </header>

    <ol class="stops">
      {#each parsed.stops as stop, i (stop.passage.id)}
        <StopView {question} {stop} first={i === 0} full={full(i)} onFull={() => (opened = new Set([...opened, stop.passage.id]))} {at} />
      {/each}
      {#if gone > 0}
        <li class="gone">
          <i class="node" aria-hidden="true"></i>
          <h2>{gone === 1 ? 'This statement no longer applies' : 'These ' + String(gone) + ' statements no longer apply'}</h2>
          <p>A later law superseded {gone === 1 ? 'it' : 'them'}. The run did not prove {gone === 1 ? 'it' : 'them'}.</p>
          {#each parsed.gone as g (g.passage.id)}
            <p>
              {KIND_LABEL[g.passage.kind]}{g.passage.rec === null ? '' : ' for Recommendation ' + String(g.passage.rec)},
              <a href={pdfHref(g.passage)} target="_blank" rel="noreferrer">page {g.passage.page}</a>
            </p>
            <ul>{#each g.list as s (s.n)}<Row {question} passage={g.passage} {s} as="then" {at} />{/each}</ul>
          {/each}
        </li>
      {/if}
    </ol>
  </main>

  {#if onward.length > 0}
    <section class="onward" aria-labelledby="onward">
      <h2 id="onward">Where to go from here</h2>
      <div>
        {#each onward as g (g.title)}
          <div>
            <h3>{g.title}</h3>
            <ul>{#each g.items as q (q.id)}<li><a href={'#q=' + q.id}>{q.text}</a></li>{/each}</ul>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <nav class="siblings" aria-labelledby="siblings">
    <h2 id="siblings">{topicOf(c, question.topic).title}</h2>
    <p>{here >= 0 ? 'Questions at this moment' : 'Questions beside the path'}</p>
    <ul>
      {#each questionsOf(c, question.topic) as q (q.id)}
        <li>{#if q.id === question.id}<strong aria-current="page">{q.text}</strong>{:else}<a href={'#q=' + q.id}>{q.text}</a>{/if}</li>
      {/each}
    </ul>
  </nav>
</div>

<style>
  .page {
    display: grid; grid-template-columns: 21.6667% minmax(0, 1fr); grid-template-rows: auto auto auto 1fr;
    width: min(100% - 4.5rem, 76rem); margin: 0 auto; padding-bottom: 4rem;
  }
  .elbow { grid-column: 1 / -1; width: 100%; height: 1.75rem; overflow: visible; }
  .elbow path { fill: none; stroke: var(--action); stroke-width: 3px; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  main { grid-column: 2; }
  header { position: relative; padding: 0.35rem 0 1.75rem 2rem; }
  header::before { content: ''; position: absolute; left: -1.5px; top: 0; bottom: 0; border-left: 3px solid var(--action); }
  h1 { margin: 0; max-width: 44rem; font-size: 1.875rem; font-weight: 680; line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
  header p { margin: 0.7rem 0 0; max-width: 48rem; }
  .notes { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem 2.25rem; margin-top: 0.9rem; font-size: 0.875rem; }
  .notes .run { margin: 0; color: var(--text-muted); }
  .all { padding: 0.2rem 0; border: 0; background: none; color: var(--action); font-weight: 650; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  summary { cursor: pointer; line-height: 1.45; }
  summary span { color: var(--action); font-weight: 650; text-decoration: underline; text-underline-offset: 0.2em; }
  .scope[open] summary span { display: none; }
  .scope ul { margin: 0.5rem 0 0; padding-left: 1.2rem; }
  .scope li { margin-top: 0.25rem; }
  small { color: var(--text-muted); font-size: 0.8125rem; }

  .stops { margin: 0; padding: 0; list-style: none; }
  .gone { position: relative; padding: 0 0 2rem 2rem; }
  .gone::before { content: ''; position: absolute; left: -1.5px; top: 0; bottom: 0; border-left: 3px dashed var(--border); }
  .node { position: absolute; left: 0; top: 0.72rem; width: 15px; height: 15px; border: 3.5px solid var(--warn); background: var(--surface); translate: -50% -50%; }
  .gone h2 { margin: 0; color: var(--warn); font-size: 1rem; font-weight: 700; line-height: 1.45; }
  .gone p { margin: 0.1rem 0 0.3rem; color: var(--text-muted); font-size: 0.875rem; }
  .gone p a { color: inherit; }
  .gone ul { margin: 0; padding: 0 0 0 1.75rem; list-style: none; }

  .onward { grid-column: 2; margin: 0.5rem 0 0 2rem; padding-top: 1.5rem; border-top: 1.5px solid var(--border); }
  .onward h2 { margin: 0; font-size: 1.25rem; font-weight: 680; }
  .onward > div { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem 2rem; margin-top: 0.75rem; }
  h3 { margin: 0; font-size: 0.9375rem; }
  .onward ul, .siblings ul { margin: 0.3rem 0 0; padding: 0; list-style: none; }
  a { color: var(--text); text-decoration-color: var(--border); text-underline-offset: 0.2em; }
  a:hover { color: var(--action); }
  .onward a, .siblings a, .siblings strong { display: block; padding: 0.3rem 0; font-size: 0.9375rem; line-height: 1.35; }

  .siblings { position: sticky; top: 11.5rem; grid-column: 1; grid-row: 2 / 5; align-self: start; padding-right: 2rem; max-height: calc(100vh - 12rem); overflow: auto; }
  .siblings h2 { margin: 0.45rem 0 0; font-size: 1rem; font-weight: 700; line-height: 1.25; }
  .siblings p { margin: 0.15rem 0 0; color: var(--text-muted); font-size: 0.875rem; }
  .siblings a, .siblings strong { font-size: 0.875rem; }
  .siblings strong { color: var(--action); font-weight: 700; }

  @media (min-width: 62rem) and (max-height: 40rem) { .siblings { top: 1rem; max-height: none; } }
  @media (max-width: 61.99rem) {
    .page { display: block; width: min(100% - 2rem, 40rem); padding-top: 1.25rem; }
    .elbow { display: none; }
    main { margin-left: 8px; }
    header { padding: 0 0 1.5rem 1.5rem; }
    .notes { grid-template-columns: 1fr; }
    .hint { display: none; }
    h1 { font-size: 1.5rem; }
    .gone { padding-left: 1.5rem; }
    .gone ul { padding-left: 1.4rem; }
    .onward { margin-left: 0; }
    .onward a, .siblings a, .siblings strong { padding: 0.55rem 0; font-size: 1rem; }
    .siblings { position: static; max-height: none; margin-top: 1.75rem; padding: 1.5rem 0 0; border-top: 1.5px solid var(--border); }
    .siblings h2 { margin: 0; font-size: 1.25rem; }
  }
</style>
