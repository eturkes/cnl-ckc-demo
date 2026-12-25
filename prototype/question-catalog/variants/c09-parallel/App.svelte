<script lang="ts">
  import { tick } from 'svelte';
  import {
    KIND_LABEL, go, loadCatalog, markReady, readHash, recordedNote, shown,
    type Catalog, type HashState, type Question,
  } from '../../shared/data.js';
  import Finder from './Finder.svelte';
  import Pair from './Pair.svelte';

  let c = $state.raw<Catalog | null>(null);
  let view = $state.raw<HashState>(readHash());
  let failed = $state(false);
  let selection = $derived(new URLSearchParams(view.view === 'question' ? location.hash.slice(1) : '').has('s'));
  let query = $derived(view.view === 'find' ? view.query : '');
  let id = $derived(view.view === 'question' ? view.id : '');
  let at = $derived(view.view === 'question' ? view.at : null);
  let question = $derived(c?.questions.find(q => q.id === id));
  let passages = $derived(question?.passages.map(key => c!.passages[key]!) ?? []);
  let source = $derived(passages.find(p => p.id === at?.passage));
  let sentence = $derived(source && shown(source).find(s => s.n === at?.n));
  let superseded = $derived(passages.flatMap(p => shown(p).filter(s => s.superseded).map(() => p)));
  let withKB = $derived(passages.some(p => shown(p).some(s => s.form === 'sentence')));
  let previous = '';
  let previousAt = '';
  let list: HashState | null = null;
  let restore = $state('');

  $effect(() => {
    const sync = () => (view = readHash());
    addEventListener('hashchange', sync);
    addEventListener('popstate', sync);
    void loadCatalog().then(data => (c = data)).catch(() => (failed = true));
    return () => {
      removeEventListener('hashchange', sync);
      removeEventListener('popstate', sync);
    };
  });

  function choose(q: Question) {
    list = view;
    restore = q.id;
    go({ view: 'question', id: q.id, at: null });
  }
  function back() {
    if (list) history.back();
    else go({ view: 'start' }, true);
  }
  function jump(target: string) {
    const el = document.getElementById(target);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
  }

  $effect(() => {
    if (!c && !failed) return;
    const key = at ? at.passage + ':' + at.n : '';
    const changed = previous !== id || previousAt !== key;
    const returnTo = previous === id && !key && previousAt ? previousAt : null;
    previous = id;
    previousAt = key;
    void view;
    void tick().then(async () => {
      await document.fonts.ready;
      if (changed && id) {
        const button = returnTo && document.getElementById(returnTo);
        if (button) {
          const fold = button.closest('details');
          if (fold) fold.open = true;
          button.focus({ preventScroll: true });
          button.scrollIntoView({ block: 'center' });
        } else {
          window.scrollTo(0, 0);
          document.querySelector('h1')?.focus({ preventScroll: true });
        }
      }
      markReady();
    });
  });
</script>

<svelte:head>
  <title>{question?.text ?? 'Prepared questions in parallel'}</title>
</svelte:head>

<main class:finder={!id}>
  {#if failed}
    <h1>We could not load the questions.</h1>
    <button onclick={() => location.reload()}>Reload the list</button>
  {:else if !c}
    <p>Loading the questions.</p>
  {:else if view.view !== 'question'}
    <Finder {c} {query} {choose} {restore} />
  {:else if !question || (selection && !sentence)}
    <h1 tabindex="-1">{question ? 'We could not find that statement.' : 'We could not find that question.'}</h1>
    <button onclick={back}>Back to questions</button>
  {:else}
    <nav>
      <button aria-label="Back to questions" onclick={back}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 2 4 8l6 6"/></svg>
        <span class="back"><span class="wide">Back to{' '}</span>questions</span>
      </button>
      {#if sentence}
        <button onclick={() => go({ view: 'question', id, at: null }, true)}>Back to the answer</button>
      {:else}
        <div class="jump">
          <label>
            {passages.length} passages
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m2 5 6 6 6-6"/></svg>
            <select aria-label="Jump to a passage" onchange={event => {
              const field = event.currentTarget;
              if (field.value) jump(field.value);
              field.selectedIndex = 0;
            }}>
              <option value="">Jump to a passage</option>
              {#each passages as p, i}
                <option value={p.id}>{i + 1}. {KIND_LABEL[p.kind]}, page {p.page}{shown(p).some(s => s.superseded) ? ' (superseded)' : ''}</option>
              {/each}
            </select>
          </label>
          <span>{question.counts.statements} statements</span>
        </div>
      {/if}
    </nav>
    <h1 tabindex="-1">{question.text}</h1>
    <p class="note">{recordedNote(c)} <span>This demo has no clinical use.</span></p>
    {#if superseded.length}
      <p class="notice">The run did not prove {superseded.length} statements.
        {#if !sentence}
          <button onclick={() => jump(superseded[0]!.id)}>See what no longer applies</button>
        {:else}
          They no longer apply.
        {/if}
      </p>
    {/if}
    {#key sentence}
      <details class="limits">
        <summary>Recommendations do not apply if {c.exclusions.slice(0, 2).map(e => e.condition).join(' or ')}.
          <span>All {c.exclusions.length} exclusions</span>
        </summary>
        <ul>
          {#each c.exclusions as exclusion}
            <li>
              {exclusion.condition}
              <small>{exclusion.sources.map(ref => ref.document + ', sentence ' + ref.sentence).join('; ')}</small>
            </li>
          {/each}
        </ul>
      </details>
    {/key}
    {#if sentence}<h2>Evidence for statement {sentence.n}</h2>{/if}
    <div class="headings">
      <span>CDC guideline</span>
      <span>{sentence ? 'Prolog run' : 'Prolog statements'}</span>
    </div>
    {#if withKB && !sentence}
      <p class="key"><b>KB</b> = the knowledge base’s own wording.</p>
    {/if}
    {#if sentence && source}
      <Pair p={source} {id} evidence={sentence} />
    {:else}
      {#each passages as p (p.id)}
        <Pair {p} {id} />
      {/each}
      <button onclick={back}>Back to questions</button>
    {/if}
  {/if}
  <footer>
    {#if !id}This demo has no clinical use.{/if} CDC does not endorse this demo.
    The guideline is free on the CDC website.
  </footer>
</main>

<style>
  main {
    max-width: 75rem;
    padding: 1.25rem clamp(1rem, 4vw, 3rem) 2rem;
    margin: 0 auto;
    overflow-wrap: anywhere;
    --join: 44%;
    --inset: 1.4rem;
  }
  main.finder { max-width: 66rem; padding-top: clamp(1.6rem, 7vh, 4rem); }
  main :global(:is(a, button, summary, select)) { cursor: pointer; }
  main :global(button) { background: none; border: 0; color: var(--action); padding: 0; text-align: left; }
  main :global(:is(a, summary, button)) { text-underline-offset: .17em; }
  main :global(a), main > button, nav button, .notice button { color: var(--action); text-decoration: underline; }
  main :global(:focus-visible:not(h1)) { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
  main :global(h1) {
    font: 630 clamp(1.4rem, 2.8vw, 2rem)/1.23 var(--font-prose);
    text-wrap: balance;
    margin: .75rem 0;
    outline: none;
  }
  nav, nav button, .jump, label { display: flex; align-items: center; gap: .4rem; }
  nav { flex-wrap: wrap; justify-content: space-between; color: var(--text-muted); }
  label { gap: .25rem; position: relative; color: var(--action); text-decoration: underline; text-underline-offset: .17em; padding: .5rem 0; }
  select { opacity: 0; inset: 0; width: 100%; position: absolute; font: inherit; }
  label:focus-within { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
  .jump { gap: 1rem; }
  nav button { min-height: 2.5rem; font-weight: 620; }
  svg { fill: none; stroke: currentColor; stroke-width: 2; }
  .note, .key, footer, small { color: var(--text-muted); }
  .note, .notice { margin: .35rem 0; }
  .note { text-wrap: pretty; }
  .notice { color: var(--warn); font-weight: 650; }
  .limits { margin: .65rem 0 1rem; }
  summary { line-height: 1.45; }
  summary::marker, summary span, b { color: var(--action); }
  summary span { text-decoration: underline; font-weight: 580; }
  li { margin-bottom: .6rem; }
  small { display: block; font-size: .875rem; }
  .headings {
    display: grid;
    grid-template-columns: var(--join) auto;
    background: var(--action);
    color: var(--action-text);
    font-size: 1.18rem;
    font-weight: 650;
  }
  .headings span { padding: .65rem var(--inset); }
  .headings span + span { padding-left: 3.3rem; }
  .key { text-align: right; margin: 0; font-size: .9rem; padding: .35rem var(--inset); background: var(--surface-sunken); }
  h2 { margin: 1rem 0 .5rem; }
  footer { margin-top: 1.6rem; line-height: 1.4; font-size: .9rem; }
  @media (max-width: 48rem) {
    main.finder { padding-top: 1.2rem; }
    main { --inset: .8rem; padding: .7rem .9rem 1.5rem; }
    .headings { display: none; }
    .key { text-align: left; padding: .25rem 0 .65rem; background: none; }
    .note, .limits, nav { font-size: .9rem; }
    ul { padding-left: 1.2rem; }
    .jump { gap: .6rem; }
    .note { line-height: 1.4; }
    .note span { display: block; }
  }
  @media (max-width: 26rem) {
    .wide { display: none; }
    .back { display: inline-block; }
    .back::first-letter { text-transform: uppercase; }
  }
</style>
