<script lang="ts">
  import { tick } from 'svelte';
  import { go, hashOf, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import Answer from './Answer.svelte';
  import List from './List.svelte';

  let c = $state.raw<Catalog | null>(null);
  let failed = $state(false);
  let view = $state.raw<HashState>(readHash());
  let topic = $state('');
  // The question last opened from the list: Back lands on its row, and "Back to the questions" steps history once.
  let opened: string | null = null;
  let fromList = false;

  const question = $derived(c !== null && view.view === 'question' ? (c.questions.find((q) => q.id === (view as { id: string }).id) ?? null) : null);
  const at = $derived(view.view === 'question' ? view.at : null);
  const query = $derived(view.view === 'find' ? view.query : '');

  $effect(() => {
    const onHash = () => {
      const next = readHash();
      // A link fires popstate and hashchange: the second must not restart what the first began.
      if (hashOf(next) === hashOf(view)) return;
      if (next.view === 'question' && (view.view !== 'question' || view.id !== next.id)) {
        fromList = view.view !== 'question';
        opened = next.id;
      }
      view = next;
    };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog().then(
      (data) => { topic = data.topics[0]!.id; c = data; },
      () => { failed = true; },
    );
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  /** After each state renders: put focus and scroll where the reader's attention goes, then report ready. */
  let latest: HashState | null = null;
  let settled: HashState | null = null;
  const settle = async (now: HashState) => {
    latest = now;
    await tick();
    await document.fonts.ready;
    if (latest !== now) return;
    const before = settled;
    settled = now;
    const moved = before !== null && (before.view === 'question') !== (now.view === 'question');
    const other = before?.view === 'question' && now.view === 'question' && before.id !== now.id;
    if (now.view === 'question') {
      if (moved || other) { scrollTo(0, 0); document.getElementById('question')?.focus({ preventScroll: true }); }
      // A statement selected by pointer or key is in view already; one opened by its address needs the scroll.
      const item = now.at === null ? null : document.getElementById('s-' + now.at.passage + '-' + String(now.at.n));
      const top = item?.getBoundingClientRect().top ?? 0;
      if (item !== null && (before === null || moved || other || top < 0 || top > innerHeight)) item.scrollIntoView({ block: 'start' });
    } else if (moved) {
      const row = opened === null ? null : document.getElementById('q-' + opened);
      (row ?? document.getElementById('list-title'))?.focus();
      row?.scrollIntoView({ block: 'nearest' });
    }
    markReady();
  };
  $effect(() => {
    if (c === null) return;
    if (question !== null) topic = question.topic;
    document.title = (question === null ? 'Prepared questions' : question.text) + ' Should and should not';
    void settle(view);
  });

  const pick = (id: string) => { topic = id; go({ view: 'start' }, true); };
  const type = (text: string) => { go(text === '' ? { view: 'start' } : { view: 'find', query: text }, true); };
  // Evidence replaces the address, so one Back always returns to the list.
  const select = (to: { passage: string; n: number } | null) => { if (question !== null) go({ view: 'question', id: question.id, at: to }, true); };
  const back = () => { if (fromList) history.back(); else go({ view: 'start' }); };
</script>

<main>
  {#if failed}
    <h1>The questions did not load</h1>
    <p>Run <code>pnpm exec node prototype/question-catalog/derive.mjs</code>, then reload this page.</p>
  {:else if c === null}
    <p>Loading the prepared questions.</p>
  {:else if view.view !== 'question'}
    <List {c} {topic} {query} {pick} {type} />
  {:else if question === null}
    <h1 id="question" tabindex="-1">This question does not exist</h1>
    <p>No prepared question has the address “{view.id}”.</p>
    <p><a href="#start">Show the prepared questions</a></p>
  {:else}
    {#key question.id}<Answer {c} q={question} {at} {select} {back} />{/key}
  {/if}
</main>

<style>
  main {
    width: min(100% - 4rem, 76rem);
    margin: 0 auto;
    padding: 2rem 0 5rem;
  }
  h1 {
    font-size: 2rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }
  h1:focus {
    outline: none;
  }
  code {
    font-family: var(--font-code);
    font-size: 0.875rem;
  }
  a {
    color: var(--action);
  }
  @media (max-width: 40rem) {
    main {
      width: calc(100% - 2rem);
      padding-top: 1.25rem;
    }
  }
</style>
