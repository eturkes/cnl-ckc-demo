<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { go, loadCatalog, markReady, readHash, search, type Catalog, type HashState, type Question } from '../../shared/data.js';
  import Answer from './Answer.svelte';
  import Book from './Book.svelte';
  import Icon from './Icon.svelte';

  type Route = HashState | { view: 'topic'; id: string } | { view: 'unknown' };
  function route(): Route {
    const params = new URLSearchParams(location.hash.slice(1));
    const state = readHash();
    if (state.view === 'question') {
      if (params.has('s') && !state.at) return { view: 'unknown' };
      return state;
    }
    if (state.view === 'find') return state;
    if (params.has('topic')) return { view: 'topic', id: params.get('topic')! };
    return !location.hash || location.hash === '#start' ? state : { view: 'unknown' };
  }

  let c = $state.raw<Catalog | null>(null);
  let failed = $state(false);
  let view = $state.raw<Route>(route());
  let questionId = $derived(view.view === 'question' ? view.id : null);
  let q = $derived(c?.questions.find((item) => item.id === questionId));
  let topicId = $derived(view.view === 'topic' ? view.id : q?.topic);
  let topic = $derived(c?.topics.find((t) => t.id === topicId));
  let questions = $derived(c?.questions.filter((item) => item.topic === topicId) ?? []);
  let query = $derived(view.view === 'find' ? view.query : '');
  let hits = $derived(c && query.trim() ? search(c, query) : []);
  let browsing = $derived(view.view === 'start' || view.view === 'find');

  function filter(text: string) {
    go(text ? { view: 'find', query: text } : { view: 'start' }, true);
  }

  function onHash() {
    const old = view;
    const next = route();
    view = next;
    if (next.view === 'question' && old.view === 'question' && next.id === old.id) return;
    if (browsing && (old.view === 'start' || old.view === 'find')) return;
    void tick().then(() => {
      const origin = old.view === 'question' || old.view === 'topic' ? old.id : null;
      const link = origin && next.view !== 'question' ? document.getElementById('link-' + origin) : null;
      if (link) {
        link.focus({ preventScroll: true });
        link.scrollIntoView({ block: 'nearest' });
      } else {
        window.scrollTo(0, 0);
        document.querySelector('h1')?.focus({ preventScroll: true });
      }
    });
  }

  onMount(() => {
    addEventListener('hashchange', onHash);
    void loadCatalog().then((data) => (c = data)).catch(() => (failed = true));
    return () => removeEventListener('hashchange', onHash);
  });

  $effect(() => {
    if (!c && !failed) return;
    void view;
    void tick().then(markReady);
  });
</script>

<svelte:head>
  <title>{q?.text ?? topic?.title ?? 'Pain and opioids'} | Prepared questions</title>
</svelte:head>

{#snippet questionList(items: Question[])}
  <ul class="question-list">
    {#each items as item}
      <li><a href={'#q=' + item.id} id={'link-' + item.id}>{item.text}</a></li>
    {/each}
  </ul>
{/snippet}

<main>
  {#if failed}
    <div class="wrap">
      <h1 tabindex="-1">The questions did not load.</h1>
      <a href={location.href} onclick={() => location.reload()}>Reload the questions</a>
    </div>
  {:else if !c}
    <p class="wrap">Loading the questions.</p>
  {:else if browsing}
    <header class="cover">
      <div class="wrap landing">
        <div>
          <h1 tabindex="-1">Pain and opioids</h1>
          <p>{c.questions.length} prepared questions about the 2022 CDC guideline</p>
          <search>
            <Icon name="filter" />
            <input type="search" aria-label="Filter prepared questions" placeholder="Filter prepared questions" value={query} oninput={(e) => filter(e.currentTarget.value)} />
          </search>
        </div>
        <div class="book"><Book /></div>
      </div>
    </header>
    <div class="wrap directory">
      {#if query.trim()}
        <div class="hit-header">
          <h2 aria-live="polite">{hits.length} {hits.length === 1 ? 'matching question' : 'matching questions'}</h2>
          <button onclick={() => { filter(''); document.querySelector('input')?.focus(); }}>All topics</button>
        </div>
        {#if hits.length}
          <ul class="question-list results">
            {#each hits as hit}
              {@const item = hit.question}
              <li>
                <a href={'#q=' + item.id} id={'link-' + item.id}>{item.text}</a>
                <div>
                  <a class="from" href={'#topic=' + item.topic}>{c.topics.find((t) => t.id === item.topic)?.title}</a>
                  {#if hit.hits} <span>{hit.hits} matching {hit.hits === 1 ? 'statement' : 'statements'}</span>{/if}
                </div>
              </li>
            {/each}
          </ul>
        {:else}
          <p>Try fewer words or choose a topic.</p>
        {/if}
      {/if}
      {#if !query.trim() || !hits.length}
        <h2>Browse by topic</h2>
        <nav aria-label="Topics">
          <ul class="topics">
            {#each c.topics as t}
              <li>
                <a href={'#topic=' + t.id} id={'link-' + t.id}>
                  <Icon name={t.id} />
                  <span>{t.title}</span>
                  <small>{t.questions.length} <span>questions</span></small>
                </a>
              </li>
            {/each}
          </ul>
        </nav>
      {/if}
    </div>
  {:else if topic && (view.view === 'topic' || q)}
    <header class="cover">
      <div class="wrap chapter">
        <div>
          <nav class="trail" aria-label="Breadcrumb">
            <a href="#start">All topics</a>
            {#if q}<span aria-hidden="true">/</span><a href={'#topic=' + topic.id}>{topic.title}</a>{/if}
          </nav>
          <h1 tabindex="-1">{q?.text ?? topic.title}</h1>
        </div>
        <Icon name={topic.id} />
      </div>
    </header>
    {#if q && view.view === 'question'}
      {#key q.id}
        <Answer {c} {q} at={view.at} {topic} />
      {/key}
    {:else}
      <div class="wrap directory">
        <h2>Key questions</h2>
        {@render questionList(questions.filter((item) => item.core))}
        <h2>More on this topic</h2>
        {@render questionList(questions.filter((item) => !item.core))}
        <a class="return" href="#start">Browse all topics</a>
      </div>
    {/if}
  {:else}
    <div class="wrap directory">
      <h1 tabindex="-1">There is no page at this address.</h1>
      <a href="#start">Browse the prepared questions by topic</a>
    </div>
  {/if}
</main>
<footer>
  <div class="wrap">
    <strong>Demonstration only. Not for clinical use.</strong>
    <span>The Centers for Disease Control and Prevention (CDC) provides the guideline free on its website. CDC does not endorse this demo.</span>
  </div>
</footer>
