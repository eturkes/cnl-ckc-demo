<script lang="ts">
  // A concept's name as the control that opens its view, with its class fill.
  import FillDot from './FillDot.svelte';
  import { fillOf, type NetworkIndex } from './model.ts';

  interface Props {
    index: NetworkIndex;
    id: string;
    onpick: (id: string) => void;
    /** Marks a search result, the handle the suites steer by. */
    result?: boolean;
  }
  let { index, id, onpick, result = false }: Props = $props();
  const label = $derived(index.concepts.get(id)?.label ?? id);
  const fill = $derived(fillOf(index, id));
</script>

<button
  type="button"
  class="concept"
  data-concept-control={id}
  data-search-result={result ? id : undefined}
  onclick={() => {
    onpick(id);
  }}
>
  <FillDot {fill} />{label}
</button>

<style>
  .concept {
    display: inline-flex;
    gap: 0.4rem;
    align-items: center;
    max-width: 100%;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    padding: 0.2rem 0.5rem;
    background: var(--surface-raised);
    color: var(--text);
    font: inherit;
    font-size: 0.86rem;
    font-weight: 700;
    text-align: left;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .concept:hover {
    border-color: var(--action);
  }

  .concept:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
