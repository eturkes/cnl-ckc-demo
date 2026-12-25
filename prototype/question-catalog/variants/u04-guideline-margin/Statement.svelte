<script lang="ts">
  import { KIND_LABEL, pdfHref, type Catalog, type Passage, type Statement } from '../../shared/data.js';
  import { count, exampleList, longDate, weigh } from './guide.js';

  interface Props { c: Catalog; p: Passage; s: Statement; /** The conclusion already stands above, shared by several conditions. */ shared: boolean; open: boolean; ontoggle: () => void }
  let { c, p, s, shared, open, ontoggle }: Props = $props();

  const id = $derived('record-' + p.id + '-' + String(s.n));
  const list = $derived(s.role === 'example' ? exampleList(s.ace, s.examples) : null);
  const number = (n: number): string => n.toLocaleString('en-GB', { maximumFractionDigits: 4 });
</script>

{#snippet words(text: string)}{#each weigh(text) as t, i (i)}{#if t.heavy}<b>{t.text}</b>{:else}{t.text}{/if}{/each}{/snippet}

<div class="statement" class:open data-statement="{p.id}:{s.n}">
  <button type="button" aria-expanded={open} aria-controls={id} onclick={ontoggle}>
    {#if list}
      <span class="conclusion">{list.of}: {list.items.join(', ')}</span>
    {:else}
      {#if !shared}
        <span class="conclusion">{#if s.superseded}<s>{@render words(s.conclusion)}</s>{:else}{@render words(s.conclusion)}{/if}</span>
      {/if}
      {#if s.condition}
        <span class="condition">{#if s.superseded}<s>If {@render words(s.condition)}</s>{:else}If {@render words(s.condition)}{/if}</span>
      {:else if shared}
        <span class="condition">Stated without a condition</span>
      {/if}
    {/if}
    {#if s.run.example !== undefined}
      <span class="sum">Example: with {number(s.run.example)} as the amount, the engine calculated {(s.run.computed ?? []).map(number).join(' and ')}.</span>
    {/if}
  </button>
  {#if open}
    <dl {id}>
      <div>
        <dt>Source</dt>
        <dd>{KIND_LABEL[p.kind]}, sentence {s.n}. {p.section.replaceAll(' > ', ', ')}. <a href={pdfHref(p)} target="_blank" rel="noreferrer">Open page {p.page} (PDF)</a></dd>
      </div>
      <div class="quote">
        <dt>The guideline’s words</dt>
        <dd>{p.source}</dd>
      </div>
      <div>
        <dt>Sentence in the knowledge base</dt>
        <dd class="ace">{s.ace}</dd>
      </div>
      <div>
        <dt>Recorded run</dt>
        <dd>
          {#if s.run.derived}
            Prolog derived this statement from {count(s.run.clauses, 'clause')} of the knowledge base{s.run.premises > 0 ? ' and ' + count(s.run.premises, 'premise') + ' taken from its condition' : ''}, on {longDate(c.recorded.date)}.
          {:else}
            The run on {longDate(c.recorded.date)} did not prove this statement.
          {/if}
        </dd>
      </div>
    </dl>
  {/if}
</div>

<style>
  .statement {
    scroll-margin-top: 14rem;
  }
  button {
    display: grid;
    gap: 0.125rem;
    width: 100%;
    padding: 0.3125rem 0.5rem;
    border: 0;
    border-radius: 2px;
    background: none;
    color: var(--text);
    font-size: 1rem;
    line-height: 1.45;
    text-align: left;
    cursor: pointer;
  }
  button:hover {
    background: var(--surface-raised);
  }
  button:hover .conclusion,
  button:hover .condition,
  .open .conclusion,
  .open .condition {
    color: var(--action);
  }
  button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }
  .conclusion {
    font-weight: 450;
  }
  .condition,
  .sum {
    color: var(--text-muted);
    font-size: 0.9375rem;
  }
  .sum {
    color: var(--text);
  }
  b {
    font-weight: 750;
  }
  .condition b {
    font-weight: 600;
  }
  dl {
    display: grid;
    gap: 0.75rem;
    margin: 0.25rem 0 1rem;
    padding: 0.75rem 0.875rem 0.875rem;
    border: 1px solid var(--action);
    background: var(--surface-raised);
    font-size: 0.9375rem;
    line-height: 1.5;
  }
  dt {
    color: var(--text-muted);
    font-size: 0.8125rem;
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  a {
    color: var(--action);
  }
  .ace {
    font-family: var(--font-code);
    font-size: 0.875rem;
  }
  .quote dd {
    font-family: var(--font-prose);
    font-size: 1rem;
    line-height: 1.55;
  }
  @media (max-width: 1079px) {
    .statement {
      scroll-margin-top: 1.5rem;
    }
  }
  /* Beside its statements, the passage itself stays on screen: no second copy. */
  @media (min-width: 1080px) {
    .quote {
      display: none;
    }
  }
</style>
