<script lang="ts">
  import { gradeText, KIND_LABEL, pdfHref, type Question } from '../../shared/data.js';
  import { blocksOf, capital, firstOf, plural, type Block, type Stop } from './course.js';
  import Row from './Row.svelte';
  import Words from './Words.svelte';

  interface Props { question: Question; stop: Stop; first: boolean; full: boolean; onFull: () => void; at: { passage: string; n: number } | null }
  let { question, stop, first, full, onFull, at }: Props = $props();
  const p = $derived(stop.passage);
  const blocks = $derived(blocksOf(stop.list));
  const cut = $derived(full ? blocks : firstOf(blocks, first ? LEAD : SHORT));
  const hidden = $derived(full ? 0 : stop.list.length + stop.examples.length - cut.reduce((n, b) => n + b.items.length, 0));
  /** The text above in the same role, for the words a statement repeats. */
  const above = (i: number, j: number, part: 'condition' | 'conclusion'): string | null => {
    const say = (b: Block, k: number): string | null => {
      const s = b.items.at(k);
      return s === undefined ? null : part === 'conclusion' ? s.conclusion : s.condition === null ? null : 'If ' + s.condition;
    };
    return j > 0 ? say(cut[i]!, j - 1) : i > 0 ? say(cut[i - 1]!, -1) : null;
  };
  const partId = (i: number): string => 'b-' + p.id + '-' + String(i);
</script>

<script lang="ts" module>
  export const LEAD = 10;
  export const SHORT = 3;
</script>

<li class={['stop', p.kind]} class:first>
  <i class="node" aria-hidden="true"></i>
  <div class="about">
    <h2>{KIND_LABEL[p.kind]}{p.kind === 'recommendation' ? ' ' + String(p.rec) : ''}</h2>
    {#if p.grade}<p>{gradeText(p.grade)}</p>{/if}
    <p><a href={pdfHref(p)} target="_blank" rel="noreferrer">Page {p.page}</a>{p.kind === 'implementation' && p.rec !== null ? ', for Recommendation ' + String(p.rec) : ''}</p>
  </div>
  <div class="says">
    {#each cut as b, i (i)}
      {@const head = b.items[0]!}
      <div class="block">
        {#if b.kind === 'cases'}
          <p class="conclusion" id={partId(i)}><Words text={head.conclusion} before={above(i, 0, 'conclusion')} modal /></p>
          <p class="each">This holds in each of these cases:</p>
          <ul>
            {#each b.items as s, j (s.n)}<Row {question} passage={p} {s} as="case" before={j > 0 ? above(i, j, 'condition') : null} other={partId(i)} {at} />{/each}
          </ul>
        {:else}
          {#if head.condition !== null}
            <p class="condition" id={partId(i)}><Words text={'If ' + head.condition} before={above(i, 0, 'condition')} />:</p>
          {/if}
          <ul class="thens">
            {#each b.items as s, j (s.n)}<Row {question} passage={p} {s} as="then" before={above(i, j, 'conclusion')} other={head.condition === null ? undefined : partId(i)} {at} />{/each}
          </ul>
        {/if}
      </div>
    {/each}
    {#if (full || hidden === 0) && stop.examples.length > 0}
      <div class="block examples">
        <p class="each">Examples this passage lists. They are not advice.</p>
        <ul>{#each stop.examples as s (s.n)}<Row {question} passage={p} s={{ ...s, examples: [capital(s.examples[0] ?? ''), ...s.examples.slice(1)] }} as="examples" {at} />{/each}</ul>
      </div>
    {/if}
    {#if hidden > 0}
      <button type="button" class="more" onclick={onFull}>Show {plural(hidden, 'more statement')} from this passage</button>
    {/if}
  </div>
</li>

<style>
  .stop { position: relative; display: grid; grid-template-columns: 11.5rem minmax(0, 1fr); gap: 0 1.75rem; padding: 0 0 2.1rem 2rem; }
  .stop::before { content: ''; position: absolute; left: -1.5px; top: 0; bottom: 0; border-left: 3px solid var(--action); }
  .node { position: absolute; left: 0; top: 0.72rem; border-radius: 50%; translate: -50% -50%; }
  .recommendation > .node { width: 21px; height: 21px; background: var(--action); }
  .implementation > .node { width: 15px; height: 15px; border: 3.5px solid var(--action); background: var(--surface); }
  .supporting > .node { width: 9px; height: 9px; background: var(--action); }

  h2 { margin: 0; font-size: 0.9375rem; font-weight: 700; line-height: 1.45; }
  .about p { margin: 0.1rem 0 0; color: var(--text-muted); font-size: 0.875rem; line-height: 1.4; }
  .about a { color: inherit; text-decoration-color: var(--border); text-underline-offset: 0.2em; }
  .about a:hover { color: var(--action); }

  .says { font-size: 1rem; }
  .first.recommendation .says { font-size: 1.125rem; }
  .block + .block { margin-top: 1rem; }
  ul { list-style: none; margin: 0; padding: 0 0 0 1.75rem; }
  .conclusion, .condition { margin: 0; max-width: 44rem; line-height: 1.45; }
  .conclusion { font-weight: 520; }
  .each { margin: 0.25rem 0 0; color: var(--text-muted); font-size: 0.875rem; }
  .thens { font-weight: 520; }
  .examples ul { font-size: 0.9375rem; }
  .more {
    margin: 0.7rem 0 0; min-height: 2.25rem; padding: 0.3rem 0.9rem; border: 1.5px solid var(--border); border-radius: 3px;
    background: none; color: var(--action); font-size: 0.875rem; font-weight: 620; text-align: left; cursor: pointer;
  }
  .more:hover { border-color: var(--action); }

  @media (max-width: 61.99rem) {
    .stop { display: block; padding: 0 0 1.75rem 1.5rem; }
    .about { margin-bottom: 0.6rem; }
    .about p { display: inline; }
    .about p + p::before { content: ' '; }
    .first.recommendation .says { font-size: 1.0625rem; }
    ul { padding-left: 1.4rem; }
    .more { min-height: 2.75rem; width: 100%; }
  }
</style>
