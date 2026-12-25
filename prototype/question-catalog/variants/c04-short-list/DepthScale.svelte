<script lang="ts" module>
  export interface Stop {
    value: string;
    label: string;
    detail: string;
    /** One graduation per statement or question in this step. */
    count: number;
    /** Share of the graduations that show, 0 to 1. */
    fill: number;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  // The one control of this design: a graduated scale, read like the side of an oral syringe. Each graduation is one
  // statement (or one question); the filled part is what the page shows now. Native radios carry the keyboard.
  interface Props { legend: string; name: string; stops: Stop[]; value: string; onpick: (value: string) => void }
  let { legend, name, stops, value, onpick }: Props = $props();
  const total = $derived(stops.reduce((n, s) => n + s.count, 0));
</script>

<fieldset class="scale" style:--total={total}>
  <legend>{legend}</legend>
  <div class="strip" aria-hidden="true">
    {#each stops as s (s.value)}
      {#if s.count > 0}<span class="ticks" style:--n={s.count} style:--fill={s.fill}></span>{/if}
    {/each}
  </div>
  <div class="stops">
    {#each stops as s (s.value)}
      <label class="stop" class:on={s.fill > 0} class:here={s.value === value} class:off={s.disabled}>
        <span class="ticks" aria-hidden="true" style:--n={s.count} style:--fill={s.fill}></span>
        <input type="radio" {name} value={s.value} checked={s.value === value} disabled={s.disabled} onclick={() => { onpick(s.value); }} />
        <span class="words"><span class="label">{s.label}</span><span class="detail">{s.detail}</span></span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .scale {
    min-width: 0;
    margin: 0;
    border: 0;
    padding: 0;
  }

  legend {
    padding: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .ticks {
    position: relative;
    display: block;
  }

  .ticks::before,
  .ticks::after {
    position: absolute;
    inset: 0;
    content: '';
  }

  .label {
    display: block;
    font-weight: 600;
    line-height: 1.3;
  }

  .detail {
    display: block;
    color: var(--text-muted);
    font-size: 0.8125rem;
    line-height: 1.35;
  }

  .stop {
    cursor: pointer;
  }

  .here .label {
    color: var(--action);
    font-weight: 700;
  }

  .off {
    cursor: default;
  }

  .off .label {
    color: var(--text-muted);
    font-weight: 400;
  }

  .stop:hover:not(.off) .label {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .stop:has(input:focus-visible) {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .stop input:focus-visible {
    outline: none;
  }

  /* Wide: the scale stands beside the text and stays in view. */
  @media (min-width: 60rem) {
    .scale {
      --pitch: min(5px, calc((100vh - 25rem) / max(var(--total), 1)));
    }

    .strip {
      display: none;
    }

    legend {
      margin-bottom: 0.6rem;
    }

    .stop {
      display: grid;
      grid-template-columns: 1.9rem 1.15rem minmax(0, 1fr);
      gap: 0 0.45rem;
      align-items: start;
      min-height: 3.6rem;
      padding-bottom: 0.4rem;
    }

    .stop input {
      width: 1rem;
      height: 1rem;
      margin: 0.1rem 0 0;
      accent-color: var(--action);
    }

    .stop .ticks {
      height: calc(var(--n) * var(--pitch) + 3px);
      border-top: 3px solid var(--border);
    }

    .on .ticks {
      border-top-color: var(--action);
    }

    .ticks::before,
    .ticks::after {
      right: 32%;
      background: linear-gradient(var(--tick) 0 var(--weight), transparent var(--weight)) 0 0 / 100% var(--pitch);
    }

    .ticks::before {
      --tick: var(--border);
      --weight: 1px;
    }

    .ticks::after {
      --tick: var(--action);
      --weight: 2px;

      clip-path: inset(0 0 calc((1 - var(--fill)) * 100%) 0);
      transition: clip-path 260ms ease-out;
    }
  }

  /* Narrow: the same scale lies along the bottom edge, under the thumb. */
  @media (max-width: 59.99rem) {
    .scale {
      position: fixed;
      z-index: 5;
      right: 0;
      bottom: 0;
      left: 0;
      border-top: 1px solid var(--border);
      padding: 0.55rem max(1rem, calc((100% - 40rem) / 2)) calc(0.4rem + env(safe-area-inset-bottom));
      background: var(--surface-raised);
    }

    legend {
      position: absolute;
      overflow: hidden;
      width: 1px;
      height: 1px;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .strip {
      display: flex;
      gap: 0.4rem;
      height: 0.6rem;
    }

    .strip .ticks {
      flex: var(--n) 1 0;
      min-width: 3px;
    }

    .strip .ticks::before,
    .strip .ticks::after {
      background: linear-gradient(90deg, var(--tick) 0 var(--weight), transparent var(--weight)) 0 0 / calc(100% / var(--n)) 100%;
    }

    .strip .ticks::before {
      --tick: var(--border);
      --weight: 1px;
    }

    .strip .ticks::after {
      --tick: var(--action);
      --weight: clamp(2px, 45%, 3px);

      clip-path: inset(0 calc((1 - var(--fill)) * 100%) 0 0);
      transition: clip-path 260ms ease-out;
    }

    .stops {
      display: flex;
      gap: 0.25rem 0.5rem;
      justify-content: space-between;
    }

    .stop {
      position: relative;
      padding: 0.4rem 0 0.35rem;
      border-bottom: 3px solid transparent;
      font-size: 0.875rem;
    }

    .stop .ticks {
      display: none;
    }

    .stop input {
      position: absolute;
      opacity: 0;
    }

    .here {
      border-bottom-color: var(--action);
    }

    .detail {
      font-size: 0.75rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .scale .ticks::after {
      transition: none;
    }
  }
</style>
