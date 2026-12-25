<script lang="ts">
  import { search, type Catalog } from '../../shared/data.js';
  import { BESIDE, COLUMNS, MOMENTS, plural, profile, questionsOf, topicOf, TURNED } from './course.js';

  interface Props {
    c: Catalog;
    query: string;
    opened: ReadonlySet<string>;
    onOpened: (next: ReadonlySet<string>) => void;
    onQuery: (query: string) => void;
  }
  let { c, query, opened, onOpened, onQuery }: Props = $props();

  const LINE = profile(82, 96);
  const finding = $derived(query.trim() !== '');
  const results = $derived(search(c, query));
  const matches = $derived(Map.groupBy(results, (r) => r.question.topic));
  const everything = $derived(c.topics.every((t) => opened.has(t.id)));

  const rows = (topic: string) => {
    if (finding) return (matches.get(topic) ?? []).map((r) => ({ q: r.question, note: why(r), heavy: r.inTitle }));
    const all = questionsOf(c, topic);
    return (opened.has(topic) ? all : all.filter((q) => q.core)).map((q) => ({ q, note: '', heavy: q.core && opened.has(topic) }));
  };
  const why = (r: { question: { text: string }; hits: number; inTitle: boolean }): string => {
    const terms = query.toLowerCase().split(/\s+/u).filter(Boolean);
    const named = r.inTitle ? (terms.every((t) => r.question.text.toLowerCase().includes(t)) ? 'the question' : 'the topic') : '';
    const inside = r.hits > 0 ? plural(r.hits, 'statement') : '';
    return 'In ' + [named, inside].filter(Boolean).join(' and ');
  };
  const rest = (topic: string): number => questionsOf(c, topic).filter((q) => !q.core).length;
  const toggle = (topic: string): void => {
    const next = new Set(opened);
    if (!next.delete(topic)) next.add(topic);
    onOpened(next);
  };
  const found = (topic: string): number => matches.get(topic)?.length ?? 0;
</script>

{#snippet block(topic: string, beside: boolean)}
  {@const turned = TURNED[topic]}
  {@const list = rows(topic)}
  <section class="topic" class:beside class:none={finding && list.length === 0} aria-labelledby={'t-' + topic}>
    <span class="gutter" aria-hidden="true">
      {#if turned}
        <svg viewBox="0 0 36 100" preserveAspectRatio="none">
          {#if turned.area}<path class="area" d={turned.area} />{/if}
          {#if turned.other}<path class="other" d={turned.other} />{/if}
          <path class="line" d={turned.line} />
        </svg>
      {:else}
        <svg viewBox="0 0 36 100" preserveAspectRatio="none"><path class="other" d="M4 0V100" /></svg>
      {/if}
      <i style:left={String(turned?.node ?? 4) + 'px'}></i>
    </span>
    <h2 id={'t-' + topic}>{topicOf(c, topic).title}</h2>
    {#if list.length > 0}
      <ul>
        {#each list as { q, note, heavy } (q.id)}
          <li>
            <a id={'q-' + q.id} class:heavy href={'#q=' + q.id}>{q.text}</a>
            {#if note}<small>{note}</small>{/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if finding}
      {#if list.length === 0}<p class="empty">No match</p>{/if}
    {:else}
      <button type="button" aria-expanded={opened.has(topic)} onclick={() => { toggle(topic); }}>
        {opened.has(topic) ? 'Show fewer questions' : 'Show ' + plural(rest(topic), 'more question')}
        <span class="visually-hidden">: {topicOf(c, topic).title}</span>
      </button>
    {/if}
  </section>
{/snippet}

<main>
  <div class="scene">
    <svg class="course" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="area" d={LINE.area} />
      <path class="other" d={LINE.without + LINE.onward} />
      <path class="line" d={LINE.line} />
    </svg>
    {#each LINE.nodes as n (n.topic)}
      <span class="drop" aria-hidden="true" style:left={String((n.x / COLUMNS) * 100) + '%'} style:top={String(n.y) + '%'}>
        <i class:count={found(n.topic) > 0} class:quiet={finding && found(n.topic) === 0}>{found(n.topic) || ''}</i>
      </span>
    {/each}
    <span class="tag on" aria-hidden="true">On opioid therapy</span>
    <span class="tag off" aria-hidden="true">Without opioid therapy</span>
    <span class="tag acute" aria-hidden="true">Acute</span>
    <span class="tag chronic" aria-hidden="true">Subacute or chronic</span>
    <span class="tag stay" aria-hidden="true">Continue</span>
    <span class="tag taper" aria-hidden="true">Taper</span>

    <header>
      <h1>Questions along the course of care</h1>
      <p>Find the moment, then the question. Each answer shows what the knowledge base states and the words of the CDC 2022 guideline behind it. The line is only a sketch of the opioid dose: no measured data and no dosing guidance.</p>
      <div class="field">
        <label for="filter">Filter the {c.counts.questions} prepared questions</label>
        <input
          id="filter"
          type="search"
          autocomplete="off"
          placeholder="For example: naloxone"
          value={query}
          oninput={(e) => { onQuery(e.currentTarget.value); }}
        />
      </div>
      <p class="status" role="status">
        {#if finding && results.length > 0}
          {plural(results.length, 'question')} of {c.counts.questions} {results.length === 1 ? 'matches' : 'match'}. Closest match:
          <a href={'#q=' + results[0]!.question.id}>{results[0]!.question.text}</a>
        {:else if finding}
          No prepared question matches “{query}”. Try one word, or ask in your own words in the chat above.
        {:else}
          The field searches the questions and their statements. To ask in your own words, use the chat above.
        {/if}
      </p>
    </header>
  </div>

  <div class="columns" class:split={!finding && opened.has('chronic-pain')}>
    {#each MOMENTS as topics (topics[0])}
      <div class="moment">
        {#each topics as topic (topic)}{@render block(topic, false)}{/each}
      </div>
    {/each}
  </div>

  <div class="besides">
    <div class="lines" aria-hidden="true">
      {#each BESIDE as topic, i (topic)}
        <b style:top={String(i * 7) + 'px'}></b>
        <span class="drop" style:left={String(((i + 1) / COLUMNS) * 100) + '%'} style:top={String(i * 7) + 'px'}>
          <i class:count={found(topic) > 0} class:quiet={finding && found(topic) === 0}>{found(topic) || ''}</i>
        </span>
      {/each}
    </div>
    <div class="columns">
      <div class="moment aside">
        <h2>Beside the path</h2>
        <p>These topics can matter at every moment.</p>
      </div>
      {#each BESIDE as topic (topic)}
        <div class="moment">{@render block(topic, true)}</div>
      {/each}
    </div>
  </div>

  <footer>
    {#if !finding}
      <button type="button" onclick={() => { onOpened(everything ? new Set() : new Set(c.topics.map((t) => t.id))); }}>
        {everything ? 'Show only the ' + String(c.counts.core) + ' starting questions' : 'Show all ' + String(c.counts.questions) + ' questions on the path'}
      </button>
    {/if}
    <p>This page demonstrates a knowledge base and gives no advice about a real patient.</p>
  </footer>
</main>

<style>
  main { width: min(100% - 4.5rem, 76rem); margin: 0 auto; padding: 2rem 0 3rem; }
  h1 { margin: 0; font-size: 2.25rem; font-weight: 680; line-height: 1.08; letter-spacing: -0.028em; text-wrap: balance; }
  h2 { margin: 0; font-size: 1rem; font-weight: 700; line-height: 1.25; text-wrap: balance; }
  a { color: var(--text); text-decoration: underline; text-decoration-color: var(--border); text-underline-offset: 0.2em; }
  a:hover { color: var(--action); text-decoration-color: currentColor; }

  .line, .other, .area { fill: none; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .line { stroke: var(--action); stroke-width: 4px; }
  .other { stroke: var(--border); stroke-width: 1.5px; }
  .area { fill: var(--action); opacity: 0.09; shape-rendering: crispEdges; }

  .scene { position: relative; padding: 0.5rem 0 7.25rem; }
  .course { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; view-transition-name: course; }
  header { position: relative; width: 47%; }
  header p { margin: 0.75rem 0 0; color: var(--text-muted); max-width: 34rem; }
  .field { margin-top: 1.1rem; }
  label { display: block; font-size: 0.9375rem; font-weight: 700; }
  input {
    width: min(100%, 27rem); min-height: 2.75rem; margin-top: 0.35rem; padding: 0 0.8rem;
    border: 1.5px solid var(--border); border-radius: 3px; background: var(--surface-raised); color: var(--text); font-size: 1rem;
  }
  input::placeholder { color: var(--text-muted); opacity: 1; }
  header .status { margin-top: 0.45rem; font-size: 0.875rem; min-height: 2.7em; }

  .drop { position: absolute; bottom: 0; border-left: 2px solid var(--action); margin-left: -1px; }
  .drop i {
    position: absolute; top: 0; left: -1px; display: grid; place-items: center; width: 17px; height: 17px;
    border: 4px solid var(--action); border-radius: 50%; background: var(--surface); translate: -50% -50%;
    font-size: 0.8125rem; font-style: normal; font-weight: 750; line-height: 1;
  }
  .drop i.count { width: 26px; height: 26px; border-width: 0; background: var(--action); color: var(--action-text); }
  .drop i.quiet { width: 11px; height: 11px; border-width: 2px; border-color: var(--border); }
  .drop:has(.quiet) { border-color: var(--border); }

  .tag { position: absolute; font-size: 0.8125rem; line-height: 1.2; color: var(--text-muted); }
  .on { left: calc(66.67% + 0.9rem); top: 19%; color: var(--text); font-weight: 650; }
  .off { left: calc(53% + 0.1rem); top: calc(89% + 0.5rem); max-width: 12.6%; }
  .acute { left: 0.95rem; top: calc(82% + 0.3rem); }
  .chronic { left: 0.95rem; bottom: calc(4% + 0.3rem); }
  .stay { right: 0; bottom: calc(88% + 0.4rem); }
  .taper { right: 2.6rem; top: 34%; }

  .columns { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .topic { position: relative; padding: 0.35rem 1.25rem 0 0.95rem; }
  .moment { position: relative; padding-bottom: 1.5rem; }
  .moment .topic + .topic { margin-top: 1.4rem; }
  .topic::before { content: ''; position: absolute; left: -1px; top: 0; bottom: 0.7rem; border-left: 2px solid var(--action); }
  .topic:not(:last-child)::before { bottom: -1.4rem; }
  .beside::before, .none::before { border-color: var(--border); }
  .gutter { display: none; }

  ul { list-style: none; margin: 0.55rem 0 0; padding: 0; }
  li { position: relative; margin-top: 0.6rem; font-size: 0.9375rem; line-height: 1.38; }
  li::before { content: ''; position: absolute; left: calc(-0.95rem - 3.5px); top: 0.45em; width: 7px; height: 7px; border-radius: 50%; background: var(--action); }
  .beside li::before { background: var(--border); }
  .heavy { font-weight: 660; }
  small { display: block; margin-top: 0.1rem; color: var(--text-muted); font-size: 0.8125rem; }
  .empty { margin: 0.35rem 0 0; color: var(--text-muted); font-size: 0.875rem; }
  .none h2 { color: var(--text-muted); font-weight: 500; }

  button { border: 0; background: none; color: var(--action); cursor: pointer; }
  .topic button { margin: 0.55rem 0 0 -0.3rem; padding: 0.25rem 0.3rem; font-size: 0.875rem; font-weight: 620; text-align: left; }
  button:hover { text-decoration: underline; text-underline-offset: 0.2em; }

  /* Two topics share the first moment. The longer one, once open, takes the room under its two neighbours. */
  @media (min-width: 62rem) {
    .split .moment:first-child { display: contents; }
    .split .moment:first-child .topic { grid-area: 1 / 1; padding-bottom: 1.4rem; }
    .split .moment:first-child .topic + .topic { grid-area: 2 / 1 / 3 / 4; margin: 0; padding-bottom: 0; }
    .split .moment:first-child .topic + .topic ul { columns: 3; column-gap: 1.6rem; margin-top: 0; }
    .split .moment:first-child .topic + .topic li { break-inside: avoid; margin: 0; padding-top: 0.6rem; }
    .split .moment:first-child .topic + .topic li::before { top: 1.05em; }
    .split .moment:first-child .topic + .topic li:nth-child(n + 4)::before { left: -0.8rem; }
    .split .moment:nth-child(2) { grid-area: 1 / 2; }
    .split .moment:nth-child(3) { grid-area: 1 / 3; }
    .split .moment:nth-child(4) { grid-area: 1 / 4 / 3 / 5; }
    .split .moment:nth-child(5) { grid-area: 1 / 5 / 3 / 6; }
    .split .moment:nth-child(6) { grid-area: 1 / 6 / 3 / 7; }
  }

  .besides { margin-top: 1rem; }
  .lines { position: relative; height: 46px; }
  .lines b { position: absolute; left: 0; right: 0; border-top: 1.5px solid var(--border); }
  .lines .drop { z-index: 1; border-color: var(--border); }
  .lines .drop i:not(.count) { width: 11px; height: 11px; border-width: 2px; border-color: var(--border); }
  .aside h2 { padding-top: 0.35rem; }
  .aside p { margin: 0.3rem 1rem 0 0; color: var(--text-muted); font-size: 0.875rem; }

  footer { margin-top: 0.75rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 2rem; }
  footer button { min-height: 2.75rem; padding: 0 1.1rem; border: 1.5px solid var(--action); border-radius: 3px; font-weight: 650; }
  footer p { flex: 1 1 24rem; margin: 0; max-width: 46rem; color: var(--text-muted); font-size: 0.875rem; }

  @media (max-width: 61.99rem) {
    main { width: min(100% - 2rem, 40rem); padding-top: 1.25rem; }
    h1 { font-size: 1.875rem; }
    .scene { padding-bottom: 1.25rem; }
    .course, .scene .drop, .tag, .lines { display: none; }
    header { width: auto; }
    header .status { min-height: 0; }
    input { width: 100%; }
    .columns { display: block; }
    .moment { padding: 0; }
    .topic, .moment .topic + .topic { margin: 0; padding: 0 0 1.35rem 3.25rem; }
    .topic::before, li::before { display: none; }
    h2 { font-size: 1.0625rem; }
    li { font-size: 1rem; }
    .topic a { display: inline-block; padding: 0.15rem 0; }
    .topic button { min-height: 2.5rem; margin-top: 0.2rem; font-size: 0.9375rem; }

    .gutter { display: block; position: absolute; left: 0; top: 0.68rem; bottom: -0.68rem; width: 36px; }
    .moment:last-child .topic:last-child .gutter { bottom: 0.9rem; }
    .gutter svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .gutter i { position: absolute; top: 0; width: 15px; height: 15px; border: 3.5px solid var(--action); border-radius: 50%; background: var(--surface); translate: -50% -50%; }
    .beside .gutter i { width: 11px; height: 11px; border-width: 2px; border-color: var(--border); }
    .none .gutter i { border-color: var(--border); }
    .besides { margin-top: 1.25rem; }
    .aside { padding: 1.25rem 0 1rem; border-top: 1.5px solid var(--border); }
    .aside h2 { padding: 0; font-size: 1.25rem; }
    footer button { width: 100%; }
  }
</style>
