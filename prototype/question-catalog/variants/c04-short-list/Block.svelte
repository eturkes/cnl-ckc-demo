<script lang="ts">
  // One reading unit: a statement, a conclusion with its several conditions, or a sentence with its changed words.
  import type { Passage, Statement } from '../../shared/data.js';
  import type { Block, Part } from './siblings.js';
  import Evidence from './Evidence.svelte';
  import { dateText, pieces, sharedStart } from './text.js';

  interface Props { block: Block; passage: Passage; examples: Statement[]; open: number | null; onpick: (n: number) => void }
  let { block, passage, examples, open, onpick }: Props = $props();

  const s = $derived(block.first);
  const marks = $derived(block.form === 'same' ? block.marks : []);
  const own = $derived(block.form === 'one' ? [s] : block.form === 'when' ? block.items : block.rows.map((r) => r.s));
  const picked = $derived([...own, ...examples].find((x) => x.n === open));
  const panel = $derived('evidence-' + passage.id + '-' + String(block.key));
  const lead = $derived(block.form === 'when' ? sharedStart(block.items.map((i) => i.condition ?? '')) : '');
  const computed = $derived(s.run.example !== undefined);
  /** A two-mark sentence reads as a small table: first mark = the row, second mark = what fills it. */
  const table = $derived.by(() => {
    if (block.form !== 'same') return null;
    if (computed) return { heads: block.columns, rows: block.rows.map((r) => ({ name: r.fills[0]!, cells: [r] })) };
    if (block.columns.length < 2) return null;
    return { heads: block.columns, rows: [...Map.groupBy(block.rows, (r) => r.fills[0]!)].map(([name, cells]) => ({ name, cells })) };
  });
  /** The changed words sit under the column that holds the mark. */
  const under = $derived(marks.some((m) => m.part === 'conclusion') || s.condition === null ? 'conclusion' : 'condition');
  const HEAD: Record<Part, string> = { condition: 'In the condition', conclusion: 'In the statement' };
  const heads = $derived(table === null ? [] : table.heads[0] === table.heads[1] ? ['Dotted underline', 'Double underline'] : table.heads.map((p) => HEAD[p]));
</script>

{#snippet words(x: Statement, part: Part)}
  {#each pieces(x, part, marks) as p, i (i)}<span class:force={p.strong} class:mark={p.column !== null} class:second={p.column === 1}>{p.t}</span>{/each}{#if part === 'conclusion' && x.form === 'sentence'}<span class="star" aria-hidden="true">*</span><span class="unseen"> (the knowledge base’s own sentence)</span>{/if}
{/snippet}

{#snippet evidence(whole: boolean)}
  {#if picked}
    <Evidence id={panel} {passage} s={picked} {whole} onclose={() => { onpick(picked.n); }} />
  {/if}
{/snippet}

<div class="block" class:struck={s.superseded !== null} class:conditional={s.condition !== null && block.form !== 'when'}>
  {#if block.form === 'when'}
    <p class="say plain">{@render words(s, 'conclusion')}</p>
    <ul class="cases" aria-label="Each of these conditions leads to the statement above">
      {#each block.items as x (x.n)}
        <li>
          <button type="button" class="pick" aria-expanded={open === x.n} aria-controls={open === x.n ? panel : undefined} onclick={() => { onpick(x.n); }}
            ><span class="lead">if {lead}</span>{(x.condition ?? '').slice(lead.length)}</button>
          {#if open === x.n}{@render evidence(true)}{/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="say">
      <button type="button" class="pick" aria-expanded={open === s.n} aria-controls={open === s.n ? panel : undefined} onclick={() => { onpick(s.n); }}
        >{#if s.superseded}<s>{@render words(s, 'conclusion')}</s>{:else}{@render words(s, 'conclusion')}{/if}</button>
    </p>
    {#if s.condition !== null}
      <p class="if">{#if s.superseded}<s>if {@render words(s, 'condition')}.</s>{:else}if {@render words(s, 'condition')}.{/if}</p>
    {/if}
    {#if s.superseded}
      <p class="after">Superseded {dateText(s.superseded.date)} by the <a href={s.superseded.url} target="_blank" rel="noreferrer">{s.superseded.law}</a></p>
    {/if}
    {#if block.form === 'same' && table === null}
      <div class="also {under}">
        <span class="with">The same with</span>
        <ul>
          {#each block.rows.slice(1) as r (r.s.n)}
            <li><button type="button" class="pick fill" aria-expanded={open === r.s.n} aria-controls={open === r.s.n ? panel : undefined} onclick={() => { onpick(r.s.n); }}><span class="mark">{r.fills[0]}</span></button></li>
          {/each}
        </ul>
      </div>
    {:else if table !== null}
      <table>
        <caption>The same sentence with other words in the marked places</caption>
        <thead>
          <tr>{#each heads as h, i (i)}<th scope="col">{h}</th>{/each}{#if computed}<th scope="col">Example: 10 gives</th>{/if}</tr>
        </thead>
        <tbody>
          {#each table.rows as row, i (i)}
            {@const only = row.cells[0]!}
            <tr>
              {#if computed}
                <th scope="row"><button type="button" class="pick fill" aria-expanded={open === only.s.n} aria-controls={open === only.s.n ? panel : undefined} onclick={() => { onpick(only.s.n); }}><span class="mark">{row.name}</span></button></th>
                {#if block.form === 'same' && block.columns.length > 1}<td class="figure"><span class="mark second">{only.fills[1]}</span></td>{/if}
                <td class="figure">{only.s.run.computed?.join(', ')}</td>
              {:else}
                <th scope="row"><span class="mark">{row.name}</span></th>
                <td>
                  <ul>
                    {#each row.cells as r (r.s.n)}
                      <li><button type="button" class="pick fill" aria-expanded={open === r.s.n} aria-controls={open === r.s.n ? panel : undefined} onclick={() => { onpick(r.s.n); }}><span class="mark second">{r.fills[1]}</span></button></li>
                    {/each}
                  </ul>
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    {:else if computed}
      <p class="after">Example: with {s.run.example} for each unknown amount, Prolog calculated {s.run.computed?.join(', ')}.</p>
    {/if}
  {/if}

  {#if own.some((x) => x.n === open) && block.form !== 'when'}{@render evidence(block.form === 'same')}{/if}

  {#each examples as x (x.n)}
    <p class="after">
      <button type="button" class="pick fill" aria-expanded={open === x.n} aria-controls={open === x.n ? panel : undefined} onclick={() => { onpick(x.n); }}>Examples of {x.examples[0]}</button>:
      {x.examples.slice(1).join(', ')}
    </p>
    {#if open === x.n}{@render evidence(true)}{/if}
  {/each}
</div>

<style>
  .block {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.25rem 2.25rem;
    scroll-margin-top: 1.5rem;
  }

  p,
  ul {
    margin: 0;
    padding: 0;
  }

  ul {
    list-style: none;
  }

  .say {
    max-width: 40rem;
    font-family: var(--font-prose);
    font-size: 1.125rem;
    line-height: 1.5;
    overflow-wrap: break-word;
  }

  .force {
    font-weight: 700;
  }

  .mark {
    text-decoration: underline;
    text-decoration-color: var(--action);
    text-decoration-style: dotted;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.22em;
  }

  .mark.second {
    text-decoration-style: double;
    text-decoration-thickness: 1px;
  }

  .star {
    color: var(--text-muted);
  }

  .unseen {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* A statement is its own button; the triangle in the margin says that it opens. */
  .pick {
    position: relative;
    border: 0;
    border-radius: 0.1rem;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }

  .say .pick,
  .cases .pick {
    padding-inline-start: 1.1rem;
  }

  .plain,
  .if,
  .also,
  .after,
  table {
    margin-inline-start: 1.1rem;
  }

  .say .pick::before,
  .cases .pick::before {
    position: absolute;
    top: 0.46em;
    left: 0;
    border: 0.28rem solid transparent;
    border-left: 0.42rem solid var(--action);
    content: '';
    transform-origin: 30% 50%;
  }

  .pick[aria-expanded='true']::before {
    transform: rotate(90deg);
  }

  .pick:hover {
    color: var(--action);
  }

  .pick:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
  }

  .fill {
    padding-block: 0.2rem;
    line-height: 1.5;
    color: var(--text);
  }

  .fill[aria-expanded='true'] {
    color: var(--action);
    font-weight: 700;
  }

  .if {
    max-width: 40rem;
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .cases {
    display: grid;
    gap: 0.35rem;
    margin: 0.15rem 0 0 1.1rem;
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .lead {
    color: var(--text-muted);
  }

  .also {
    display: flex;
    gap: 0 1.1rem;
    align-items: start;
    font-size: 0.9375rem;
    line-height: 1.5;
  }

  .with {
    flex: none;
    padding-block: 0.2rem;
    color: var(--text-muted);
  }

  .also ul,
  td ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.4rem;
  }

  .after {
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .after .fill {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--border);
    text-underline-offset: 0.2em;
  }

  .after a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  .struck s {
    text-decoration-thickness: 1px;
  }

  .struck .say {
    font-size: 1rem;
  }

  table {
    justify-self: start;
    max-width: 44rem;
    margin-top: 0.35rem;
    border-collapse: collapse;
    font-size: 0.9375rem;
    line-height: 1.45;
  }

  caption {
    padding-bottom: 0.2rem;
    color: var(--text-muted);
    text-align: start;
  }

  th,
  td {
    padding: 0.1rem 1rem 0.1rem 0;
    font-weight: 400;
    text-align: start;
    vertical-align: top;
  }

  tbody th,
  td {
    line-height: 1.5;
  }

  tbody th > .mark {
    display: inline-block;
    padding-block: 0.2rem;
  }

  thead th {
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .figure {
    padding-block: 0.3rem;
    font-variant-numeric: tabular-nums;
  }

  /* Room for two columns: what the statement says, and beside it when. */
  @container answer (min-width: 44rem) {
    .block {
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    }

    th,
    td {
      padding-inline-end: 2rem;
    }

    caption,
    th {
      white-space: nowrap;
    }

    .block > :global(*) {
      grid-column: 1 / -1;
    }

    .conditional > .say {
      grid-column: 1;
    }

    .conditional > .if {
      grid-row: 1;
      grid-column: 2;
      margin: 0.15rem 0 0;
    }

    .conditional:has(> .also.conclusion) > .if {
      grid-row: 1 / span 2;
    }

    .conditional > .also.conclusion {
      grid-column: 1;
      align-self: start;
    }

    .conditional > .also.condition {
      grid-column: 2;
      margin-inline-start: 0;
    }

    .conditional:has(> .also.condition) > .say {
      grid-row: 1 / span 2;
    }
  }
</style>
