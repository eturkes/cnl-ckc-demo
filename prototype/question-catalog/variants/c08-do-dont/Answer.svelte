<script lang="ts">
  // One answer, sorted into lanes by the word each statement uses.
  import { tick } from 'svelte';
  import { hashOf, recordedNote, type Catalog, type Question } from '../../shared/data.js';
  import Blocks from './Blocks.svelte';
  import { count, cut, firstRows, foldsConditions, holds, LANES, sheetOf, statementsIn, type LaneId } from './lanes.js';
  import Mark from './Mark.svelte';

  let { c, q, at, select, back }: {
    c: Catalog; q: Question; at: { passage: string; n: number } | null; select: (at: { passage: string; n: number } | null) => void; back: () => void;
  } = $props();

  const sheet = $derived(sheetOf(c, q));
  const topic = $derived(c.topics.find((t) => t.id === q.topic)!);
  let all = $state(false);
  let opened = $state<Record<LaneId, boolean>>({ do: false, dont: false, may: false, know: false });
  // In two columns "Do" shows as many rows as the lanes beside it, so neither column runs on alone; one column keeps it short.
  let columns = $state(true);
  const beside = $derived(columns ? firstRows(sheet.lanes.dont) + firstRows(sheet.lanes.may) + firstRows(sheet.lanes.know) : 0);
  const lanes = $derived(
    LANES.map((l) => {
      const lane = sheet.lanes[l.id];
      const first = cut(lane.blocks, firstRows(lane, l.id === 'do' ? Math.max(6, beside) : 6));
      const rest = lane.count - statementsIn(first);
      const whole = all || opened[l.id] || (at !== null && holds(lane.blocks, at) && !holds(first, at));
      return { ...l, lane, rest, whole, blocks: whole ? lane.blocks : first };
    }),
  );
  // "Should" is nearly always the longest lane, so it holds the left column alone; an answer without one gives "Should not" that place.
  const split = $derived(sheet.lanes.do.count === 0 ? 2 : 1);
  const folded = $derived(lanes.some((l) => l.rest > 0 || foldsConditions(l.lane.blocks)));
  const ownSentences = $derived(q.passages.flatMap((id) => c.passages[id]!.statements).filter((s) => s.role !== 'grade' && s.form === 'sentence').length);
  const missing = $derived(at !== null && !lanes.some((l) => holds(l.lane.blocks, at)) && !holds(sheet.superseded, at));
  const nextQuestions = $derived(
    [...new Set([...q.related, ...topic.questions])].filter((id) => id !== q.id).map((id) => c.questions.find((x) => x.id === id)).filter((x) => x !== undefined).slice(0, 7),
  );

  const toggle = (passage: string, n: number) => { select(at !== null && at.passage === passage && at.n === n ? null : { passage, n }); };
  const fold = async (id: LaneId) => {
    opened[id] = !opened[id];
    if (opened[id]) return;
    await tick();
    document.getElementById('more-' + id)?.scrollIntoView({ block: 'nearest' });
  };

  $effect.pre(() => {
    const wide = matchMedia('(min-width: 60.01rem)');
    const on = () => (columns = wide.matches);
    on();
    wide.addEventListener('change', on);
    return () => { wide.removeEventListener('change', on); };
  });

  let current = $state<LaneId>('do');
  $effect(() => {
    void q;
    const seen = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) current = (e.target as HTMLElement).dataset.lane as LaneId; },
      { rootMargin: '-12% 0px -86% 0px' },
    );
    for (const l of LANES) { const el = document.getElementById('lane-' + l.id); if (el !== null) seen.observe(el); }
    return () => { seen.disconnect(); };
  });
  // Instant: a smooth scroll over several screens is slow to land and shows nothing on its way.
  const jump = (part: string, heading: string) => {
    document.getElementById(part)?.scrollIntoView({ block: 'start' });
    document.getElementById(heading)?.focus({ preventScroll: true });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || at === null) return;
    const key = 's-' + at.passage + '-' + String(at.n);
    select(null);
    void tick().then(() => { document.getElementById(key)?.querySelector('button')?.focus(); });
  };
</script>

<svelte:window onkeydown={onKey} />

{#snippet laneView(l: (typeof lanes)[number])}
  <section class="lane {l.id}" class:empty={l.lane.count === 0 && l.lane.rows === 0} id={'lane-' + l.id} data-lane={l.id} aria-labelledby={'word-' + l.id}>
    <header>
      <Mark lane={l.id} size="large" />
      <h2 id={'word-' + l.id} tabindex="-1">{l.word}</h2>
    </header>
    <p class="says">{l.lane.count === 0 ? l.none : l.says(l.lane.count)}</p>
    {#if l.lane.rows > 0}<Blocks {c} blocks={l.blocks} selected={at} {toggle} {all} />{/if}
    {#if l.rest > 0 && !all}
      <button class="fold" id={'more-' + l.id} type="button" aria-expanded={l.whole} onclick={() => { void fold(l.id); }}>
        {l.whole ? 'Show fewer under ' + l.word : 'Show ' + String(l.rest) + ' more under ' + l.word}
      </button>
    {/if}
  </section>
{/snippet}

<article>
  <div class="where">
    <button class="back" type="button" onclick={back}>Back to the questions</button>
    <span>{topic.title}</span>
  </div>
  <header class="top">
    <div>
      <h1 id="question" tabindex="-1">{q.text}</h1>
      <p class="shape">
        {count(q.counts.statements, 'statement', 'statements')} from {count(q.counts.passages, 'passage', 'passages')} of the guideline, sorted by the words each one uses.
        Select one to check it against its source.
      </p>
      <p class="further">
        {#each lanes.slice(2).filter((l) => l.lane.count > 0) as l (l.id)}<button class="wide" type="button" onclick={() => { jump('lane-' + l.id, 'word-' + l.id); }}>{l.word} ({l.lane.count})</button>{/each}
        {#if sheet.supersededCount > 0}<button type="button" onclick={() => { jump('old', 'word-old'); }}>No longer applies ({sheet.supersededCount})</button>{/if}
        {#if folded}<button type="button" onclick={() => { all = !all; }}>{all ? 'Show the first statements only' : 'Show every statement'}</button>{/if}
      </p>
    </div>
    <div class="notes">
      <details>
        <summary>These recommendations do not apply {c.exclusions.slice(0, 2).map((e) => 'if ' + e.condition).join(', or ')}, or under {c.exclusions.length - 2} more conditions the guideline states. <span class="open-all">Show all {c.exclusions.length}</span></summary>
        <ul>
          {#each c.exclusions as e (e.condition)}
            <li>If {e.condition}. <span>Stated in {e.sources.map((s) => s.document + ', sentence ' + String(s.sentence)).join('; ')}.</span></li>
          {/each}
        </ul>
      </details>
      <p class="recorded">{recordedNote(c)}</p>
    </div>
  </header>

  {#if missing}<p class="notice" role="status">This answer has no statement at that address. The whole answer is below.</p>{/if}

  <nav class="jump" aria-label="Parts of this answer">
    {#each LANES as l (l.id)}
      <button type="button" aria-current={current === l.id ? 'true' : undefined} onclick={() => { jump('lane-' + l.id, 'word-' + l.id); }}>
        <span class="bar">{#if sheet.lanes[l.id].count > 0}<Mark lane={l.id} />{/if}</span><b>{sheet.lanes[l.id].count}</b> <span class="name">{l.word}</span>
      </button>
    {/each}
  </nav>

  <div class="sheet">
    <div class="column">{#each lanes.slice(0, split) as l (l.id)}{@render laneView(l)}{/each}</div>
    <div class="column">{#each lanes.slice(split) as l (l.id)}{@render laneView(l)}{/each}</div>
  </div>

  {#if sheet.supersededCount > 0}
    <section class="superseded" id="old" aria-labelledby="word-old">
      <h2 id="word-old" tabindex="-1">No longer applies</h2>
      <p class="says">A later law superseded {sheet.supersededCount === 1 ? 'this statement' : 'these ' + String(sheet.supersededCount) + ' statements'}. The recorded run did not prove {sheet.supersededCount === 1 ? 'it' : 'them'}.</p>
      <Blocks {c} blocks={sheet.superseded} selected={at} {toggle} old />
    </section>
  {/if}

  <footer>
    <section aria-labelledby="next">
      <h2 id="next">Related questions</h2>
      <ul>
        {#each nextQuestions as n (n.id)}<li><a href={hashOf({ view: 'question', id: n.id, at: null })}>{n.text}</a></li>{/each}
      </ul>
    </section>
    <section aria-labelledby="about">
      <h2 id="about">About these words</h2>
      {#if ownSentences > 0}<p>{ownSentences === 1 ? '1 statement on this page is the knowledge base’s own sentence' : String(ownSentences) + ' statements on this page are the knowledge base’s own sentences'}, shown word for word without hyphens. The page builds the others from the knowledge base’s logic.</p>
      {:else}<p>The page builds each statement from the knowledge base’s logic.</p>{/if}
      <p class="recorded-end">{recordedNote(c)}</p>
      <p>This demonstration has no clinical use and gives no advice about a real patient.</p>
    </section>
  </footer>
</article>

<style>
  article {
    --pinned: 7.5rem;
  }
  h1,
  h2 {
    margin: 0;
    letter-spacing: -0.02em;
  }
  h1:focus,
  h2:focus {
    outline: none;
  }
  .back,
  .fold,
  .further button {
    border: 0;
    padding: 0.35rem 0;
    background: none;
    color: var(--action);
    font-weight: 650;
    text-align: left;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  .where {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.5rem;
    align-items: baseline;
    margin-bottom: 1rem;
    color: var(--text-muted);
  }
  .back {
    font-size: 0.9375rem;
  }
  .further {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.25rem;
    margin: 0.35rem 0 0;
  }
  .back:focus-visible,
  .fold:focus-visible,
  .further button:focus-visible,
  .jump button:focus-visible,
  summary:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1.25rem 3.5rem;
    align-items: start;
    margin-bottom: 2.25rem;
  }
  h1 {
    font-size: clamp(1.5rem, 2.6vw, 2rem);
    font-weight: 650;
    line-height: 1.2;
    text-wrap: balance;
  }
  .shape {
    max-width: 36rem;
    margin: 0.6rem 0 0;
  }
  .notes {
    display: grid;
    gap: 0.75rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }
  .notes p {
    margin: 0;
    color: var(--text-muted);
  }
  summary {
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .open-all {
    color: var(--action);
    font-weight: 650;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  details[open] .open-all {
    display: none;
  }
  details ul {
    display: grid;
    gap: 0.4rem;
    margin: 0.6rem 0 0;
    border-left: 1px solid var(--border);
    padding: 0 0 0 0.875rem;
    list-style: none;
  }
  details li span {
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .notice {
    margin: 0 0 1.5rem;
    color: var(--warn);
    font-weight: 650;
  }
  .jump,
  .recorded-end {
    display: none;
  }
  .sheet {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 3rem 3.5rem;
    align-items: start;
  }
  .column {
    display: grid;
    gap: 3rem;
    min-width: 0;
  }
  .lane header {
    position: sticky;
    z-index: 1;
    top: 0;
    padding-bottom: 0.25rem;
    background: var(--surface);
  }
  .lane h2 {
    padding-top: 0.625rem;
    font-size: 1.75rem;
    font-weight: 750;
    line-height: 1.15;
  }
  .do h2,
  .dont h2 {
    font-size: clamp(2.75rem, 5.6vw, 4.5rem);
    line-height: 1;
    letter-spacing: -0.045em;
  }
  .do h2 {
    color: var(--action);
  }
  .dont h2 {
    color: var(--warn);
  }
  .says {
    margin: 0.25rem 0 1.25rem;
    color: var(--text-muted);
  }
  /* An empty lane keeps its place and loses its voice: no bar, no colour, one line. */
  .empty .says {
    margin-bottom: 0;
  }
  .empty :global(.mark) {
    height: 0;
    border: 0;
    border-top: 1px solid var(--border);
    background: none;
  }
  .empty h2 {
    color: var(--text-muted);
    font-weight: 400;
  }
  .empty.may h2,
  .empty.know h2 {
    font-size: 1.25rem;
  }
  .fold {
    margin-top: 1rem;
  }
  .superseded {
    margin-top: 3rem;
    border-top: 1px solid var(--border);
    padding-top: 1.25rem;
  }
  .superseded h2 {
    font-size: 1.75rem;
    font-weight: 750;
  }
  .superseded > :global(.blocks) {
    max-width: 44rem;
  }
  footer {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 2rem 3.5rem;
    margin-top: 3.5rem;
    border-top: 1px solid var(--border);
    padding-top: 1.5rem;
  }
  footer h2 {
    margin-bottom: 0.5rem;
    font-size: 1.0625rem;
    font-weight: 700;
    letter-spacing: 0;
  }
  footer ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  footer li {
    padding: 0.25rem 0;
  }
  footer a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }
  footer p {
    max-width: 36rem;
    margin: 0 0 0.6rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  @media (max-width: 60rem) {
    article {
      --pinned: 5rem;
    }
    .top,
    .sheet,
    footer {
      grid-template-columns: minmax(0, 1fr);
    }
    .top {
      gap: 0.75rem;
      margin-bottom: 0.75rem;
    }
    .recorded,
    .further .wide {
      display: none;
    }
    .recorded-end {
      display: block;
    }
    .superseded {
      scroll-margin-top: 4rem;
    }
    .lane {
      scroll-margin-top: 4.75rem;
    }
    .lane header {
      position: static;
    }
    .jump {
      position: sticky;
      z-index: 2;
      top: 0;
      display: grid;
      grid-template-columns: 2.1fr 3fr 2.9fr 4.6fr;
      gap: 0.5rem;
      margin: 0 0 1.5rem;
      border-bottom: 1px solid var(--border);
      padding: 0.5rem 0;
      background: var(--surface);
    }
    .jump button {
      min-width: 0;
      min-height: 2.75rem;
      border: 0;
      padding: 0;
      background: none;
      color: var(--text-muted);
      font-size: 0.8125rem;
      line-height: 1.3;
      text-align: left;
      white-space: nowrap;
      cursor: pointer;
    }
    .jump .bar {
      display: block;
      height: 0.375rem;
    }
    .jump b {
      display: block;
      margin-top: 0.25rem;
      color: var(--text);
      font-size: 1rem;
    }
    .jump button[aria-current] .name {
      color: var(--text);
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 0.25em;
    }
  }
</style>
