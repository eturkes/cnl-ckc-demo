<script lang="ts">
  // Statements under their source line. A row = one conclusion with each condition it holds under.
  import { gradeText, KIND_LABEL, type Catalog, type Passage, type Statement } from '../../shared/data.js';
  import Item from './Item.svelte';
  import { FEW, shareOpening, type Block, type Row } from './lanes.js';
  import Words from './Words.svelte';

  let { c, blocks, selected, toggle, all = false, old = false }: {
    c: Catalog; blocks: Block[]; selected: { passage: string; n: number } | null; toggle: (passage: string, n: number) => void; all?: boolean; old?: boolean;
  } = $props();

  let unfolded = $state<Record<string, boolean>>({});
  const isOpen = (p: Passage, s: Statement) => selected !== null && selected.passage === p.id && selected.n === s.n;
  const keyOf = (r: Row) => r.passage.id + ':' + String((r.items[0] ?? r.examples[0])!.n);
  const conditionsOf = (r: Row) => {
    const shared = shareOpening(r.items.map((s) => s.condition ?? ''));
    const every = r.items.map((s, i) => ({ s, words: shared === null ? 'If ' + (s.condition ?? '') : shared.rest[i]! }));
    const whole = all || unfolded[keyOf(r)] === true || every.length <= FEW + 1 || r.items.slice(FEW).some((s) => isOpen(r.passage, s));
    return { opening: shared?.opening ?? null, list: whole ? every : every.slice(0, FEW), more: whole ? 0 : every.length - FEW };
  };
  // The variables of a calculation are the single capitals of the statement: known ones stand in its condition.
  const letters = (text: string) => [...new Set(text.match(/\b[B-Z]\b/gu) ?? [])];
  const worked = (s: Statement) => {
    const known = letters(s.condition ?? '');
    const found = letters(s.conclusion).filter((x) => !known.includes(x));
    const given = known.map((x) => x + ' = ' + String(s.run.example)).join(' and ');
    const got = s.run.computed ?? [];
    return 'Example: with ' + given + (got.length === 0 ? ', the run held.' : ', the engine calculated ' + found.map((x, i) => x + ' = ' + String(got[i] ?? got[0])).join(' and ') + '.');
  };
  const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
</script>

{#snippet law(s: Statement)}
  {#if s.superseded !== null}
    <p class="law">Superseded {day(s.superseded.date)} by <a href={s.superseded.url} target="_blank" rel="noreferrer">{s.superseded.law}</a></p>
  {/if}
{/snippet}

<div class="blocks" class:old>
  {#each blocks as block (block.passage.id)}
    {@const p = block.passage}
    <section class="block">
      <p class="source">
        {#if p.kind === 'recommendation'}
          <b>Recommendation {p.rec}</b>{#if p.grade !== null}<span>{gradeText(p.grade)}</span>{/if}
        {:else}
          <span>{KIND_LABEL[p.kind]}{p.rec === null ? '' : ' for recommendation ' + String(p.rec)}</span>
        {/if}
        <span>page {p.page}</span>
      </p>
      <ul class="rows">
        {#each block.rows as row (keyOf(row))}
          <li>
            {#if row.items.length === 1}
              {@const s = row.items[0]!}
              <Item {c} passage={row.passage} statement={s} open={isOpen(row.passage, s)} {toggle}>
                <span class="action"><Words statement={s} /></span>
                {#if s.condition !== null}<span class="when"><b>If</b> {s.condition}</span>{/if}
                {#if s.run.example !== undefined}<span class="worked">{worked(s)}</span>{/if}
              </Item>
              {@render law(s)}
            {:else if row.items.length > 1}
              {@const when = conditionsOf(row)}
              <p class="action shared"><Words statement={row.items[0]!} /></p>
              <p class="lead">
                {#if when.opening === null}In each of these {row.items.length} situations:
                {:else}<b>If</b> {when.opening}, in each of these {row.items.length} situations:{/if}
              </p>
              <ul class="conditions">
                {#each when.list as { s, words } (s.n)}
                  <li><Item {c} passage={row.passage} statement={s} open={isOpen(row.passage, s)} {toggle}><span class="when">{words}</span>{#if s.run.example !== undefined}<span class="worked">{worked(s)}</span>{/if}</Item>{@render law(s)}</li>
                {/each}
              </ul>
              {#if when.more > 0}
                <button class="more" type="button" onclick={() => { unfolded[keyOf(row)] = true; }}>Show {when.more} more situations</button>
              {/if}
            {/if}
            {#each row.examples as e (e.n)}
              <div class="examples">
                <Item {c} passage={row.passage} statement={e} open={isOpen(row.passage, e)} {toggle}>
                  <span class="eg"><i>{e.strength === 'can' ? 'Possible example of' : e.examples.length > 2 ? 'Examples of' : 'Example of'} {e.examples[0]}:</i> {e.examples.slice(1).join(', ')}</span>
                </Item>
              </div>
            {/each}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .blocks {
    display: grid;
    gap: 1.75rem;
  }
  .source {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.875rem;
    margin: 0 0 0.25rem;
    color: var(--text-muted);
    font-size: 0.8125rem;
    line-height: 1.5;
  }
  .source b {
    color: var(--text);
    font-weight: 700;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rows {
    display: grid;
    gap: 0.375rem;
  }
  .action {
    display: block;
    font-size: 1.0625rem;
    line-height: 1.45;
    overflow-wrap: break-word;
  }
  .shared {
    margin: 0;
    padding: 0.5rem 1.625rem 0 0;
  }
  .when {
    display: block;
    font-size: 0.9375rem;
    line-height: 1.5;
    overflow-wrap: break-word;
  }
  .action + .when {
    margin-top: 0.2rem;
  }
  .when b,
  .lead b {
    font-weight: 700;
  }
  .worked {
    display: block;
    margin-top: 0.2rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
  .lead {
    margin: 0.25rem 0 0;
    font-size: 0.9375rem;
    line-height: 1.5;
  }
  .conditions {
    margin: 0.125rem 0 0;
    border-left: 1px solid var(--border);
    padding-left: 0.875rem;
  }
  .conditions :global(.item > button) {
    padding: 0.25rem 0;
  }
  .examples {
    padding-left: 0.875rem;
  }
  .examples :global(.item > button) {
    padding: 0.25rem 0;
  }
  .eg {
    color: var(--text-muted);
    font-size: 0.875rem;
  }
  .more {
    margin: 0.25rem 0 0.25rem 0.875rem;
    border: 0;
    padding: 0.25rem 0;
    background: none;
    color: var(--action);
    font-size: 0.875rem;
    font-weight: 650;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  .more:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .old .action,
  .old .when {
    text-decoration: line-through;
    text-decoration-color: var(--text-muted);
  }
  .old :global(b) {
    color: inherit;
  }
  .law {
    margin: 0 0 0.5rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }
  .law a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }
</style>
