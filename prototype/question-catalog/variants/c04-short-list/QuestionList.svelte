<script lang="ts">
  import { hashOf, search, type Catalog, type Question } from '../../shared/data.js';
  import DepthScale, { type Stop } from './DepthScale.svelte';
  import { count } from './text.js';

  interface Props {
    c: Catalog;
    query: string;
    /** Topics whose further questions show. */
    opened: Set<string>;
    onopen: (topics: string[]) => void;
    /** Whether a search shows the further questions too. */
    wide: boolean;
    onwide: (wide: boolean) => void;
    onquery: (query: string) => void;
  }
  let { c, query, opened, onopen, wide, onwide, onquery }: Props = $props();

  const byId = $derived(new Map(c.questions.map((q) => [q.id, q])));
  const topics = $derived(c.topics.map((t) => {
    const all = t.questions.map((id) => byId.get(id)!);
    return { ...t, core: all.filter((q) => q.core), further: all.filter((q) => !q.core) };
  }));
  const title = $derived(new Map(c.topics.map((t) => [t.id, t.title])));
  const core = $derived(c.questions.filter((q) => q.core).length);
  const further = $derived(c.questions.length - core);

  const terms = $derived(query.toLowerCase().split(/\s+/u).filter(Boolean));
  const searching = $derived(terms.length > 0);
  const found = $derived(search(c, query));
  const results = $derived(found.filter((r) => wide || r.question.core));
  const groups = $derived([
    { name: 'Named in the question or its topic', rows: results.filter((r) => r.inTitle) },
    { name: 'Named in the answer', rows: results.filter((r) => !r.inTitle) },
  ].filter((g) => g.rows.length > 0));

  const stops = $derived.by((): Stop[] => {
    if (searching) {
      const short = found.filter((r) => r.question.core).length;
      return [
        { value: 'short', label: 'Short list', detail: short === 1 ? '1 match' : String(short) + ' matches', count: short, fill: 1 },
        { value: 'all', label: 'Every question', detail: String(found.length - short) + ' more', count: found.length - short, fill: wide ? 1 : 0 },
      ];
    }
    const open = topics.filter((t) => opened.has(t.id)).reduce((n, t) => n + t.further.length, 0);
    return [
      { value: 'short', label: 'Short list', detail: count(core, 'question'), count: core, fill: 1 },
      { value: 'all', label: 'Every question', detail: String(further) + ' more', count: further, fill: open / further },
    ];
  });
  const value = $derived((searching ? wide : opened.size === c.topics.length) ? 'all' : 'short');
  const pick = (v: string): void => {
    if (searching) onwide(v === 'all');
    else onopen(v === 'all' ? c.topics.map((t) => t.id) : []);
  };

  /** The question cut at the searched words. */
  const cut = (text: string): { t: string; hit: boolean }[] => {
    const lower = text.toLowerCase();
    const hits = terms.flatMap((w) => { const at = lower.indexOf(w); return at === -1 ? [] : [[at, at + w.length] as const]; });
    const cuts = [...new Set([0, text.length, ...hits.flat()])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((from, i) => ({ t: text.slice(from, cuts[i + 1]), hit: hits.some(([a, b]) => from >= a && from < b) }));
  };
  const href = (q: Question): string => hashOf({ view: 'question', id: q.id, at: null });
  const toFirst = (e: SubmitEvent): void => {
    e.preventDefault();
    document.querySelector<HTMLElement>('.results a')?.focus();
  };
  const toggle = (id: string): void => { onopen(opened.has(id) ? [...opened].filter((x) => x !== id) : [...opened, id]); };
</script>

<div class="top">
  <div>
    <h1 tabindex="-1">Prepared questions</h1>
    <p>Prolog answers each question from CDC’s 2022 opioid guideline. A short list of {core} questions comes first, and each topic holds more.</p>
  </div>
  <form role="search" onsubmit={toFirst}>
    <label for="find">Find a prepared question</label>
    <input id="find" type="search" autocomplete="off" spellcheck="false" value={query} oninput={(e) => { onquery(e.currentTarget.value); }} />
    <p>This field searches the {c.questions.length} prepared questions and their answers. Ask a question of your own in the chat.</p>
  </form>
</div>

<div class="split">
  <div class="rail">
    <DepthScale legend={searching ? 'Where to look' : 'How many questions to list'} name="list" {stops} {value} onpick={pick} />
  </div>

  {#if searching}
    <div class="results">
      <p class="summary" role="status">“{query.trim()}” appears in {results.length === 0 ? (found.length > 0 ? 'no question on the short list or its answer' : 'none of the prepared questions or their answers') : count(results.length, 'prepared question') + ' or ' + (results.length === 1 ? 'its answer' : 'their answers')}.</p>
      {#if results.length === 0}
        <p>{#if found.length > 0}Select Every question to see {found.length === 1 ? 'the one match' : 'all ' + String(found.length) + ' matches'}.{:else}Try one word, such as a medicine or a condition, or ask in the chat.{/if}</p>
        <button type="button" class="more" onclick={() => { onquery(''); }}>Clear the search</button>
      {/if}
      {#each groups as g (g.name)}
        <section>
          <h2>{g.name}</h2>
          <ul>
            {#each g.rows as r (r.question.id)}
              <li>
                <a href={href(r.question)} data-q={r.question.id}>{#each cut(r.question.text) as p, i (i)}{#if p.hit}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</a>
                <span class="about">{title.get(r.question.topic)}{r.hits > 0 ? ', ' + count(r.hits, 'statement') : ''}</span>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {:else}
    <div class="topics">
      {#each topics as t (t.id)}
        {@const open = opened.has(t.id)}
        <section class="topic" aria-labelledby={'topic-' + t.id}>
          <h2 id={'topic-' + t.id}>{t.title}</h2>
          <ul id={'list-' + t.id}>
            {#each t.core as q (q.id)}<li class="core"><a href={href(q)} data-q={q.id}>{q.text}</a></li>{/each}
            {#if open}{#each t.further as q (q.id)}<li><a href={href(q)} data-q={q.id}>{q.text}</a></li>{/each}{/if}
          </ul>
          <button type="button" class="more" aria-expanded={open} aria-controls={'list-' + t.id} onclick={() => { toggle(t.id); }}>
            {open ? 'Show fewer' : 'Show ' + String(t.further.length) + ' more'}<span class="unseen"> on {t.title.toLowerCase()}</span>
          </button>
        </section>
      {/each}
    </div>
  {/if}
</div>

<footer>
  <p>This demo has no clinical use. It shows what the guideline states and advises on no patient.</p>
</footer>

<style>
  .top {
    display: grid;
    gap: 1.25rem 3.25rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(1.625rem, 1.2rem + 1.8vw, 2.25rem);
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }

  h1:focus {
    outline: none;
  }

  .top p {
    max-width: 38rem;
    margin: 0.5rem 0 0;
    color: var(--text-muted);
  }

  form {
    display: grid;
    align-content: start;
  }

  label {
    font-weight: 600;
  }

  input {
    width: 100%;
    margin-top: 0.3rem;
    border: 1px solid var(--border);
    border-radius: 0.3rem;
    padding: 0.55rem 0.75rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 1rem;
  }

  .top form p {
    margin-top: 0.4rem;
    font-size: 0.8125rem;
  }

  .split {
    margin-top: 1.75rem;
  }

  ul {
    display: grid;
    gap: 0.15rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .topic {
    padding-block: 0.6rem;
  }

  .topic h2,
  .results h2 {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.5;
  }

  li a {
    display: inline-block;
    padding-block: 0.15rem;
    color: var(--text);
    font-size: 1rem;
    line-height: 1.4;
    text-decoration-line: underline;
    text-decoration-thickness: 1px;
    text-decoration-color: color-mix(in srgb, var(--border) 45%, transparent);
    text-underline-offset: 0.25em;
  }

  .core a {
    font-weight: 600;
  }

  li a:hover {
    color: var(--action);
    text-decoration-color: currentcolor;
  }

  .more {
    border: 0;
    padding: 0.25rem 0;
    background: none;
    color: var(--action);
    font-size: 0.9375rem;
    cursor: pointer;
  }

  .more:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  a:focus-visible,
  .more:focus-visible,
  input:focus-visible {
    border-radius: 0.1rem;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .unseen {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .summary {
    margin: 0 0 0.5rem;
    font-weight: 600;
  }

  .results section {
    margin-top: 1.25rem;
  }

  .results ul {
    margin-top: 0.4rem;
    gap: 0.6rem;
  }

  .about {
    display: block;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  mark {
    background: none;
    color: var(--action);
    font-weight: 700;
  }

  footer {
    margin-top: 2.5rem;
    border-top: 1px solid var(--border);
    padding-top: 1rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  footer p {
    margin: 0;
  }

  @media (min-width: 60rem) {
    .top {
      grid-template-columns: minmax(0, 1fr) minmax(0, 26rem);
      align-items: end;
    }

    .split {
      display: grid;
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 3.25rem;
      margin-top: 2.25rem;
    }

    .rail {
      position: sticky;
      top: 1.5rem;
      align-self: start;
    }

    .topic {
      display: grid;
      grid-template-columns: 13rem minmax(0, 1fr) auto;
      gap: 0 1.5rem;
      align-items: start;
      padding-block: 0.35rem;
    }

    .topic h2 {
      padding-top: 0.15rem;
    }

    .topic .more {
      padding-top: 0.15rem;
    }

    .results li {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      gap: 0 2rem;
      align-items: baseline;
    }

    .results ul {
      gap: 0.35rem;
    }
  }
</style>
