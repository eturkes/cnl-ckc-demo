<script lang="ts">
  // The lane's bar: solid, hatched, open or thin. Decoration beside the lane's word, never in its place.
  import type { LaneId } from './lanes.js';
  let { lane, size = 'small', width = '100%' }: { lane: LaneId; size?: 'small' | 'large'; width?: string } = $props();
</script>

<span class="mark {lane} {size}" style:width aria-hidden="true"></span>

<style>
  .mark {
    display: block;
    height: 0.375rem;
    --hatch: 2px;
  }
  .large {
    height: 0.875rem;
    --hatch: 5px;
  }
  .do {
    background: var(--action);
  }
  .dont {
    border: 1px solid var(--warn);
    background: repeating-linear-gradient(-45deg, var(--warn) 0 var(--hatch), transparent var(--hatch) calc(var(--hatch) * 2));
  }
  .may {
    border: 1px solid var(--action);
  }
  .may.large {
    border-width: 2px;
  }
  .know {
    border-bottom: 2px solid var(--text-muted);
  }
  @media (forced-colors: active) {
    .mark {
      forced-color-adjust: none;
    }
  }
</style>
