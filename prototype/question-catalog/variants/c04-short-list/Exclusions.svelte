<script lang="ts">
  import { pdfHref, type Catalog } from '../../shared/data.js';
  interface Props { c: Catalog }
  let { c }: Props = $props();
  /** Conditions named on the closed line. */
  const NAMED = 3;
  const list = $derived(c.exclusions.map((e) => ({ condition: e.condition, at: e.sources.map((s) => ({ ...s, passage: c.passages[s.document]! })) })));
</script>

<details>
  <summary>
    <span>The recommendations do not apply if {list.slice(0, NAMED).map((e) => e.condition).join(', or if ')}.</span>
    <span class="more closed">Show all {list.length}</span><span class="more opened">Show fewer</span>
  </summary>
  <p>The recommendations do not apply under each of these conditions:</p>
  <ul>
    {#each list as e (e.condition)}
      <li>
        if {e.condition}
        <span class="at">{#each e.at as s, i (i)}{i > 0 ? ', ' : ''}<a href={pdfHref(s.passage)} target="_blank" rel="noreferrer">page {s.passage.page}, sentence {s.sentence}</a>{/each}</span>
      </li>
    {/each}
  </ul>
</details>

<style>
  details {
    max-width: 76rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  summary {
    display: block;
    color: var(--text-muted);
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .more {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  [open] .closed,
  details:not([open]) .opened {
    display: none;
  }

  summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
  }

  p {
    margin: 0.75rem 0 0.3rem;
    font-weight: 600;
  }

  ul {
    display: grid;
    gap: 0.3rem;
    max-width: 52rem;
    margin: 0;
    padding: 0 0 0 1.1rem;
  }

  .at {
    color: var(--text-muted);
    white-space: nowrap;
  }

  a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
