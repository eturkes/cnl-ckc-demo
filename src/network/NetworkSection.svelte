<script lang="ts">
  // Stub: g6's red witness.
  import type { Component } from 'svelte';
  interface Props {
    load?: () => Promise<{ readonly default: Component }>;
  }
  let { load }: Props = $props();
  void load;
</script>

<div></div>
