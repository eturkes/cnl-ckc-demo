<script lang="ts">
  import { tick } from 'svelte';
  import {
    go,
    loadCatalog,
    markReady,
    readHash,
    shown,
    type Catalog,
    type HashState,
    type Passage,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import Builder from './Builder.svelte';
  import Answer from './Answer.svelte';
  import Evidence from './Evidence.svelte';
  import './style.css';

  let c = $state.raw<Catalog | null>(null);
  let failed = $state(false);
  let view = $state.raw<HashState>(readHash());
  let draft = $state('naloxone');
  let step = $state(0);
  let list = $state.raw<HashState>({ view: 'start' });
  let origin = '';
  let expanded = $state<string[]>([]);
  let id = $derived(view.view === 'question' ? view.id : null);
  let question = $derived(c?.questions.find((q) => q.id === id));
  let at = $derived(view.view === 'question' ? view.at : null);
  let passage = $derived(
    at && question?.passages.includes(at.passage) ? c?.passages[at.passage] : undefined,
  );
  let sentence = $derived(passage && at ? shown(passage).find((s) => s.n === at?.n) : undefined);

  function focus(id: string) {
    const node = document.getElementById(id);
    if (!node) return;
    node.focus({ preventScroll: true });
    if (id === 'heading') window.scrollTo(0, 0);
    else node.scrollIntoView({ block: 'nearest' });
  }

  function open(q: Question, from: string) {
    list = view;
    draft = q.id;
    origin = from;
    expanded = [];
    go({ view: 'question', id: q.id, at: null });
  }

  function inspect(p: Passage, s: Statement) {
    if (question) go({ view: 'question', id: question.id, at: { passage: p.id, n: s.n } }, true);
  }

  function backToAnswer() {
    if (!question) return;
    const id = sentence && passage ? passage.id + '-' + sentence.n : 'heading';
    if (passage && !expanded.includes(passage.id)) expanded = [...expanded, passage.id];
    go({ view: 'question', id: question.id, at: null }, true);
    void tick().then(() => focus(id));
  }

  function backToList() {
    if (origin) history.back();
    else go(list, true);
  }

  $effect(() => {
    const onHash = () => {
      const next = readHash();
      const leaving = view.view === 'question' && next.view !== 'question';
      view = next;
      if (leaving) {
        void tick().then(() => focus(origin || 'heading'));
      } else if (next.view === 'question') void tick().then(() => focus('heading'));
    };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog()
      .then((data) => {
        c = data;
      })
      .catch(() => {
        failed = true;
      });
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (c === null) return;
    void view;
    void tick().then(markReady);
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && at) backToAnswer();
  }}
/>
<svelte:head><title>{question?.text ?? 'Build a prepared question'}</title></svelte:head>

<main>
  {#if failed}
    <p>
      The questions did not load. <button onclick={() => location.reload()}>Reload the page</button>
    </p>
  {:else if !c}
    <p>Loading the questions.</p>
  {:else if view.view !== 'question'}
    <Builder {c} {open} query={view.view === 'find' ? view.query : ''} bind:draft bind:step />
  {:else if !question || (at && (!passage || !sentence)) || (!at && new URLSearchParams(location.hash.slice(1)).has('s'))}
    <h1 id="heading" tabindex="-1">
      This {question ? 'statement' : 'question'} is not in the list.
    </h1>
    {#if question}<button onclick={backToAnswer}>Return to the answer</button>{/if}
    <button onclick={backToList}>Back to questions</button>
  {:else if passage && sentence}
    <Evidence {c} {question} p={passage} s={sentence} {backToAnswer} />
  {:else}
    <Answer {c} {question} {inspect} {backToList} bind:expanded />
  {/if}
</main>
