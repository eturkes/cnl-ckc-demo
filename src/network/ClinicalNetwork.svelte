<script lang="ts">
  // STUB (g5 component red): present and wrong.
  import type { NetworkTrace } from './NetworkController.svelte.ts';

  interface Props {
    trace?: NetworkTrace | null;
    traceRequest?: number;
  }
  let { trace = null, traceRequest = 0 }: Props = $props();
</script>

<div data-network data-view="stub" data-trace={trace === null ? '' : String(traceRequest)}></div>
