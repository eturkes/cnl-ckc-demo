<script lang="ts">
  import { onMount } from 'svelte';
  import { hashOf, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import Index from './Index.svelte';
  import Answer from './Answer.svelte';

  let c = $state.raw<Catalog | null>(null);
  let view = $state.raw<HashState>(readHash());
  let failed = $state(false);
  let lastIndex = $state('#start');
  let returning = '';
  let opened = false;
  const questionId = $derived(view.view === 'question' ? view.id : null);
  const question = $derived(c?.questions.find(q => q.id === questionId));

  onMount(() => {
    let previous = location.hash;
    const onHash = () => {
      if (location.hash === previous) return;
      previous = location.hash;
      const next = readHash();
      opened = view.view !== 'question' && next.view === 'question';
      returning = view.view === 'question' && next.view !== 'question' ? view.id : '';
      if (opened) lastIndex = hashOf(view);
      view = next;
    };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog().then(data => (c = data)).catch(() => (failed = true));
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (!c && !failed) return;
    const current = view;
    let stale = false;
    // The folio can be many screens down. Wait for Literata before lining it up.
    requestAnimationFrame(async () => {
      await document.fonts.ready;
      if (stale) return;
      if (current.view === 'question') {
        if (current.at) {
          const el = document.getElementById('selected');
          if (el) el.scrollIntoView({ block: 'start' });
          else window.scrollTo(0, 0);
        } else if (opened) {
          window.scrollTo(0, 0);
          document.querySelector('h1')?.focus({ preventScroll: true });
        }
      } else if (returning) {
        const entry = document.getElementById('q-' + returning);
        entry?.focus({ preventScroll: true });
        entry?.scrollIntoView({ block: 'nearest' });
      }
      markReady();
    });
    return () => { stale = true; };
  });
</script>

<svelte:head><title>{question?.text ?? 'Question index'}</title></svelte:head>

<main>
  {#if failed}
    <h1>The questions did not load.</h1>
    <button onclick={() => location.reload()}>Reload the page</button>
  {:else if !c}
    <p>Loading the questions.</p>
  {:else if view.view !== 'question'}
    <Index catalog={c} query={view.view === 'find' ? view.query : ''} />
  {:else if !question}
    <h1 tabindex="-1">This question is not in the index.</h1>
    <a href={lastIndex}>Back to the question index</a>
  {:else}
    {#key question.id}
      <Answer catalog={c} {question} at={view.at} {lastIndex} />
    {/key}
  {/if}
</main>
