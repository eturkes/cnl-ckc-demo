<script lang="ts">
  import { KIND_LABEL, type Passage } from '../../shared/data.js';
  import { count, pageRange, type Guide, type Part, type Tie } from './guide.js';

  interface Props {
    guide: Guide;
    /** An answer is open: on a phone the strip then takes taps on its flags alone. */
    reading: boolean;
    lit: Set<string>;
    /** Pull a page flag out for each lit page. */
    flagged: boolean;
    /** data-tie value in the margin → the pages its lines run to. */
    ties: Map<string, Tie>;
    part: string | null;
    /** Passages that no longer apply. */
    dead: Set<string>;
    onpart: (part: Part) => void;
    onpassage: (p: Passage) => void;
  }
  let { guide, reading, lit, flagged, ties, part, dead, onpart, onpassage }: Props = $props();

  let rows = $state<HTMLElement>();
  let gap = $state<SVGSVGElement>();
  let lines = $state.raw<{ d: string; strong: boolean }[]>([]);
  /** On a phone the gap holds no lines: a bracket marks the pages of the questions in view, a full flag the passages in view. */
  let span = $state.raw<{ top: string; height: string } | null>(null);
  let near = $state.raw<Set<number> | null>(null);
  let lens = $state.raw<{ p: Passage; x: number; y: number; up: boolean } | null>(null);
  let cursor = $state(0);
  let partCursor = $state(0);

  const flags = $derived(flagged ? Map.groupBy(guide.order.filter((p) => lit.has(p.id)), (p) => p.page) : new Map<number, Passage[]>());
  const index = $derived(new Map(guide.order.map((p, i) => [p.id, i])));

  // One tab stop for 492 blocks: it starts at the first lit one.
  $effect(() => {
    const i = guide.order.findIndex((p) => lit.has(p.id));
    if (i >= 0 && !rows?.contains(document.activeElement)) cursor = i;
  });

  let frame = 0;
  const draw = () => {
    frame = 0;
    if (!rows || !gap) return;
    const box = gap.getBoundingClientRect();
    const paper = rows.getBoundingClientRect();
    const step = paper.height / guide.rows.length;
    const narrow = box.width < 40;
    const seen: number[] = [];
    const out: { d: string; strong: boolean }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-tie]')) {
      const tie = ties.get(el.dataset.tie ?? '');
      if (!tie) continue;
      const r = el.getBoundingClientRect();
      const to = r.top - box.top + Math.min(r.height / 2, 15);
      if (narrow) {
        if (to > 0 && to < box.height * 0.8) seen.push(...tie.pages);
        continue;
      }
      if (to < -30 || to > box.height + 30) continue;
      const x2 = r.left - box.left - 5;
      for (const page of tie.pages) {
        const x1 = flags.has(page) ? Math.min(26, box.width - 8) : 1;
        const from = paper.top - box.top + (page - guide.first + 0.5) * step;
        const mid = x1 + (x2 - x1) * 0.55;
        out.push({ d: `M${x1} ${from.toFixed(1)}C${mid} ${from.toFixed(1)} ${mid} ${to.toFixed(1)} ${x2} ${to.toFixed(1)}`, strong: tie.strong });
      }
    }
    lines = out;
    // Between two headers the passage being read is the last one above the window.
    if (narrow && flags.size > 0 && seen.length === 0) {
      const above = [...document.querySelectorAll<HTMLElement>('[data-tie]')].filter((el) => el.getBoundingClientRect().top <= box.top).at(-1);
      seen.push(...(ties.get(above?.dataset.tie ?? '')?.pages ?? []));
    }
    near = narrow && flags.size > 0 ? new Set(seen) : null;
    const [low, high] = [Math.min(...seen), Math.max(...seen)];
    span = narrow && flags.size === 0 && seen.length > 0
      ? { top: ((low - guide.first) * 100) / guide.rows.length + '%', height: ((high - low + 1) * 100) / guide.rows.length + '%' } : null;
  };
  const redraw = () => { frame ||= requestAnimationFrame(draw); };
  $effect(() => {
    void ties; void flags;
    redraw();
  });
  $effect(() => {
    const seen = new ResizeObserver(redraw);
    seen.observe(document.body);
    if (rows) seen.observe(rows);
    addEventListener('scroll', redraw, { passive: true });
    addEventListener('resize', redraw);
    return () => {
      seen.disconnect();
      removeEventListener('scroll', redraw);
      removeEventListener('resize', redraw);
      cancelAnimationFrame(frame);
    };
  });

  const look = (p: Passage, el: Element) => {
    if (!rows || !matchMedia('(min-width: 721px)').matches) return;
    const r = el.getBoundingClientRect();
    const up = r.top > innerHeight * 0.55;
    lens = { p, x: rows.getBoundingClientRect().right + 34, y: up ? innerHeight - r.bottom - 8 : r.top - 8, up };
  };
  const move = (i: number) => {
    cursor = Math.max(0, Math.min(guide.order.length - 1, i));
    rows?.querySelector<HTMLElement>('[data-i="' + String(cursor) + '"]')?.focus();
  };
  const keys = (e: KeyboardEvent) => {
    const here = guide.order[cursor]!;
    const rowOf = (dir: 1 | -1) => {
      const at = guide.rows[here.page - guide.first]!.passages.indexOf(here);
      for (let i = here.page - guide.first + dir; i >= 0 && i < guide.rows.length; i += dir) {
        const list = guide.rows[i]!.passages;
        if (list.length > 0) return index.get(list[Math.min(at, list.length - 1)]!.id)!;
      }
      return cursor;
    };
    const next = { ArrowRight: cursor + 1, ArrowLeft: cursor - 1, ArrowDown: rowOf(1), ArrowUp: rowOf(-1), Home: 0, End: guide.order.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    move(next);
  };
  const partKeys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    partCursor = Math.max(0, Math.min(guide.parts.length - 1, partCursor + step));
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')[partCursor]?.focus();
  };
  const chars = (p: Passage): string => ((p.source.length / guide.widest) * 100).toFixed(2) + '%';
</script>

<aside class="strip" aria-label="The guideline, one line a page" style:--pages={guide.rows.length}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="parts" class:reading role="group" aria-label="Parts of the guideline. Up and down arrows move." onkeydown={partKeys}>
    {#each guide.parts as g, i (g.id)}
      <button
        type="button"
        style:--at={g.label - guide.first}
        style:--rows={(guide.parts[i + 1]?.label ?? g.to + 1) - g.label}
        aria-pressed={part === g.id}
        aria-label="{g.title}, {pageRange(g.from, g.to)}: show its questions"
        tabindex={i === partCursor ? 0 : -1}
        onclick={() => { partCursor = i; onpart(g); }}><span>{g.title} <i>{g.label}</i></span></button>
    {/each}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="rows" class:quiet={lit.size > 0} role="group" aria-label="Passages. Arrow keys move, Enter opens." bind:this={rows} onkeydown={keys} onpointerleave={() => (lens = null)}>
    {#each guide.rows as row (row.page)}
      <div class="row" style:--held={row.passages.length}>
        {#each row.passages as p (p.id)}
          {@const i = index.get(p.id)!}
          <button
            type="button"
            class="block {p.kind}"
            class:lit={lit.has(p.id)}
            class:dead={dead.has(p.id)}
            style:width={chars(p)}
            data-i={i}
            tabindex={i === cursor ? 0 : -1}
            aria-label="Page {p.page}, {KIND_LABEL[p.kind]}, {count(guide.questionsOf.get(p.id)?.length ?? 0, 'question')}{lit.has(p.id) ? ', lit' : ''}"
            onpointerenter={(e) => { if (e.pointerType === 'mouse') look(p, e.currentTarget); }}
            onfocus={(e) => { cursor = i; if (e.currentTarget.matches(':focus-visible')) look(p, e.currentTarget); }}
            onblur={() => (lens = null)}
            onclick={() => { lens = null; onpassage(p); }}></button>
        {/each}
        {#if flags.has(row.page)}
          {@const held = flags.get(row.page)!}
          <button type="button" class="flag" class:far={near !== null && !near.has(row.page)} class:dead={held.every((p) => dead.has(p.id))} tabindex="-1" aria-label="Go to the passage on page {row.page}" onclick={() => onpassage(held[0]!)}>{row.page}</button>
        {/if}
      </div>
    {/each}
  </div>
  {#if span}<div class="track" aria-hidden="true"><div class="span" style:top={span.top} style:height={span.height}></div></div>{/if}
  <svg class="gap" bind:this={gap} aria-hidden="true">
    {#each lines as line, i (i)}<path d={line.d} class:strong={line.strong} />{/each}
  </svg>
  {#if lens}
    <div class="lens" style:left="{lens.x}px" style:top={lens.up ? null : lens.y + 'px'} style:bottom={lens.up ? lens.y + 'px' : null} aria-hidden="true">
      <p class="who">Page {lens.p.page}, {KIND_LABEL[lens.p.kind].toLowerCase()}</p>
      <blockquote>{lens.p.source}</blockquote>
    </div>
  {/if}
</aside>

<style>
  .strip {
    position: sticky;
    top: 0;
    display: grid;
    grid-row: 1 / span 2;
    grid-column: 1 / span 2;
    grid-template-columns: var(--label) var(--paper) var(--gap);
    align-self: start;
    height: max(100vh, 30rem);
    height: max(100dvh, 30rem);
    padding-block: 1rem;
  }
  .parts {
    position: relative;
  }
  .parts button {
    position: absolute;
    top: calc(var(--at) * 100% / var(--pages));
    right: 0;
    left: 0;
    height: calc(var(--rows) * 100% / var(--pages));
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-muted);
    font-size: 0.8125rem;
    line-height: calc((100vh - 2rem) / var(--pages));
    text-align: right;
    white-space: nowrap;
    cursor: pointer;
  }
  .parts span {
    position: absolute;
    top: 0;
    right: 0.5rem;
  }
  .parts i {
    display: inline-block;
    min-width: 1.375rem;
    font-size: 0.75rem;
    font-style: normal;
    font-variant-numeric: tabular-nums;
  }
  .parts button:hover,
  .parts button[aria-pressed='true'] {
    color: var(--action);
  }
  .parts button[aria-pressed='true'] {
    font-weight: 650;
  }
  .rows {
    display: grid;
    grid-column: 2;
    grid-row: 1;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: minmax(0, 1fr);
    background: var(--surface-raised);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--border) 55%, transparent);
  }
  .row {
    position: relative;
    display: flex;
    gap: 1px;
    align-items: center;
    padding-inline: 0.375rem 0.25rem;
  }
  .block {
    position: relative;
    flex: 0 1 auto;
    min-width: 2px;
    height: 100%;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .block::before {
    position: absolute;
    inset: 50% 0 auto;
    height: 3px;
    background: var(--border);
    content: '';
    transform: translateY(-50%);
  }
  .block.implementation::before {
    height: 52%;
  }
  .block.recommendation::before {
    height: 82%;
    background: var(--text);
  }
  .quiet .block::before {
    opacity: 0.42;
  }
  .rows .block.lit::before {
    background: var(--action);
    opacity: 1;
  }
  .rows .block.supporting.lit::before {
    height: 5px;
  }
  .rows .block.lit.dead::before {
    border: 1px solid var(--action);
    background: none;
  }
  .block:hover::before {
    background: var(--action);
    opacity: 1;
  }
  .block:focus-visible {
    z-index: 2;
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }
  .flag {
    position: absolute;
    z-index: 1;
    top: 50%;
    left: 100%;
    width: 1.625rem;
    height: 0.875rem;
    padding: 0;
    border: 0;
    border-radius: 0 3px 3px 0;
    background: var(--action);
    color: var(--action-text);
    font-size: 0.6875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 650;
    line-height: 0.875rem;
    text-align: center;
    transform: translateY(-50%);
    cursor: pointer;
    animation: pull 160ms ease-out;
  }
  .flag.dead {
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--action);
    color: var(--action);
    text-decoration: line-through;
  }
  @keyframes pull {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0);
    }
  }
  .track {
    position: relative;
    grid-row: 1;
    grid-column: 2;
    pointer-events: none;
  }
  .span {
    position: absolute;
    left: 0.25rem;
    width: 0.5rem;
    border: 2px solid var(--action);
    border-left: 0;
  }
  .gap {
    grid-row: 1;
    grid-column: 3;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }
  path {
    fill: none;
    stroke: color-mix(in srgb, var(--border) 65%, transparent);
    stroke-width: 1;
  }
  path.strong {
    stroke: var(--action);
    stroke-width: 1.5;
  }
  .lens {
    position: fixed;
    z-index: 5;
    width: min(26rem, 50vw);
    max-height: 22rem;
    padding: 0.75rem 1rem 0.875rem;
    overflow: hidden;
    border: 1px solid var(--action);
    background: var(--surface-raised);
    pointer-events: none;
  }
  .lens p {
    margin: 0 0 0.25rem;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }
  .lens blockquote {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 0.9375rem;
    line-height: 1.5;
  }
  @media (max-width: 1079px) {
    .parts button {
      font-size: 0.75rem;
    }
  }
  @media (max-width: 720px) {
    .rows {
      grid-column: 1;
    }
    .gap {
      grid-column: 2;
    }
    .strip {
      grid-template-columns: var(--paper) var(--gap);
      padding-block: 0.5rem;
    }
    .parts {
      position: absolute;
      z-index: 2;
      inset: 0.5rem 0;
      width: calc(var(--paper) + 0.375rem);
    }
    .parts span,
    .parts.reading {
      display: none;
    }
    .parts button[aria-pressed='true'] {
      box-shadow: inset 0 0 0 2px var(--action);
    }
    .row {
      gap: 0;
      padding-inline: 0;
    }
    .block {
      min-width: 0;
      pointer-events: none;
    }
    .block.lit {
      z-index: 1;
      /* Never more than its share of the line, so a page lit whole still fits the paper. */
      min-width: min(3px, 100% / var(--held));
    }
    .flag.far {
      background: var(--surface);
      box-shadow: inset 0 0 0 1px var(--action);
      color: var(--action);
    }
    .flag {
      z-index: 3;
      width: 1.25rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .flag {
      animation: none;
    }
  }
</style>
