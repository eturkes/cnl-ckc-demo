<script lang="ts">
  // Topic tabs over a short list. Each question shows how its answer splits before it is opened.
  import { hashOf, search, type Catalog, type Question, type Statement } from '../../shared/data.js';
  import { count, LANES, tally } from './lanes.js';
  import Mark from './Mark.svelte';

  let { c, topic, query, pick, type }: { c: Catalog; topic: string; query: string; pick: (topic: string) => void; type: (query: string) => void } = $props();

  const searching = $derived(query.trim() !== '');
  const titles = $derived(new Map(c.topics.map((t) => [t.id, t.title])));
  const terms = $derived(query.toLowerCase().split(/\s+/u).filter(Boolean));
  const matches = $derived((s: Statement) => terms.every((t) => s.text.toLowerCase().includes(t)));
  const found = $derived(searching ? search(c, query) : []);
  const groups = $derived(
    searching
      ? [
          { id: 'named', title: 'In the question or its topic', questions: found.filter((r) => r.inTitle).map((r) => r.question) },
          { id: 'inside', title: 'In the statements of the answer', questions: found.filter((r) => !r.inTitle).map((r) => r.question) },
        ].filter((g) => g.questions.length > 0)
      : [{ id: 'topic', title: '', questions: c.questions.filter((q) => q.topic === topic) }],
  );
  // One scale for every bar: the longest lane of any answer.
  const longest = $derived(Math.max(...c.questions.map((q) => { const t = tally(c, q); return Math.max(t.do, t.dont, t.may, t.know); })));
  const rowOf = (q: Question) => {
    const t = searching ? tally(c, q, matches) : tally(c, q);
    const none = t.do + t.dont + t.may + t.know === 0;
    return { t, note: !searching || !none ? '' : t.example > 0 ? 'The words stand in a list of examples only.' : t.old > 0 ? 'The words stand in a statement that no longer applies.' : '' };
  };

  let tabs: HTMLButtonElement[] = $state([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const last = c.topics.length - 1;
    const to = e.key === 'ArrowRight' ? (i === last ? 0 : i + 1) : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (to === null) return;
    e.preventDefault();
    pick(c.topics[to]!.id);
    tabs[to]?.focus();
  };
</script>

<header>
  <div>
    <h1 id="list-title" tabindex="-1">Prepared questions</h1>
    <p>{c.counts.questions} questions about the CDC 2022 opioid guideline. Each answer sorts what the guideline states: should, should not, may and good to know.</p>
  </div>
  <div class="find">
    <label for="find">Find a prepared question</label>
    <input id="find" type="search" autocomplete="off" value={query} oninput={(e) => { type(e.currentTarget.value); }} aria-describedby="find-help" />
    <p id="find-help">This filters the prepared questions and their answers. It does not answer new questions.</p>
  </div>
</header>

<div class="tabs" role="tablist" aria-label="Topics">
  {#each c.topics as t, i (t.id)}
    {@const on = !searching && t.id === topic}
    <button
      bind:this={tabs[i]}
      type="button"
      role="tab"
      id={'tab-' + t.id}
      aria-selected={on}
      aria-controls="questions"
      tabindex={t.id === topic ? 0 : -1}
      onclick={() => { pick(t.id); }}
      onkeydown={(e) => { onKey(e, i); }}>{t.title}</button
    >
  {/each}
</div>

<div class="panel" id="questions" role="tabpanel" aria-labelledby={searching ? 'found' : 'tab-' + topic}>
  <p class="found" id="found" role="status">
    {#if searching}{found.length === 0 ? 'No prepared question or answer contains “' + query.trim() + '”.' : count(found.length, 'prepared question or its answer contains', 'prepared questions or their answers contain') + ' “' + query.trim() + '”.'}{/if}
  </p>
  {#if searching && found.length === 0}
    <p class="nothing">Try one shorter word, or open a topic above.</p>
  {:else}
    <div class="head" aria-hidden="true">
      <span class="unit">{searching ? 'Number of statements that contain it' : 'Number of statements in the answer'}</span>
      {#each LANES as l (l.id)}<span class="col">{l.word}<Mark lane={l.id} /></span>{/each}
    </div>
  {/if}
  {#each groups as g (g.id)}
    {#if g.title !== ''}<h2>{g.title}</h2>{/if}
    <ul>
      {#each g.questions as q (q.id)}
        {@const row = rowOf(q)}
        <li>
          <a href={hashOf({ view: 'question', id: q.id, at: null })} id={'q-' + q.id}>
            <span class="text">
              <span class="words">{q.text}</span>
              {#if searching}<small>{titles.get(q.topic)}{row.note === '' ? '' : '. ' + row.note}</small>
              {:else if q.core}<small>A good first question</small>{/if}
            </span>
            {#each LANES as l (l.id)}
              <span class="cell" class:zero={row.t[l.id] === 0}>
                <span class="n">{row.t[l.id]}</span><span class="name">{l.word}</span>
                <span class="bar">{#if row.t[l.id] > 0}<Mark lane={l.id} width={'max(0.375rem, ' + String(Math.round((row.t[l.id] / longest) * 100)) + '%)'} />{/if}</span>
              </span>
            {/each}
          </a>
        </li>
      {/each}
    </ul>
  {/each}
</div>

<style>
  header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 26rem);
    gap: 1.25rem 3.5rem;
    align-items: end;
    margin-bottom: 1.75rem;
  }
  h1 {
    margin: 0;
    font-size: clamp(1.75rem, 2.6vw, 2rem);
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }
  h1:focus {
    outline: none;
  }
  header p {
    max-width: 38rem;
    margin: 0.5rem 0 0;
    color: var(--text-muted);
  }
  label {
    display: block;
    margin-bottom: 0.35rem;
    font-weight: 650;
  }
  input {
    width: 100%;
    height: 2.75rem;
    border: 1px solid var(--border);
    border-radius: 0;
    padding: 0 0.75rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 1rem;
  }
  .find p {
    margin-top: 0.35rem;
    font-size: 0.8125rem;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 1px;
    border: 1px solid var(--border);
    background: var(--border);
  }
  .tabs button {
    min-height: 3.5rem;
    border: 0;
    padding: 0.5rem 0.75rem;
    background: var(--surface);
    color: var(--text);
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }
  .tabs button:hover {
    background: var(--surface-raised);
    color: var(--action);
  }
  .tabs button[aria-selected='true'] {
    background: var(--action);
    color: var(--action-text);
    font-weight: 650;
  }
  .tabs button:focus-visible,
  input:focus-visible,
  a:focus-visible {
    z-index: 1;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .panel {
    margin-top: 1.25rem;
  }
  .found {
    margin: 0;
    font-weight: 650;
  }
  .nothing {
    margin: 0.35rem 0 0;
  }
  .head,
  a {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(4, 6.25rem);
    column-gap: 1.25rem;
  }
  .head {
    align-items: start;
    padding: 0.35rem 0 0.5rem;
    font-size: 0.8125rem;
    font-weight: 650;
  }
  .unit {
    color: var(--text-muted);
    font-weight: 400;
    text-align: right;
  }
  h2 {
    margin: 0.75rem 0 0.35rem;
    font-size: 0.9375rem;
    font-weight: 700;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  a {
    position: relative;
    align-items: center;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    padding: 0.625rem 0;
    color: var(--text);
    text-decoration: none;
  }
  a:focus-visible {
    outline-offset: 0.375rem;
  }
  a:hover {
    background: var(--surface-raised);
    box-shadow: 0 0 0 0.75rem var(--surface-raised);
    z-index: 1;
  }
  a:hover .words {
    color: var(--action);
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .words {
    display: block;
    font-size: 1.125rem;
    font-weight: 500;
    line-height: 1.35;
    text-wrap: pretty;
  }
  small {
    display: block;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }
  .cell {
    display: grid;
    gap: 0.15rem;
    font-variant-numeric: tabular-nums;
  }
  .col {
    display: grid;
    gap: 0.3rem;
  }
  .bar {
    height: 0.375rem;
  }
  .n {
    font-weight: 650;
    line-height: 1.2;
  }
  .zero .n {
    color: var(--text-muted);
    font-weight: 400;
  }
  .name {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  @media (max-width: 60rem) {
    header {
      grid-template-columns: minmax(0, 1fr);
    }
    .tabs {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .tabs button {
      min-height: 3rem;
      padding: 0.4rem 0.6rem;
      font-size: 0.875rem;
    }
    .head {
      display: block;
    }
    .col {
      display: none;
    }
    .unit {
      text-align: left;
    }
    a {
      grid-template-columns: 2.1fr 3fr 2.9fr 4.6fr;
      gap: 0.5rem;
      padding: 0.75rem 0;
    }
    .text {
      grid-column: 1 / -1;
    }
    .cell {
      display: block;
      font-size: 0.8125rem;
      line-height: 1.35;
      white-space: nowrap;
    }
    .name {
      position: static;
      width: auto;
      height: auto;
      margin-left: 0.25rem;
      color: var(--text-muted);
      clip-path: none;
    }
    .bar {
      display: block;
      margin-top: 0.15rem;
    }
  }
  @media (min-width: 40rem) and (max-width: 60rem) {
    .tabs {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
