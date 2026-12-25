<script lang="ts">
  import { byConclusion, gradeText, hashOf, KIND_LABEL, pdfHref, shown, type Catalog, type Passage, type Question, type Statement as S } from '../../shared/data.js';
  import { count, longDate, placeOf, weigh, type Guide } from './guide.js';
  import Statement from './Statement.svelte';

  interface Props { c: Catalog; guide: Guide; q: Question; at: { passage: string; n: number } | null; opened: Set<string>; onopen: (ids: string[]) => void; onpick: (at: { passage: string; n: number } | null) => void }
  let { c, guide, q, at, opened, onopen, onpick }: Props = $props();

  const passages = $derived(q.passages.map((id) => c.passages[id]!));
  const narrow = matchMedia('(max-width: 720px)').matches;
  const dead = (p: Passage): boolean => shown(p).every((s) => s.superseded !== null);
  const live = $derived(passages.filter((p) => !dead(p)));
  const past = $derived(passages.filter(dead));
  const folded = $derived(passages.some((p) => limit(p) < advice(p).length));

  const advice = (p: Passage): S[] => shown(p).filter((s) => s.role !== 'example');
  const lists = (p: Passage): S[] => shown(p).filter((s) => s.role === 'example');
  /** A recommendation shows whole; a longer supporting passage shows its first statements. */
  const limit = (p: Passage): number => {
    const all = advice(p).length;
    const first = p.kind === 'recommendation' ? all : p === passages[0] ? (narrow ? 4 : 8) : narrow ? 2 : 4;
    return all <= first + 1 || opened.has(p.id) ? all : first;
  };
  const near = $derived.by(() => {
    const ids = new Set(q.related);
    for (const p of passages) for (const o of guide.questionsOf.get(p.id) ?? []) if (o.id !== q.id) ids.add(o.id);
    return [...ids].slice(0, 6).map((id) => c.questions.find((o) => o.id === id)!).filter(Boolean);
  });

  /** Keeps the passage beside its statements while they scroll; a passage taller than the window sticks by its end. */
  const beside = (el: HTMLElement) => {
    const set = () => { el.style.top = String(Math.min(20, innerHeight - el.offsetHeight - 20)) + 'px'; };
    const seen = new ResizeObserver(set);
    seen.observe(el);
    addEventListener('resize', set);
    return { destroy: () => { seen.disconnect(); removeEventListener('resize', set); } };
  };
  const picked = (p: Passage, s: S): boolean => at?.passage === p.id && at.n === s.n;
</script>

{#snippet statement(p: Passage, s: S, shared: boolean)}
  <Statement {c} {p} {s} {shared} open={picked(p, s)} ontoggle={() => onpick(picked(p, s) ? null : { passage: p.id, n: s.n })} />
{/snippet}

{#snippet passage(p: Passage)}
  {@const max = limit(p)}
  {@const rest = advice(p).length - max}
  <article id={p.id} class={p.kind}>
    <header data-tie={p.id}>
      <span class="flag">Page {p.page}</span>
      <svelte:element this={dead(p) ? 'h3' : 'h2'} class="kind">{KIND_LABEL[p.kind]}{p.kind === 'recommendation' ? ' ' + String(p.rec) : ''}</svelte:element>
      <p>{p.grade ? gradeText(p.grade) : placeOf(p)}</p>
    </header>
    <div class="words" use:beside class:picked={at?.passage === p.id}>
      <p class="side">The guideline’s own words</p>
      <blockquote>{p.source}</blockquote>
      <a href={pdfHref(p)} target="_blank" rel="noreferrer">Open page {p.page} of the guideline (PDF)</a>
    </div>
    <div class="notes">
      <p class="side">{dead(p) ? 'Statements that no longer apply' : 'What Prolog derived'}</p>
      {#if dead(p)}
        {@const over = shown(p)[0]!.superseded!}
        <p class="over">Superseded {longDate(over.date)} by the <a href={over.url} target="_blank" rel="noreferrer">{over.law}</a>. The recorded run did not prove the {count(shown(p).length, 'statement')} below.</p>
      {/if}
      {#each byConclusion(advice(p).slice(0, max)) as g (g.items[0]!.n)}
        {#if g.items.length > 1}
          <div class="same">
            <p>{#each weigh(g.conclusion) as t, i (i)}{#if t.heavy}<b>{t.text}</b>{:else}{t.text}{/if}{/each}</p>
            {#each g.items as s (s.n)}{@render statement(p, s, true)}{/each}
          </div>
        {:else}
          {@render statement(p, g.items[0]!, false)}
        {/if}
      {/each}
      {#if rest > 0}
        <button type="button" class="more" onclick={() => onopen([p.id])}>Show {rest} more from this passage</button>
      {/if}
      {#if lists(p).length > 0}
        <div class="lists">
          <p>Examples the passage lists, not advice</p>
          {#each lists(p) as s (s.n)}{@render statement(p, s, false)}{/each}
        </div>
      {/if}
    </div>
  </article>
{/snippet}

<div class="heads">
  <p><span>The guideline’s own words</span></p>
  <p><span>What Prolog derived</span> {#if folded}<button type="button" onclick={() => onopen(q.passages)}>Show all {q.counts.statements} statements</button>{/if}</p>
</div>

{#each live as p (p.id)}{@render passage(p)}{/each}

{#if past.length > 0}
  <section class="past" id="past">
    <h2>No longer applies</h2>
    {#each past as p (p.id)}{@render passage(p)}{/each}
  </section>
{/if}

{#if near.length > 0}
  <nav aria-labelledby="near">
    <h2 id="near">Questions that share these passages</h2>
    <ul>
      {#each near as o (o.id)}<li><a href={hashOf({ view: 'question', id: o.id, at: null })}>{o.text}</a></li>{/each}
    </ul>
  </nav>
{/if}

<style>
  .heads,
  article {
    display: grid;
    grid-template-columns: minmax(0, 23rem) minmax(0, 1fr);
    column-gap: 1.75rem;
  }
  .heads {
    margin-bottom: 0.875rem;
    font-weight: 650;
  }
  .heads p {
    margin: 0;
  }
  .heads p + p {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    justify-content: space-between;
    padding-left: 0.5rem;
  }
  article {
    margin-bottom: 2.75rem;
    scroll-margin-top: 1rem;
  }
  header {
    display: flex;
    grid-column: 1 / -1;
    flex-wrap: wrap;
    gap: 0 0.625rem;
    align-items: baseline;
    margin-bottom: 0.5rem;
    line-height: 1.75rem;
  }
  .flag {
    padding-inline: 0.625rem;
    border-radius: 0 3px 3px 0;
    background: var(--action);
    color: var(--action-text);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 650;
  }
  h2,
  .kind {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 650;
  }
  header p {
    margin: 0;
    color: var(--text-muted);
  }
  .side {
    display: none;
  }
  .words {
    position: sticky;
    align-self: start;
  }
  blockquote {
    margin: 0 0 0.375rem;
    font-family: var(--font-prose);
    font-size: 1rem;
    line-height: 1.58;
    overflow-wrap: break-word;
  }
  .recommendation blockquote {
    font-size: 1.0938rem;
    line-height: 1.55;
  }
  .words a,
  .over a,
  nav a {
    color: var(--action);
  }
  .words a {
    font-size: 0.875rem;
  }
  .picked blockquote {
    box-shadow: -0.625rem 0 0 var(--surface), -0.8125rem 0 0 var(--action);
  }
  .notes {
    display: grid;
    gap: 0.375rem;
    align-content: start;
    margin-top: -0.25rem;
  }
  .same {
    margin-bottom: 0.375rem;
  }
  .same > p {
    margin: 0;
    padding: 0.3125rem 0.5rem 0;
    font-size: 1rem;
    font-weight: 450;
    line-height: 1.45;
  }
  .same b {
    font-weight: 750;
  }
  .same > :global(.statement) {
    margin-left: 1rem;
  }
  .lists {
    margin-top: 0.5rem;
  }
  .lists > p {
    margin: 0;
    padding-left: 0.5rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
  .more,
  .heads button {
    padding: 0.25rem 0.5rem;
    border: 0;
    background: none;
    color: var(--action);
    text-align: left;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  .heads button {
    padding: 0;
    font-weight: 400;
  }
  .more:focus-visible,
  .heads button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }
  .past > h2,
  nav h2 {
    margin-bottom: 0.75rem;
    font-size: 1.3125rem;
  }
  .past > h2 {
    color: var(--warn);
  }
  .past .flag {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--action);
    color: var(--action);
  }
  .over {
    margin: 0 0 0.5rem;
    padding-left: 0.5rem;
  }
  nav {
    margin-bottom: 3rem;
    padding-top: 0.5rem;
  }
  nav ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  nav li {
    margin-bottom: 0.5rem;
    font-size: 1.0625rem;
  }
  @media (max-width: 1079px) {
    .heads,
    article {
      grid-template-columns: minmax(0, 1fr);
      row-gap: 0.5rem;
    }
    .words {
      position: static;
    }
    .heads {
      margin-bottom: 0.5rem;
    }
    .heads span {
      display: none;
    }
    .heads p + p {
      padding-left: 0;
    }
    .side {
      display: block;
      margin: 0 0 0.125rem;
      color: var(--text-muted);
      font-size: 0.875rem;
    }
    .notes .side {
      margin: 0.375rem 0 0;
      padding-left: 0.5rem;
    }
    .notes {
      margin-left: -0.5rem;
    }
    .over {
      padding-left: 0.5rem;
    }
  }
  @media (max-width: 720px) {
    .recommendation blockquote {
      font-size: 1.0625rem;
    }
    .same > :global(.statement) {
      margin-left: 0.5rem;
    }
    header p {
      flex-basis: 100%;
      line-height: 1.4;
    }
  }
</style>
