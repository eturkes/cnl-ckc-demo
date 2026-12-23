<script lang="ts">
  // One line of the key as the canvas draws it (.agent/contracts/g4.md Y1–Y3), cut from the renderer's own constants. A
  // sample carries no arrowhead: every line has one, so it tells no two apart. The text beside it says what it means.
  import type { DocumentKind } from './asset.ts';
  import { METRICS } from './geometry.ts';
  import { DASH_ON, DASH_PERIOD, DOT_STEP, STRIKE_LENGTH } from './pattern.ts';
  import { LIT_HALF_WIDTH } from './view.ts';

  interface Props {
    kind?: DocumentKind;
    struck?: boolean;
    heavy?: boolean;
  }
  let { kind = 'recommendation', struck = false, heavy = false }: Props = $props();

  const LENGTH = 26;
  const HEIGHT = 12;
  const PAD = 2;
  const width = $derived(heavy ? 2 * LIT_HALF_WIDTH : METRICS.lineWidth);
  // Round caps of no length are Y1's dots; the last one falls on 24 px.
  const dashes = $derived(
    kind === 'implementation'
      ? `${String(DASH_ON)} ${String(DASH_PERIOD - DASH_ON)}`
      : kind === 'supporting'
        ? `0 ${String(DOT_STEP)}`
        : undefined,
  );
  const cap = $derived(kind === 'supporting' ? 'round' : 'butt');
  const middle = { x: PAD + LENGTH / 2, y: HEIGHT / 2 };
  const bars = [1, -1].map((side) => {
    const dx = (STRIKE_LENGTH / 2) * Math.cos(Math.PI / 3);
    const dy = side * (STRIKE_LENGTH / 2) * Math.sin(Math.PI / 3);
    return { side, x1: middle.x - dx, y1: middle.y - dy, x2: middle.x + dx, y2: middle.y + dy };
  });
</script>

<svg
  class="sample"
  class:heavy
  width={LENGTH + 2 * PAD}
  height={HEIGHT}
  aria-hidden="true"
  data-line-sample
>
  <line
    x1={PAD}
    y1={middle.y}
    x2={PAD + LENGTH}
    y2={middle.y}
    stroke-width={width}
    stroke-dasharray={dashes}
    stroke-linecap={cap}
  />
  {#if struck}
    {#each bars as bar (bar.side)}
      <line
        x1={bar.x1}
        y1={bar.y1}
        x2={bar.x2}
        y2={bar.y2}
        stroke-width={width}
        stroke-linecap="butt"
      />
    {/each}
  {/if}
</svg>

<style>
  .sample {
    flex: none;
    stroke: currentcolor;
  }

  .heavy {
    stroke: var(--graph-highlight);
  }
</style>
