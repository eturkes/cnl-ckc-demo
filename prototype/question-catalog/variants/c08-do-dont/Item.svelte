<script lang="ts">
  // One statement the reader can select: its words, then its evidence in place.
  import type { Snippet } from 'svelte';
  import type { Catalog, Passage, Statement } from '../../shared/data.js';
  import Evidence from './Evidence.svelte';
  let { c, passage, statement, open, toggle, children }: {
    c: Catalog; passage: Passage; statement: Statement; open: boolean; toggle: (passage: string, n: number) => void; children: Snippet;
  } = $props();
  const key = $derived(passage.id + '-' + String(statement.n));
</script>

<div class="item" class:open id={'s-' + key}>
  <button type="button" aria-expanded={open} aria-controls={open ? 'e-' + key : undefined} onclick={() => { toggle(passage.id, statement.n); }}>
    <span class="words">{@render children()}</span>
    <span class="chevron" aria-hidden="true"></span>
  </button>
  {#if open}<Evidence id={'e-' + key} {passage} {statement} {c} />{/if}
</div>

<style>
  .item {
    scroll-margin-top: var(--pinned, 1rem);
  }
  button {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 0.75rem;
    gap: 0.875rem;
    width: 100%;
    border: 0;
    padding: 0.5rem 0;
    background: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .words {
    display: block;
  }
  .chevron {
    width: 0.5rem;
    height: 0.5rem;
    margin: 0.4rem 0.125rem 0;
    border-right: 1.5px solid var(--text-muted);
    border-bottom: 1.5px solid var(--text-muted);
    transform: rotate(45deg);
  }
  .open .chevron {
    margin-top: 0.7rem;
    border-color: var(--text);
    transform: rotate(-135deg);
  }
  button:hover {
    background: var(--surface-raised);
    box-shadow: 0 0 0 0.5rem var(--surface-raised);
  }
  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
