<script lang="ts">
  import {
    byConclusion, go, gradeText, KIND_LABEL, pdfHref, shown,
    type Passage, type Statement,
  } from '../../shared/data.js';

  let { p, id, evidence }: { p: Passage; id: string; evidence?: Statement } = $props();
  let statements = $derived(shown(p));
  let obsolete = $derived(statements.every(s => s.superseded !== null));
  let examples = $derived(statements.filter(s => s.role === 'example'));
  let items = $derived(statements.filter(s => s.role !== 'example'));
  // Keep sentence order. Only consecutive repetitions can share a disclosure.
  let folds = $derived(byConclusion(items).map(g => g.items).filter(g =>
    g.length > 2 && g.every((s, i) => s.n === g[0]!.n + i && s.condition && s.run.derived && s.run.example === undefined)
  ));
  let first = $derived(items.filter(s => !folds.some(group => group.slice(1).includes(s))));
  let quote: HTMLQuoteElement;
  let expanded = $state(false);
  let long = $state(false);

  $effect(() => {
    if (expanded || evidence) return;
    const observer = new ResizeObserver(() => (long = quote.scrollHeight > quote.clientHeight + 1));
    observer.observe(quote);
    return () => observer.disconnect();
  });
</script>

{#snippet runNotes(s: Statement)}
  {#if !s.run.derived}
    <strong class="warn">Prolog did not prove this statement.</strong>
  {/if}
  {#if s.run.example !== undefined}
    <span class="calculation">Example input: <b>{s.run.example}</b>. Prolog calculated <b>{s.run.computed?.join(', ')}</b>.</span>
  {/if}
  {#if s.superseded}
    <span class="law">Superseded {s.superseded.date} by <a href={s.superseded.url}>{s.superseded.law}</a></span>
  {/if}
{/snippet}

{#snippet statement(s: Statement)}
  <div class="branch">
    <button class="statement" id={p.id + ':' + s.n}
      onclick={() => go({view:'question', id, at: {passage:p.id, n:s.n}}, true)}>
      <span class="number"><span class="visuallyHidden">Sentence{' '}</span>{s.n}</span>
      <span>
        {#if s.form === 'sentence'}<span class="kb">KB</span> {/if}
        {#if s.superseded}
          <s>{s.text}</s>
        {:else if s.condition && s.text.toLowerCase().endsWith(s.conclusion.toLowerCase())}
          {s.text.slice(0, -s.conclusion.length)}<strong>{s.text.slice(-s.conclusion.length)}</strong>
        {:else}
          {s.text}
        {/if}
        <span class="inspect">Evidence</span>
      </span>
    </button>
    {@render runNotes(s)}
  </div>
{/snippet}

<section class:obsolete class:proof={!!evidence} id={p.id} aria-labelledby={p.id + '-kind'} tabindex="-1">
  {#if obsolete}<h2 class="warn">These statements no longer apply</h2>{/if}
  <div class="spread">
    <div class="source" class:expanded>
      <div class="byline">
        <h2 id={p.id + '-kind'}>{KIND_LABEL[p.kind]}{p.kind === 'recommendation' && p.rec ? ' ' + p.rec : ''}</h2>
        <a href={pdfHref(p)} target="_blank" rel="noreferrer">Page {p.page}</a>
      </div>
      {#if p.grade}<p class="grade">{gradeText(p.grade)}</p>{/if}
      {#if evidence}<p class="section">{p.section}</p>{/if}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Long passages have an independent scroll area; keyboard users must reach it.) -->
      <blockquote bind:this={quote} class:expanded aria-label="CDC guideline passage" tabindex={long && !expanded && !evidence ? 0 : undefined}>
        {#if obsolete}<s>{p.source}</s>{:else}{p.source}{/if}
      </blockquote>
      {#if long && !evidence}
        <button class="expand" aria-expanded={expanded} onclick={() => expanded = !expanded}>
          {expanded ? 'Collapse passage' : 'Expand full passage'}
        </button>
      {/if}
    </div>
    {#if evidence}
      <div class="proofBody">
        <h3>Knowledge base sentence {evidence.n}</h3>
        <p class="ace">{#if evidence.superseded}<s>{evidence.ace}</s>{:else}{evidence.ace}{/if}</p>
        {#if evidence.role === 'example'}<strong>This is an example, not advice.</strong>{/if}
        {@render runNotes(evidence)}
        <h3>Recorded Prolog run</h3>
        {#if evidence.run.derived}<p>Prolog proved this statement.</p>{/if}
        <dl>
          <dt>Clauses</dt><dd>{evidence.run.clauses}</dd>
          <dt>Premises</dt><dd>{evidence.run.premises}</dd>
        </dl>
      </div>
    {:else}
      <div class="logic">
        <h3>Prolog: {statements.length} {obsolete ? 'unproved ' : ''}{statements.length === 1 ? 'statement' : 'statements'}</h3>
        {#each first as s (s.n)}
          {@const fold = folds.find(g => g[0] === s)}
          {@render statement(s)}
          {#if fold}
            <details>
              <summary>{fold.length - 1} more conditions give the same conclusion</summary>
              {#each fold.slice(1) as other}{@render statement(other)}{/each}
            </details>
          {/if}
        {/each}
        {#if examples.length}
          <h4>Examples from this passage</h4>
          <ul>
            {#each examples as example}
              <li>{@render statement(example)}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  section { margin-bottom: 1.4rem; background: var(--surface-raised); scroll-margin: 1rem; }
  .spread { display: grid; grid-template-columns: var(--join) minmax(0, 1fr); align-items: start; }
  .source { position: sticky; top: .5rem; padding: var(--inset); }
  .source.expanded, .proof .source { position: static; }
  .byline { display: flex; align-items: baseline; flex-wrap: wrap; gap: .3rem .8rem; justify-content: space-between; }
  .byline a { flex: none; font-size: .95rem; }
  h2, h3, h4, p, blockquote, ul, li, dd { margin: 0; }
  h2, h3 { line-height: 1.25; font-size: 1.2rem; font-weight: 690; }
  .grade, .section { margin-top: .3rem; line-height: 1.35; color: var(--text-muted); }
  blockquote {
    margin-top: .85rem; font: 425 1.02rem/1.64 var(--font-prose);
    max-height: round(down, max(12rem, 62dvh), 1lh); overflow: auto;
  }
  blockquote.expanded, .proof blockquote { max-height: none; }
  .expand { text-decoration: underline; margin-top: .6rem; min-height: 2.2rem; font-weight: 600; }
  .logic, .proofBody { position: relative; padding: .65rem var(--inset) 1rem 2.45rem; min-width: 0; }
  .logic h3 { display: none; }
  .logic::before {
    content: ''; position: absolute; top: 2.25rem; bottom: 2rem; left: .1rem;
    border-left: 2px solid var(--border);
  }
  .branch { position: relative; }
  .statement {
    display: block; font-size: 1.07rem; line-height: 1.45; padding: .75rem .85rem;
    color: var(--text); width: 100%; scroll-margin: 1rem;
  }
  .statement::before {
    content: ''; position: absolute; left: -2.35rem; top: 1.52rem;
    width: .9rem; border-top: 2px solid var(--border);
  }
  .logic > .branch:first-of-type .statement::before { left: -3.1rem; width: 1.5rem; }
  .logic > .branch:last-child::after, li:last-child .branch::after {
    content: ''; position: absolute; top: calc(1.52rem + 2px); bottom: 0; left: -2.35rem;
    width: 3px; background: var(--surface-raised);
  }
  .source:is(:hover, :focus-within) + .logic .branch::after { background: var(--surface-sunken); }
  .number {
    position: absolute; display: grid; place-items: center; left: -1.85rem; top: .65rem;
    width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 2px solid var(--border);
    color: var(--action); font-weight: 650; font-size: .93rem; background: var(--surface-raised);
    font-variant-numeric: tabular-nums;
  }
  .visuallyHidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .inspect { margin-left: .2rem; text-decoration: underline; color: var(--action); font-size: .9rem; font-weight: 560; }
  strong { font-weight: 660; }
  .kb { color: var(--action); font-size: .9em; font-weight: 660; margin-right: .25rem; }
  .warn, .law { color: var(--warn); }
  .warn, .law, .calculation { display: block; padding: .1rem .85rem .4rem; }
  .calculation { color: var(--action); font-size: 1rem; }
  .branch:has(.calculation) .statement { padding-bottom: .1rem; }
  section > h2 { padding: 1rem var(--inset) 0; }
  .spread:is(:hover, :focus-within) .source { box-shadow: inset .3rem 0 var(--action); background: var(--surface-sunken); }
  .branch:is(:hover, :focus-within), .source:is(:hover, :focus-within) + .logic { background: var(--surface-sunken); }
  .spread:is(:hover, :focus-within) .logic::before, .spread:is(:hover, :focus-within) .statement::before { border-color: var(--action); }
  .branch:is(:hover, :focus-within) .number, .source:is(:hover, :focus-within) + .logic .number {
    background: var(--action); color: var(--action-text); border-color: var(--action);
  }
  ul { list-style: none; padding: 0; }
  li .statement { font-size: 1rem; }
  summary, h4 { color: var(--action); padding: .6rem .85rem; font-size: 1rem; font-weight: 630; }
  summary { text-decoration: underline; }
  .proofBody { background: var(--surface-sunken); margin: var(--inset); padding: 1.2rem; }
  .proofBody h3 { color: var(--action); }
  .proofBody p { font-size: 1.08rem; margin-top: .6rem; }
  .proofBody .ace { margin-bottom: 1.4rem; }
  .proofBody :is(.law,.warn,.calculation) { padding-left: 0; }
  .proofBody h3:not(:first-child) { margin-top: 1.5rem; }
  dl { display: grid; grid-template-columns: auto auto; gap: .4rem 2rem; width: fit-content; font-size: 1.08rem; }
  dd { font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; }
  @media (max-width: 48rem) {
    .spread { display: block; }
    .source { position: static; }
    section { border-top: .28rem solid var(--action); }
    blockquote { max-height: 6lh; font-size: .97rem; line-height: 1.55; margin-top: .6rem; }
    .logic { padding: .3rem .45rem .5rem 2.55rem; }
    .logic h3 { display: block; font-size: .95rem; color: var(--action); padding-left: .65rem; }
    .logic::before { top: .8rem; left: .5rem; }
    .statement { font-size: 1rem; padding: .75rem .6rem; }
    .statement::before, .logic > .branch:first-of-type .statement::before { left: -2.05rem; width: .75rem; }
    .logic > .branch:last-child::after, li:last-child .branch::after { left: -2.05rem; }
    .number { left: -1.65rem; width: 1.7rem; height: 1.7rem; font-size: .9rem; }
    h2, h3 { font-size: 1.1rem; }
    .proof .spread { display: flex; flex-direction: column; align-items: stretch; padding: var(--inset); }
    .proof .source { display: contents; }
    .proofBody { order: 1; margin: .9rem -.8rem; padding: .9rem; }
    .proof blockquote { order: 2; margin: 0; }
    .proofBody p { font-size: 1rem; }
    .proofBody .ace { margin-bottom: 1rem; }
    .proofBody h3:not(:first-child) { margin-top: 1rem; }
    dl { display: flex; flex-wrap: wrap; gap: .3rem .75rem; font-size: 1rem; margin: .6rem 0 0; }
    dd { margin-right: .75rem; }
  }
</style>
