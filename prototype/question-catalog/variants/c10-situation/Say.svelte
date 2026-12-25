<script lang="ts">
  // The KB's words, all of them. A conclusion sets its first modal and every negation heavier, and its "do A, do B, and
  // do C" as a list; a condition sets its negations heavier.
  import { compound, weigh } from './shape.js';

  let { text, condition = false }: { text: string; condition?: boolean } = $props();
  const list = $derived(condition ? null : compound(text));
</script>

{#snippet words(t: string, modal: boolean)}{#each weigh(t, modal) as w, n (n)}{#if w.heavy}<strong>{w.t}</strong>{:else}{w.t}{/if}{/each}{/snippet}

{@render words(list?.open ?? text, !condition)}{#if list !== null}{#each list.parts as part, n (n)}{' '}<span class="part">{@render words(part, false)}</span>{/each}{/if}
