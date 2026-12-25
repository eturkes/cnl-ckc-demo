<script lang="ts">
  // A conclusion with its operative words ("should not", "may consider") set heavier.
  import type { Statement } from '../../shared/data.js';
  import { laneOf, operative } from './lanes.js';
  let { statement }: { statement: Statement } = $props();
  const parts = $derived(operative(statement));
</script>

{parts[0]}{#if parts[1] !== ''}<b class={laneOf(statement)}>{parts[1]}</b>{/if}{parts[2]}

<style>
  b {
    font-weight: 750;
  }
  .dont {
    color: var(--warn);
  }
</style>
