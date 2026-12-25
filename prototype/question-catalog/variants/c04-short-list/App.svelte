<script lang="ts">
  import { tick } from 'svelte';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import { go, hashOf, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import Answer from './Answer.svelte';
  import QuestionList from './QuestionList.svelte';

  let c = $state.raw<Catalog | null>(null);
  let failure = $state<string | null>(null);
  let hash = $state(location.hash);
  // readHash reads location; hash is the signal that says when to read it again.
  const view = $derived.by((): HashState => { void hash; return readHash(); });

  // What the reader chose stays for the visit: the list returns as it was left, a question reopens at its depth.
  const opened = new SvelteSet<string>();
  const depths = new SvelteMap<string, number>();
  let wide = $state(true);
  let list = $state.raw<HashState>({ view: 'start' });
  let lastQuestion: string | null = null;

  const question = $derived(view.view === 'question' ? c?.questions.find((q) => q.id === view.id) ?? null : null);

  $effect(() => {
    history.scrollRestoration = 'manual';
    const onHash = () => { hash = location.hash; };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    loadCatalog().then((data) => { c = data; }, (e: unknown) => { failure = e instanceof Error ? e.message : String(e); });
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  /** Evidence under a long list of changed words can open below the fold: bring its first lines up. */
  const reveal = (arrived: boolean): void => {
    const evidence = document.querySelector('.evidence');
    if (!evidence) return;
    if (arrived) (evidence.closest('.cases li') ?? evidence.closest('.block'))?.scrollIntoView({ block: 'start' });
    const { top } = evidence.getBoundingClientRect();
    if (top < innerHeight * 0.65) return;
    const smooth = !arrived && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollBy({ top: top - innerHeight * 0.3, behavior: smooth ? 'smooth' : 'auto' });
  };

  let shownPage: string | null = null;
  /** A new page starts at its heading; the list returns to the question that was open; a linked statement comes into view. */
  const settle = async (state: HashState): Promise<void> => {
    const page = state.view === 'question' ? state.id : 'list';
    const arrived = page !== shownPage;
    const landed = shownPage !== null;
    shownPage = page;
    await tick();
    await document.fonts.ready;
    if (arrived) {
      const from = page === 'list' && lastQuestion !== null ? document.querySelector<HTMLElement>('[data-q="' + CSS.escape(lastQuestion) + '"]') : null;
      if (from) { from.focus({ preventScroll: true }); from.scrollIntoView({ block: 'center' }); }
      else {
        scrollTo(0, 0);
        if (landed) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
      }
    }
    if (state.view === 'question' && state.at !== null) reveal(arrived);
    if (state.view === 'question') lastQuestion = state.id;
    markReady();
  };
  $effect(() => {
    if (c === null) return;
    if (view.view !== 'question') list = view;
    void settle(view);
  });

  const back = $derived({
    href: hashOf(list),
    label: list.view === 'find' ? 'Back to the results for “' + list.query + '”' : 'Back to the prepared questions',
  });
  const onkeydown = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || view.view !== 'question' || view.at === null) return;
    const trigger = document.querySelector<HTMLElement>('.pick[aria-expanded="true"]');
    go({ ...view, at: null }, true);
    trigger?.focus();
  };
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{question ? question.text : 'Prepared questions'}</title></svelte:head>

<main>
  {#if failure !== null}
    <h1>The prepared questions did not load</h1>
    <p>{failure}</p>
    <p>Reload the page to try again.</p>
  {:else if c === null}
    <p role="status">Loading the prepared questions.</p>
  {:else if view.view === 'question' && question}
    {#key question.id}
      <Answer
        {c} q={question} at={view.at} {back} chosen={depths.get(question.id) ?? null}
        ondepth={(level) => { depths.set(question.id, level); }}
        onpick={(at) => { go({ view: 'question', id: question.id, at }, true); }} />
    {/key}
  {:else if view.view === 'question'}
    <h1 tabindex="-1">There is no prepared question at this address</h1>
    <p>The address names “{view.id}”. No question has that name.</p>
    <p><a href="#start">Show the prepared questions</a></p>
  {:else}
    <QuestionList
      {c} query={view.view === 'find' ? view.query : ''} {opened} {wide}
      onopen={(ids) => { opened.clear(); for (const id of ids) opened.add(id); }}
      onwide={(w) => { wide = w; }}
      onquery={(query) => { go(query.trim() === '' ? { view: 'start' } : { view: 'find', query }, true); }} />
  {/if}
</main>

<style>
  main {
    width: min(100% - 2rem, 76rem);
    margin: 0 auto;
    padding: 1.5rem 0 7rem;
  }

  h1 {
    margin: 1rem 0;
    font-size: 1.625rem;
    line-height: 1.2;
  }

  a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  @media (min-width: 60rem) {
    main {
      width: min(100% - 5rem, 76rem);
      padding: 2.5rem 0 4rem;
    }
  }
</style>
