<script lang="ts">
  import { tick } from 'svelte';
  import { go, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import Answer from './Answer.svelte';
  import List from './List.svelte';

  let c = $state.raw<Catalog | null>(null);
  let failed = $state<string | null>(null);
  let view = $state.raw<HashState>(readHash());
  /** Situations whose further questions show; kept here so Back finds the list as the reader left it. */
  let opened = $state.raw<ReadonlySet<string>>(new Set());
  /** Where the reader left the list, and whether browser Back leads straight to it. */
  let left: { id: string; y: number; list: HashState } | null = null;
  let fromList = false;

  const question = $derived.by(() => {
    const v = view;
    return v.view === 'question' && c !== null ? (c.questions.find((q) => q.id === v.id) ?? null) : null;
  });

  const onHash = () => {
    const from = view;
    const to = readHash();
    const moved = to.view === 'question' ? from.view !== 'question' || from.id !== to.id : from.view === 'question';
    if (from.view !== 'question' && to.view === 'question') left = { id: to.id, y: scrollY, list: from };
    if (moved) fromList = from.view !== 'question';
    view = to;
    if (moved) void arrive(to);
  };
  const arrive = async (to: HashState) => {
    await tick();
    if (to.view === 'question') {
      if (to.at === null) scrollTo(0, 0);
      document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
      return;
    }
    scrollTo(0, left?.y ?? 0);
    document.querySelector<HTMLElement>(left === null ? 'h1' : '[data-question="' + left.id + '"]')?.focus({ preventScroll: true });
  };
  const back = (event: MouseEvent) => {
    event.preventDefault();
    if (fromList) history.back();
    else go(left?.list ?? { view: 'start' });
  };
  const toSituation = async (topic: string) => {
    opened = new Set([...opened, topic]);
    left = null;
    go({ view: 'start' });
    await tick();
    const at = document.querySelector<HTMLElement>('[data-topic="' + topic + '"]');
    at?.scrollIntoView({ block: 'center' });
    at?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
  };

  $effect(() => {
    history.scrollRestoration = 'manual';
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    loadCatalog().then(
      (data) => (c = data),
      (e: unknown) => (failed = e instanceof Error ? e.message : String(e)),
    );
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });
  $effect(() => {
    if (c === null) return;
    void view;
    document.title = question === null ? 'Prepared questions by situation' : question.text;
    void tick().then(markReady);
  });
</script>

<main>
  {#if failed !== null}
    <p class="plain">The questions did not load. {failed}</p>
  {:else if c === null}
    <p class="plain">Loading the questions.</p>
  {:else if view.view === 'question' && question === null}
    <div class="plain">
      <h1 class="ask" tabindex="-1">No prepared question has this address</h1>
      <p>The link names “{view.id}”, and the list holds no question with that name.</p>
      <p><a href="#start">Choose from all {c.questions.length} questions</a></p>
    </div>
  {:else if view.view === 'question' && question !== null}
    {#key question.id}
      <Answer {c} {question} at={view.at} {back} {toSituation} />
    {/key}
  {:else}
    <List {c} query={view.view === 'find' ? view.query : ''} {opened} open={(topic) => (opened = new Set([...opened, topic]))} />
  {/if}
</main>
