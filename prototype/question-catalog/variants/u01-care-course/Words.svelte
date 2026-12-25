<script lang="ts">
  import { partsOf } from './course.js';
  interface Props { text: string; before?: string | null; modal?: boolean }
  let { text, before = null, modal = false }: Props = $props();
  const parts = $derived(partsOf(text, before, modal));
</script>

{#each parts as p, i (i)}{#if p.strong}<strong class:dim={p.dim}>{p.text}</strong>{:else if p.dim}<span class="dim">{p.text}</span>{:else}{p.text}{/if}{/each}

<style>
  strong { font-weight: 720; }
  .dim { color: var(--text-muted); }
</style>
