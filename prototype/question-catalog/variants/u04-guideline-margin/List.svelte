<script lang="ts">
  import { hashOf, KIND_LABEL, pdfHref, search, type Catalog, type Question } from '../../shared/data.js';
  import { count, middle as middleOf, pageRange, placeOf } from './guide.js';
  import type { Scope } from './App.svelte';

  interface Props { c: Catalog; /** The strip page each question stands beside. */ beside: Map<string, number>; query: string | null; scope: Scope; onpoint: (id: string | null) => void; onleave: (id: string) => void; onall: () => void }
  let { c, beside, query, scope, onpoint, onleave, onall }: Props = $props();

  interface Row { q: Question; meta: string }
  interface Group { title: string | null; rows: Row[] }

  const byPlace = (a: Question, b: Question) => beside.get(a.id)! - beside.get(b.id)!;
  const passages = (q: Question): string => count(q.passages.length, 'passage');

  const groups = $derived.by((): Group[] => {
    if (query !== null) {
      const found = search(c, query).sort((a, b) => byPlace(a.question, b.question));
      return [
        { title: 'In the question or its topic', rows: found.filter((r) => r.inTitle).map((r) => ({ q: r.question, meta: passages(r.question) })) },
        { title: 'In the statements of the answer', rows: found.filter((r) => !r.inTitle).map((r) => ({ q: r.question, meta: count(r.hits, 'statement') })) },
      ].filter((g) => g.rows.length > 0);
    }
    if (scope.kind === 'core') return [{ title: null, rows: c.questions.filter((q) => q.core).sort(byPlace).map((q) => ({ q, meta: passages(q) })) }];
    if (scope.kind === 'all') {
      const middle = (ids: string[]): number => middleOf(ids.map((id) => beside.get(id)!))!;
      return [...c.topics].sort((a, b) => middle(a.questions) - middle(b.questions)).map((t) => ({
        title: t.title,
        rows: c.questions.filter((q) => q.topic === t.id).sort(byPlace).map((q) => ({ q, meta: passages(q) })),
      }));
    }
    const held = new Set(scope.kind === 'part' ? scope.part.passages.map((p) => p.id) : [scope.passage.id]);
    const here = (q: Question) => q.passages.filter((id) => held.has(id)).length;
    return [{
      title: null,
      rows: c.questions.filter((q) => here(q) > 0).sort((a, b) => here(b) - here(a) || byPlace(a, b))
        .map((q) => ({ q, meta: scope.kind === 'part' ? String(here(q)) + ' of ' + passages(q) : passages(q) })),
    }];
  });
  const total = $derived(groups.reduce((n, g) => n + g.rows.length, 0));
</script>

<p class="sr" role="status">{count(total, 'question')}{query === null ? '' : (total === 1 ? ' matches ' : ' match ') + query}</p>

{#if query !== null}
  {#if total === 0}
    <div class="empty">
      <h2>No prepared question holds “{query}”</h2>
      <p>Try one plain word, such as naloxone. To ask in your own words, use the chat above this section.</p>
      <button type="button" onclick={onall}>Show all {c.counts.questions} questions</button>
    </div>
  {:else}
    <h2>{count(total, 'prepared question')} with “{query}”</h2>
  {/if}
{:else if scope.kind === 'part'}
  <h2>{scope.part.title}, {pageRange(scope.part.from, scope.part.to)}</h2>
  <p class="note">{count(total, 'question')} {total === 1 ? 'draws' : 'draw'} on its {count(scope.part.passages.length, 'passage')}.</p>
{:else if scope.kind === 'passage'}
  {@const p = scope.passage}
  <section class="passage" data-tie="passage">
    <h2>{KIND_LABEL[p.kind]} <span>{placeOf(p)}</span></h2>
    <blockquote>{p.source}</blockquote>
    <a href={pdfHref(p)} target="_blank" rel="noreferrer">Open page {p.page} of the guideline (PDF)</a>
  </section>
  <h3 class="lead">{total === 1 ? 'The question that uses' : 'The ' + String(total) + ' questions that use'} this passage</h3>
{/if}

{#each groups as g (g.title)}
  <section class="group">
    {#if g.title}<h3>{g.title}</h3>{/if}
    <ul>
      {#each g.rows as { q, meta } (q.id)}
        <li>
          <a
            href={hashOf({ view: 'question', id: q.id, at: null })}
            class:core={q.core}
            data-tie={q.id}
            data-question={q.id}
            onpointerenter={(e) => { if (e.pointerType === 'mouse') onpoint(q.id); }}
            onpointerleave={() => onpoint(null)}
            onfocus={() => onpoint(q.id)}
            onblur={() => onpoint(null)}
            onclick={() => onleave(q.id)}><span class="text">{q.text}</span> <span class="meta">{meta} <span class="near">around page {beside.get(q.id)}</span></span></a>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 650;
    line-height: 1.3;
  }
  .note {
    margin: 0.125rem 0 0.75rem;
    color: var(--text-muted);
  }
  h3 {
    margin: 0;
    padding-left: 0.5rem;
    color: var(--text-muted);
    font-size: 0.9375rem;
    font-weight: 400;
    line-height: 1.4;
  }
  h3.lead {
    margin: 1.75rem 0 0.25rem;
  }
  .group + .group {
    margin-top: 1.375rem;
  }
  h2 + .group {
    margin-top: 0.875rem;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .group {
    max-width: 47rem;
  }
  li a {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 1rem;
    align-items: baseline;
    min-height: 2.0625rem;
    padding: 0.25rem 0.5rem;
    border-radius: 2px;
    color: var(--text);
    font-size: 1.0625rem;
    line-height: 1.45;
    text-decoration: none;
  }
  .core .text {
    font-weight: 620;
  }
  .meta {
    color: var(--text-muted);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .near {
    display: none;
  }
  li a:hover,
  li a:focus-visible {
    background: var(--surface-raised);
    color: var(--action);
  }
  li a:focus-visible,
  button:focus-visible,
  .passage a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }
  .passage h2 span {
    color: var(--text-muted);
    font-weight: 400;
  }
  blockquote {
    max-width: 38rem;
    margin: 0.5rem 0 0.75rem;
    font-family: var(--font-prose);
    font-size: 1.1875rem;
    line-height: 1.55;
  }
  .passage a {
    color: var(--action);
  }
  .empty p {
    max-width: 34rem;
  }
  .empty button {
    padding: 0.5rem 0.875rem;
    border: 1px solid var(--action);
    border-radius: 2px;
    background: none;
    color: var(--action);
    cursor: pointer;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (max-width: 720px) {
    li a {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      min-height: 2.75rem;
      padding: 0.4375rem 0;
    }
    .near {
      display: inline;
    }
    h3 {
      padding-left: 0;
    }
    blockquote {
      font-size: 1.0625rem;
    }
  }
</style>
