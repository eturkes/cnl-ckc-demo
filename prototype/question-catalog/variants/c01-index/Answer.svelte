<script lang="ts">
  import { gradeText, hashOf, KIND_LABEL, pdfHref, recordedNote, type Catalog, type Question } from '../../shared/data.js';
  import { groups, jump, parts, ref, type Selection } from './reading.js';
  import Entry from './Entry.svelte';

  let { catalog, question, at, lastIndex }: {
    catalog: Catalog; question: Question; at: Selection; lastIndex: string;
  } = $props();
  let bar = $state(0);
  const topic = $derived(catalog.topics.find(t => t.id === question.topic));
  const sections = $derived(parts(catalog, question));
  const all = $derived(sections.flatMap(group => group.entries.flatMap(e => e.items.map(s => ({ p: e.p, s })))));
  const calculations = $derived(all.filter(({ s }) => s.run.example != null));
  const hasOriginal = $derived(all.some(({ s }) => s.form === 'sentence'));
  const unknown = $derived(at ? !all.some(({ p, s }) => p.id === at?.passage && s.n === at.n) :
    new URLSearchParams(location.hash.slice(1)).has('s'));
</script>

<article style:--offset={bar + 5 + 'px'}>
  <header>
    <div class="running">
      <a href={lastIndex}>Back to the index</a>
      <span>{topic?.title}</span>
    </div>
    <h1 tabindex="-1" id="top">{question.text}</h1>
    <p class="muted">{recordedNote(catalog)} <strong>Not for clinical use.</strong></p>
    {#if unknown}
      <p class="warning" role="alert">This statement is not in the answer.
        <a href={hashOf({ view: 'question', id: question.id, at: null })}>Return to the answer</a>
      </p>
    {/if}
    <details class="scope">
      <summary>The recommendations do not apply if {catalog.exclusions[0]!.condition} or {catalog.exclusions[1]!.condition}.
        <span>All {catalog.exclusions.length} exclusions</span>
      </summary>
      <ul>
        {#each catalog.exclusions as exclusion}
          <li>
            {exclusion.condition}
            {#each exclusion.sources as src}
              {@const p = catalog.passages[src.document]!}
              <small><a href={pdfHref(p)}>Page {p.page}</a>, {src.document}, sentence {src.sentence}</small>
            {/each}
          </li>
        {/each}
      </ul>
    </details>
    {#if all.length !== question.counts.derived}
      <p class="warning">Prolog proved {question.counts.derived} of {all.length} statements.
        <button onclick={() => jump('superseded')}>{all.length - question.counts.derived} no longer apply.</button>
      </p>
    {/if}
    {#if calculations[0]}
      <button class="calculations" onclick={() => jump(ref(calculations[0]!.p, calculations[0]!.s))}>
        See {calculations.length} example {calculations.length === 1 ? 'calculation' : 'calculations'}
      </button>
    {/if}
  </header>
  <nav bind:clientHeight={bar} aria-label="Jump to an answer part">
    {#each sections as part (part.id)}
      {#if part.id !== 'superseded'}
        <button onclick={() => jump(part.id)}>{part.label} <span>{part.count} {part.count === 1 ? 'statement' : 'statements'}</span></button>
      {/if}
    {/each}
    <button class="to-top" onclick={() => jump('top')}>Top</button>
  </nav>
  <p class="guide muted">
    Select a statement to see its evidence.
    {#if hasOriginal}<span>†</span> marks the knowledge base’s own wording.{/if}
  </p>
  {#each sections as part (part.id)}
    <section aria-labelledby={part.id}>
      <h2 class={part.id === 'recommendation' ? 'sr-only' : 'tab'} id={part.id} tabindex="-1" class:retired={part.id === 'superseded'}>{part.title}</h2>
      {#if part.id === 'superseded'}
        <p class="warning">Prolog did not prove these statements. Each uses the knowledge base’s controlled language.</p>
      {/if}
      {#each part.entries as { p, items } (p.id)}
        <div class="passage">
          <div class="citation" class:graded={p.kind === 'recommendation'}>
            <h3 class:tab={p.kind === 'recommendation'}>{KIND_LABEL[p.kind]}{p.kind === 'recommendation' ? ' ' + p.rec : ''}</h3>
            <a href={pdfHref(p)} aria-label={'Page ' + p.page + ' (PDF)'}>PDF p. {p.page}</a>
          </div>
          {#each groups(items) as group (group.items[0]!.n)}
            {#if group.examples}
              <div class="examples">
                <p>Examples from this passage</p>
                <ul>
                  {#each group.items as s (s.n)}
                    <li><Entry {p} {s} {at} id={question.id} /></li>
                  {/each}
                </ul>
              </div>
            {:else}
              {@const first = group.items[0]!}
              <Entry {p} s={first} {at} id={question.id} />
              {#if p.grade && first.n === items[0]!.n}<p class="grade">{gradeText(p.grade)}</p>{/if}
              {#if group.items.length > 1}
                {@const others = group.items.slice(1)}
                <details class="same" open={p.id === at?.passage && others.some(s => s.n === at?.n)}>
                  <summary>Same conclusion under {others.length} other conditions</summary>
                  {#each others as s (s.n)}<Entry {p} {s} {at} id={question.id} />{/each}
                </details>
              {/if}
            {/if}
          {/each}
        </div>
      {/each}
    </section>
  {/each}
  <footer>
    <button onclick={() => jump('top')}>Back to the question</button>
    <a href={lastIndex}>Back to the index</a>
  </footer>
</article>

<style>
  article { max-width: 44rem; margin: 0 auto; --inset: 2.5rem; }
  .running, .citation, footer, nav { display: flex; flex-wrap: wrap; gap: .25rem 1rem; justify-content: space-between; align-items: baseline; }
  .running { color: var(--text-muted); margin-bottom: 1.15rem; }
  .running a { font-weight: 600; }
  h1 { margin-bottom: .9rem; scroll-margin-top: 4rem; }
  header p, .scope, .guide { font-size: .9625rem; line-height: 1.4; }
  header .muted { max-width: 71ch; }
  header strong { white-space: nowrap; }
  .scope { margin: .72rem 0; }
  .scope summary::marker, .same summary { color: var(--action); }
  .scope summary span { white-space: nowrap; text-decoration: underline; text-underline-offset: .16em; color: var(--action); }
  .scope ul { padding-left: 1.5rem; }
  .scope li { margin: .65rem 0; }
  small { display: block; color: var(--text-muted); font-size: .9rem; }
  .warning { margin-top: .8rem; font-weight: 570; }
  nav {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--surface);
    margin-top: 1.15rem;
    justify-content: start;
    padding: .1rem 1rem;
    gap: 0 1.25rem;
    font-size: 1rem;
  }
  nav button { min-height: 2.7rem; font-weight: 640; text-decoration: none; }
  nav button:hover { text-decoration: underline; }
  .to-top { margin-left: auto; font-weight: 440; }
  nav span { display: block; font-size: .88rem; font-weight: 430; color: var(--text-muted); }
  @media (min-width: 38.01rem) {
    nav { gap: 0 2.5rem; padding-block: .42rem; }
  }
  .guide { margin: .75rem 0 1.3rem; text-wrap: pretty; }
  .guide span { color: var(--action); font-weight: 700; }
  section { margin-bottom: 2.6rem; }
  h2 { scroll-margin-top: var(--offset); }
  .calculations { font-weight: 600; margin: .15rem 0; }
  .citation.graded { align-items: center; padding-left: 0; margin-bottom: .55rem; }
  .tab { font: 570 1.35rem/1.25 var(--font-prose); padding-block: .55rem .65rem; }
  .retired { background: var(--warn); }
  .passage { margin-top: .9rem; }
  .passage + .passage { margin-top: 1.9rem; }
  .citation { gap: .15rem .5rem; padding-left: var(--inset); margin-bottom: .25rem; }
  h3 { font-size: 1.05rem; }
  .citation a { font-size: .95rem; }
  .grade { margin: -.2rem 0 .4rem var(--inset); color: var(--text-muted); font-weight: 600; }
  .same { margin-bottom: .5rem; }
  .same summary { padding: .2rem 0 .5rem var(--inset); font-weight: 590; }
  .examples { background: var(--surface); margin-block: .625rem; padding: .8rem .6rem .4rem 0; }
  .examples p { padding-left: var(--inset); font-weight: 650; }
  .examples ul { list-style: none; padding: 0; }
  @media (max-width: 38rem) {
    article { --inset: 1.7rem; }
    nav { font-size: .925rem; padding: 0 1rem; margin: .75rem -1rem 0; gap: 0 .75rem; }
    nav span { display: none; }
    nav button { min-height: 2.5rem; }
    .tab { font-size: 1.16rem; }
    .running { font-size: .94rem; margin-bottom: .64rem; }
    .passage { margin-top: .7rem; }
    .guide { margin: .55rem 0 1rem; }
    h1 { margin-bottom: .65rem; }
    .scope { margin: .5rem 0; }
    .citation { padding-left: 0; }
    .citation h3:not(.tab) { font-size: 1rem; }
    .grade { font-size: .94rem; }
  }
  @media (max-width: 22rem) {
    nav { font-size: .875rem; gap: 0 .45rem; }
    .citation h3:not(.tab) { font-size: .9375rem; }
    .citation .tab { font-size: 1.06rem; }
  }
</style>
