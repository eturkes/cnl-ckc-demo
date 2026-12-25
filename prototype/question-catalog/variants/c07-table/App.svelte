<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { hashOf, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import QuestionTable from './QuestionTable.svelte';
  import Answer from './Answer.svelte';
  import './tables.css';

  let catalog = $state.raw<Catalog>();
  let failure = $state(false);
  function route(): HashState {
    const state = readHash();
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has('q') && !params.get('q')) return {view:'question',id:'',at:null};
    // readHash maps a malformed statement id to no selection. Keep the error visible.
    if (state.view === 'question' && !state.at && params.has('s')) {
      return {...state, at:{passage:'',n:0}};
    }
    return state;
  }
  const initial = route();
  let view = $state.raw<HashState>(initial);
  let list = $state.raw<HashState>(initial.view === 'question' ? { view: 'start' } : initial);
  const question = $derived(view.view === 'question' ? view : null);
  const current = $derived(catalog?.questions.find(q => q.id === question?.id));
  let fromList = $state(false);
  let returnY = 0;

  onMount(() => {
    history.scrollRestoration = 'manual';
    const change = async () => {
      const next = route();
      const before = view;
      if (next.view !== 'question') list = next;
      if (before.view !== 'question' && next.view === 'question') {
        returnY = scrollY;
        fromList = true;
      }
      view = next;
      await tick();
      if (next.view === 'question') {
        if (before.view === 'question' && before.at && !next.at && before.id === next.id) {
          const item = document.getElementById(before.at.passage + ':' + before.at.n);
          if (item) {
            const more = item.closest('details');
            if (more) more.open = true;
            item.focus({ preventScroll: true });
            item.scrollIntoView({ block: 'center' });
            return;
          }
        }
        window.scrollTo(0, 0);
        document.querySelector<HTMLElement>('#answer h1')?.focus({ preventScroll: true });
      } else if (before.view === 'question') {
        window.scrollTo(0, returnY);
        const back = document.getElementById('question-' + before.id);
        (back ?? document.getElementById('filter'))?.focus({ preventScroll: true });
      }
    };
    addEventListener('hashchange', change);
    void loadCatalog().then(data => catalog = data).catch(() => failure = true);
    return () => removeEventListener('hashchange', change);
  });

  $effect(() => {
    if (!catalog && !failure) return;
    void view;
    void tick().then(() => document.fonts.ready).then(markReady);
  });
</script>

<svelte:head><title>{current?.text ?? 'Prepared questions'} | Evidence tables</title></svelte:head>
<main>
  {#if failure}
    <p role="alert">The questions could not load. <a href={location.href} onclick={e => {e.preventDefault(); location.reload()}}>Reload the page</a>.</p>
  {:else if !catalog}
    <p>Loading the questions.</p>
  {:else}
    <div hidden={!!question}>
      <QuestionTable c={catalog} query={list.view === 'find' ? list.query : ''}/>
    </div>
    {#if question}
      <div id="answer">
        <nav aria-label="Questions">
          <a class="back" href={hashOf(list)} onclick={(event) => {
            if (!fromList || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            history.back();
          }}>Back to questions</a>
          {#if current}<span>{catalog.topics.find(t => t.id === current.topic)?.title}</span>{/if}
        </nav>
        {#if current}
          {#key current.id}
            <Answer c={catalog} q={current} at={question.at}/>
          {/key}
        {:else}
          <h1 tabindex="-1">Question not found</h1>
          <p>Go back to the table to choose a prepared question.</p>
        {/if}
      </div>
    {/if}
  {/if}
</main>
