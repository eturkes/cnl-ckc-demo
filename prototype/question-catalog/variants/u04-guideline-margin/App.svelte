<script lang="ts" module>
  import type { Passage as P } from '../../shared/data.js';
  import type { Part as G } from './guide.js';
  /** What the margin lists while no question is open and no search runs. */
  export type Scope = { kind: 'core' } | { kind: 'all' } | { kind: 'part'; part: G } | { kind: 'passage'; passage: P };
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { go, KIND_LABEL, loadCatalog, markReady, pdfHref, readHash, recordedNote, shown, type Catalog, type HashState, type Passage } from '../../shared/data.js';
  import { buildGuide, count, middle, pageRange, type Part, type Tie } from './guide.js';
  import Answer from './Answer.svelte';
  import List from './List.svelte';
  import Strip from './Strip.svelte';

  let c = $state.raw<Catalog | null>(null);
  let failed = $state<string | null>(null);
  let view = $state.raw<HashState>(readHash());
  let scope = $state.raw<Scope>({ kind: 'core' });
  let pointed = $state<string | null>(null);
  let opened = $state.raw<Set<string>>(new Set());
  let all = $state(false);
  let heading = $state<HTMLElement>();
  // Where the reader left the list: Back puts them there again.
  let left = $state.raw<{ id: string; y: number; hash: string } | null>(null);

  const guide = $derived(c === null ? null : buildGuide(c));
  const question = $derived(view.view === 'question' ? c?.questions.find((q) => q.id === (view as { id: string }).id) ?? null : null);
  const query = $derived(view.view === 'find' && view.query.trim() !== '' ? view.query : null);
  const dead = $derived(new Set(c === null ? [] : Object.values(c.passages).filter((p) => shown(p).length > 0 && shown(p).every((s) => s.superseded)).map((p) => p.id)));

  const found = $derived.by((): Set<string> => {
    if (c === null || query === null) return new Set();
    const terms = query.toLowerCase().split(/\s+/u).filter(Boolean);
    return new Set(Object.values(c.passages).filter((p) => shown(p).some((s) => terms.every((t) => s.text.toLowerCase().includes(t)))).map((p) => p.id));
  });
  /** The page a question's line runs to: its home, or for a search or a part the middle of its pages there. */
  const beside = $derived.by((): Map<string, number> => {
    if (c === null || guide === null) return new Map();
    const zone = query !== null ? found : scope.kind === 'part' ? new Set(scope.part.passages.map((p) => p.id)) : null;
    if (zone === null) return guide.home;
    return new Map(c.questions.map((q) => [q.id, middle(q.passages.filter((id) => zone.has(id)).map((id) => c!.passages[id]!.page)) ?? guide.home.get(q.id)!]));
  });
  const shownQuestion = $derived(question ?? c?.questions.find((q) => q.id === pointed) ?? null);
  const lit = $derived.by((): Set<string> => {
    if (shownQuestion) return new Set(shownQuestion.passages);
    if (view.view === 'question') return new Set();
    if (query !== null) return found;
    if (scope.kind === 'part') return new Set(scope.part.passages.map((p) => p.id));
    return new Set(scope.kind === 'passage' ? [scope.passage.id] : []);
  });
  const flagged = $derived(shownQuestion !== null || (query === null && scope.kind === 'passage'));
  const ties = $derived.by((): Map<string, Tie> => {
    if (c === null || guide === null) return new Map();
    if (question) return new Map(question.passages.map((id) => [id, { pages: [c!.passages[id]!.page], strong: true }]));
    const out = new Map<string, Tie>(c.questions.map((q) => [q.id, { pages: pointed === null ? [beside.get(q.id)!] : [], strong: false }]));
    const at = c.questions.find((q) => q.id === pointed);
    if (at) out.set(at.id, { pages: [...new Set(at.passages.map((id) => c!.passages[id]!.page))], strong: true });
    if (scope.kind === 'passage') out.set('passage', { pages: [scope.passage.page], strong: true });
    return out;
  });

  $effect(() => {
    const onHash = () => (view = readHash());
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog().then((data) => (c = data), (e: unknown) => (failed = String(e instanceof Error ? e.message : e)));
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  const frame = () => new Promise((done) => requestAnimationFrame(done));
  let before: HashState | null = null;
  const settle = async (now: HashState) => {
    const was = before;
    before = now;
    await tick();
    await document.fonts.ready;
    if (now.view === 'question') {
      document.title = question?.text ?? 'Prepared questions';
      const fresh = was?.view !== 'question' || was.id !== now.id;
      if (now.at && fresh) document.querySelector('[data-statement="' + CSS.escape(now.at.passage + ':' + String(now.at.n)) + '"]')?.scrollIntoView({ block: 'start' });
      else if (fresh && was !== null) {
        scrollTo(0, 0);
        heading?.focus({ preventScroll: true });
      }
    } else {
      document.title = 'Prepared questions in the guideline’s margin';
      if (was?.view === 'question' && left !== null) {
        scrollTo(0, left.y);
        document.querySelector<HTMLElement>('[data-question="' + left.id + '"]')?.focus({ preventScroll: true });
      }
    }
    await frame();
    await frame();
    markReady();
  };
  $effect(() => {
    if (c !== null) void settle(view);
  });
  $effect(() => {
    // A question starts folded; its opened passages belong to that visit.
    void question;
    const at = untrack(() => (view.view === 'question' ? view.at : null));
    opened = new Set(at ? [at.passage] : []);
    all = false;
    pointed = null;
  });

  const list = (to: Scope) => {
    scope = to;
    pointed = null;
    if (view.view === 'find') go({ view: 'start' }, true);
    else if (view.view === 'question') go({ view: 'start' });
  };
  const onpassage = (p: Passage) => {
    if (question?.passages.includes(p.id)) document.getElementById(p.id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else {
      left = null;
      list({ kind: 'passage', passage: p });
      scrollTo(0, 0);
    }
  };
  const onpart = (part: Part) => {
    left = null;
    list({ kind: 'part', part });
    scrollTo(0, 0);
  };
  const typed = (e: Event) => {
    const text = (e.currentTarget as HTMLInputElement).value;
    go(text.trim() === '' ? { view: 'start' } : { view: 'find', query: text }, true);
  };
  const enter = (e: SubmitEvent) => {
    e.preventDefault();
    document.querySelector<HTMLElement>('[data-question]')?.focus();
  };
  const pagesOf = (ids: string[]): number => new Set(ids.map((id) => c!.passages[id]!.page)).size;
</script>

<main data-view={view.view}>
  {#if failed !== null}
    <p class="plain">The questions did not load. {failed}</p>
  {:else if c === null || guide === null}
    <p class="plain">Loading the questions.</p>
  {:else}
    <header class="top">
      {#if view.view === 'question'}
        <a class="back" href={left?.hash ?? '#start'}>Back to the questions</a>
        {#if question}
          <h1 tabindex="-1" bind:this={heading}>{question.text}</h1>
          <p class="sum">
            {count(question.counts.passages, 'passage')} from {count(pagesOf(question.passages), 'page')} of the guideline.
            {#if question.counts.derived === question.counts.statements}
              Prolog derived all {question.counts.statements} statements.
            {:else}
              Prolog derived {question.counts.derived} of {question.counts.statements} statements.
              <button type="button" onclick={() => document.getElementById('past')?.scrollIntoView()}>See the {question.counts.statements - question.counts.derived} that no longer apply</button>
            {/if}
          </p>
          <div class="scope">
            <p>
              The recommendations do not apply if {c.exclusions[0]!.condition}, or if {c.exclusions[1]!.condition}.
              <button type="button" aria-expanded={all} onclick={() => (all = !all)}>{all ? 'Show fewer conditions' : 'Show all ' + String(c.exclusions.length) + ' conditions'}</button>
            </p>
            {#if all}
              <p class="lead">The recommendations do not apply if any of these holds:</p>
              <ul>
                {#each c.exclusions as x (x.condition)}
                  <li>{x.condition}
                    <span>{#each x.sources as s, i (i)}{i > 0 ? ', ' : ''}<a href={pdfHref(c.passages[s.document]!)} target="_blank" rel="noreferrer">page {c.passages[s.document]!.page}, sentence {s.sentence}</a>{/each}</span></li>
                {/each}
              </ul>
            {/if}
          </div>
          <p class="record">
            {recordedNote(c)} This demo has no clinical use.
            {#if question.passages.some((id) => shown(c!.passages[id]!).some((s) => s.form === 'sentence'))}Some statements are the knowledge base’s own sentences, shown without rewording.{/if}
          </p>
        {:else}
          <h1 tabindex="-1" bind:this={heading}>No prepared question has the name “{view.id}”</h1>
          <p>The link may be old. These are the questions to start with.</p>
        {/if}
      {:else}
        <h1>Find a question in the guideline’s margin</h1>
        <p class="intro">
          The strip is the CDC guideline, pages {guide.first} to {guide.first + guide.rows.length - 1}: one line a page, one block a passage.
          Questions stand beside the pages that answer them. <span class="mouse">Point at one to flag its pages.</span> Select one to collect its passages.
        </p>
        <ul class="key" aria-label="Kinds of passage on the strip">
          {#each ['recommendation', 'implementation', 'supporting'] as const as kind (kind)}<li><i class={kind}></i>{KIND_LABEL[kind]}</li>{/each}
        </ul>
        <form role="search" onsubmit={enter}>
          <label for="filter">Filter the prepared questions</label>
          <input id="filter" type="search" autocomplete="off" value={view.view === 'find' ? view.query : ''} oninput={typed} aria-describedby="chat" />
          <div class="modes" role="group" aria-label="Questions to show">
            <button type="button" aria-pressed={query === null && scope.kind === 'core'} onclick={() => list({ kind: 'core' })}>{c.counts.core} to start with</button>
            <button type="button" aria-pressed={query === null && scope.kind === 'all'} onclick={() => list({ kind: 'all' })}>All {c.counts.questions}</button>
          </div>
          <select class="jump" aria-label="Go to a part of the guideline" onchange={(e) => { const g = guide.parts.find((x) => x.id === e.currentTarget.value); if (g) onpart(g); }}>
              <option value="" selected={scope.kind !== 'part'}>Go to a part of the guideline</option>
              {#each guide.parts as g (g.id)}<option value={g.id} selected={scope.kind === 'part' && scope.part.id === g.id}>{g.title}, {pageRange(g.from, g.to)}</option>{/each}
            </select>
          <p id="chat">To ask in your own words, use the chat above this section.</p>
        </form>
      {/if}
    </header>
    <Strip {guide} reading={question !== null} {lit} {flagged} {ties} {dead} part={view.view !== 'question' && query === null && scope.kind === 'part' ? scope.part.id : null} {onpart} {onpassage} />
    <div class="margin">
      {#if view.view === 'question'}
        {#if question}
          {#key question.id}
            <Answer {c} {guide} q={question} at={view.at} {opened} onopen={(ids) => (opened = new Set([...opened, ...ids]))} onpick={(at) => go({ view: 'question', id: question.id, at }, true)} />
          {/key}
        {:else}
          <List {c} {beside} query={null} scope={{ kind: 'core' }} onpoint={(id) => (pointed = id)} onleave={() => (left = null)} onall={() => list({ kind: 'all' })} />
        {/if}
      {:else}
        <List {c} {beside} {query} {scope} onpoint={(id) => (pointed = id)} onleave={(id) => (left = { id, y: scrollY, hash: location.hash || '#start' })} onall={() => list({ kind: 'all' })} />
      {/if}
    </div>
  {/if}
</main>

<style>
  main {
    --label: 10.5rem;
    --paper: clamp(9.5rem, 13.5vw, 14rem);
    --gap: 4.75rem;

    display: grid;
    grid-template-rows: auto 1fr;
    grid-template-columns: calc(var(--label) + var(--paper)) var(--gap) minmax(0, 1fr);
    max-width: 88rem;
    min-height: 100vh;
    margin-inline: auto;
    padding-inline: 1.25rem 1.75rem;
  }
  .plain {
    grid-column: 1 / -1;
    padding: 2rem 0;
  }
  .top {
    grid-row: 1;
    grid-column: 3;
    padding-top: 1.125rem;
  }
  .margin {
    grid-row: 2;
    grid-column: 3;
    min-width: 0;
    padding-bottom: 1.5rem;
  }
  h1 {
    margin: 0;
    font-size: 1.875rem;
    font-weight: 680;
    letter-spacing: -0.012em;
    line-height: 1.18;
    text-wrap: balance;
  }
  h1:focus {
    outline: none;
  }
  .intro {
    margin: 0.375rem 0 0;
    text-wrap: pretty;
    color: var(--text-muted);
    line-height: 1.45;
  }
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.125rem 1.25rem;
    margin: 0.375rem 0 0;
    padding: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
    list-style: none;
  }
  .key li {
    display: flex;
    gap: 0.4375rem;
    align-items: center;
  }
  .key i {
    width: 1.5rem;
    height: 3px;
    background: var(--border);
  }
  .key .implementation {
    height: 7px;
  }
  .key .recommendation {
    height: 11px;
    background: var(--text);
  }
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    align-items: center;
    margin-block: 0.75rem 0.5rem;
    padding-left: 0.5rem;
  }
  form label {
    font-size: 0.9375rem;
  }
  input,
  select {
    height: 2.25rem;
    padding-inline: 0.625rem;
    border: 1px solid var(--border);
    border-radius: 2px;
    background: var(--surface-raised);
    color: var(--text);
    font-family: inherit;
    font-size: 1rem;
  }
  input {
    flex: 1 1 8rem;
    min-width: 0;
  }
  .modes {
    display: flex;
  }
  .modes button {
    height: 2.25rem;
    padding-inline: 0.75rem;
    border: 1px solid var(--border);
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  .modes button + button {
    margin-left: -1px;
  }
  .modes button[aria-pressed='true'] {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }
  .jump {
    display: none;
  }
  #chat {
    flex-basis: 100%;
    margin: 0.25rem 0 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }
  a {
    color: var(--action);
  }
  .back {
    display: inline-block;
    margin-bottom: 0.5rem;
  }
  .sum {
    margin: 0.5rem 0 0;
    font-size: 1.0625rem;
  }
  .scope {
    max-width: 46rem;
    margin: 0.25rem 0 0;
    color: var(--text-muted);
  }
  .record {
    max-width: 46rem;
    margin: 0.5rem 0 1.25rem;
    color: var(--text-muted);
    font-size: 0.875rem;
    line-height: 1.5;
  }
  .scope p {
    margin: 0;
  }
  .scope .lead {
    margin-top: 0.75rem;
    color: var(--text);
  }
  .scope ul {
    margin: 0.25rem 0 0;
    padding-left: 1.125rem;
    color: var(--text);
  }
  .scope li {
    margin-bottom: 0.3125rem;
  }
  .scope li span {
    display: block;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
  .sum button,
  .scope button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--action);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }
  a:focus-visible,
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
  @media (max-width: 1079px) {
    main {
      --label: 9.25rem;
      --paper: 6rem;
      --gap: 3.5rem;

      padding-inline: 0.75rem 1rem;
    }
  }
  @media (max-width: 720px) {
    main {
      --paper: 1.25rem;
      --gap: 1.75rem;

      grid-template-columns: var(--paper) var(--gap) minmax(0, 1fr);
      padding-inline: 0.5rem 0.75rem;
    }
    h1 {
      font-size: 1.5rem;
    }
    form {
      gap: 0.375rem 0.75rem;
      padding-left: 0;
    }
    input,
    select,
    .modes button {
      width: 100%;
      height: 2.75rem;
    }
    input {
      flex-basis: 100%;
    }
    .modes {
      flex: 1 0 100%;
    }
    .modes button {
      padding-inline: 0.375rem;
    }
    .jump {
      display: block;
    }
    .key,
    .mouse {
      display: none;
    }
    #chat {
      margin: 0;
    }
  }
</style>
