<script lang="ts">
  import { go, hashOf, search, type Catalog } from '../../shared/data.js';
  import { firstPage, jump } from './reading.js';

  let { catalog, query }: { catalog: Catalog; query: string } = $props();
  let field: HTMLInputElement;
  const filtering = $derived(query.trim().length > 0);
  const rows = $derived(filtering ? search(catalog, query) : catalog.questions.map(question => ({ question, hits: 0, inTitle: true })));
  const topics = $derived([...Map.groupBy(rows, r => r.question.topic)].map(([id, entries]) => ({
    id, entries, title: catalog.topics.find(t => t.id === id)!.title,
  })));

  function filter(value: string) {
    go(value ? { view: 'find', query: value } : { view: 'start' }, true);
  }
  function clear() {
    filter('');
    field.focus();
  }
</script>

<header>
  <div>
    <h1 id="top" tabindex="-1">Question index</h1>
    <p>{catalog.questions.length} prepared questions in {catalog.topics.length} topics. <span>Start with the {catalog.counts.core} in <strong>bold</strong>.</span></p>
  </div>
  <div class="tools">
    <label>
      Filter prepared questions
      <span class="field">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="10" cy="10" r="6.5" /><path d="M15 15l6 6" />
        </svg>
        <input type="search" placeholder="Topic, question or answer" bind:this={field} value={query}
          oninput={event => filter(event.currentTarget.value)} />
      </span>
    </label>
    <select aria-label="Jump to a topic" disabled={!topics.length}
      onchange={event => { jump('topic-' + event.currentTarget.value); event.currentTarget.value = ''; }}>
      <option value="" disabled selected>Jump to a topic</option>
      {#each topics as topic (topic.id)}<option value={topic.id}>{topic.title}</option>{/each}
    </select>
  </div>
</header>

<div class="key muted">
  <span role="status">
    {#if filtering}
      <strong>{rows.length} {rows.length === 1 ? 'match' : 'matches'}</strong>
      <button onclick={clear}>Clear filter</button>
    {:else}
      Not for clinical use.
    {/if}
  </span>
  {#if rows.length}<span>Numbers show the first page cited (PDF).</span>{/if}
</div>
{#if !rows.length}
  <p class="empty">No prepared question matches this filter. Try fewer words or clear the filter.</p>
{:else}
  <div class="columns">
    {#each topics as topic (topic.id)}
      <section>
        <h2 class="tab" id={'topic-' + topic.id} tabindex="-1">{topic.title}</h2>
        <ul>
          {#each topic.entries as { question, hits, inTitle } (question.id)}
            <li>
              <a href={hashOf({ view: 'question', id: question.id, at: null })} id={'q-' + question.id}>
                <span class="entry">
                  <span class="wording" class:core={question.core}>{question.text}</span>
                  <span class="folio"><span class="sr-only">First PDF page </span>{firstPage(catalog, question)}</span>
                </span>
                {#if !inTitle}<span class="match">In {hits} {hits === 1 ? 'statement' : 'statements'}</span>{/if}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
  <button onclick={() => jump('top')}>Back to the top</button>
{/if}

<style>
  header, .tools, .key { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .875rem; align-items: end; }
  h1 { font-size: clamp(1.9rem, 3.5vw, 2.875rem); margin-bottom: .45rem; }
  header p { font-size: 1.0625rem; text-wrap: balance; }
  .tools { gap: .75rem; flex: 1 1 auto; max-width: 39rem; }
  label { flex: 1 1 15rem; font-weight: 650; }
  .field { display: block; position: relative; margin-top: .3rem; }
  svg { position: absolute; top: 50%; transform: translateY(-50%); left: .75rem; width: 1.25rem; color: var(--text-muted); }
  select, input {
    border: 1px solid var(--border);
    background: var(--surface-raised);
    color: var(--text);
    border-radius: .25rem;
    padding: .55rem .8rem;
    min-height: 2.8rem;
    width: 100%;
    font: 400 1rem/1.35 var(--font-ui);
  }
  select { color: var(--action); font-weight: 625; flex: 0 1 11rem; }
  input { padding-left: 2.6rem; }
  input::placeholder { color: var(--text-muted); }
  .key { font-size: .9375rem; margin: .65rem 0 1.6rem; gap: .25rem; align-items: center; }
  .key button { margin-left: .6rem; }
  .empty { font-size: 1.1rem; max-width: 42rem; }
  .columns { columns: 3; column-gap: clamp(1.75rem, 3.6vw, 3.75rem); }
  section { break-inside: avoid; padding-bottom: 2rem; }
  h2 { scroll-margin-top: 1rem; }
  ul { list-style: none; padding: .45rem 0 0; }
  a { display: block; text-decoration: none; padding: .43rem 0; line-height: 1.32; }
  .entry { display: flex; align-items: last baseline; gap: .4rem; }
  .wording { flex: 1; overflow: hidden; color: var(--text); font-weight: 405; text-wrap: balance; }
  .wording::after {
    content: '';
    display: inline-block;
    width: 100%;
    margin-right: -100%;
    margin-left: .35rem;
    border-bottom: 2px dotted var(--border);
    vertical-align: .13em;
  }
  .core { font-weight: 745; }
  .folio { font-weight: 620; font-variant-numeric: tabular-nums; }
  .match { display: block; font-size: .875rem; color: var(--text-muted); margin-top: .18rem; }
  a:hover .wording, a:focus-visible .wording { color: var(--action); text-decoration: underline; }
  @media (max-width: 64rem) {
    .columns { columns: 2; }
    .tools { max-width: 100%; }
  }
  @media (max-width: 43rem) {
    .columns { columns: auto; }
    section { padding-bottom: 1.4rem; }
    .key { margin-bottom: 1.1rem; }
    .tools { gap: .5rem; }
    header p span { display: block; margin-top: .1rem; }
    select { flex-grow: 1; }
    a { padding-block: .58rem; }
  }
</style>
