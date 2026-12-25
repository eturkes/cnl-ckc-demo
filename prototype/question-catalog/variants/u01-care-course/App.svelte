<script lang="ts">
  import { tick } from 'svelte';
  import { go, hashOf, loadCatalog, markReady, readHash, type Catalog, type HashState } from '../../shared/data.js';
  import Answer from './Answer.svelte';
  import CoursePath from './CoursePath.svelte';
  import { questionOf } from './course.js';

  let c = $state.raw<Catalog | null>(null);
  let failed = $state('');
  let view = $state.raw<HashState>(readHash());
  /** Topics whose whole question list is open: kept here, so Back finds the list as it was. */
  let opened = $state.raw<ReadonlySet<string>>(new Set());
  /** The list the reader came from: the whole line, or the filtered one. */
  let list = $state.raw<HashState>({ view: 'start' });
  let listScroll = 0;
  let from = '';

  history.scrollRestoration = 'manual';

  const place = (next: HashState, last: HashState): void => {
    if (next.view === 'question') {
      if (next.at !== null) {
        const row = document.getElementById('s-' + next.at.passage + '-' + String(next.at.n));
        if (row && (last.view !== 'question' || last.id !== next.id)) row.scrollIntoView({ block: 'start' });
      } else if (last.view !== 'question' || last.id !== next.id) {
        scrollTo(0, 0);
        document.getElementById('question')?.focus({ preventScroll: true });
      }
    } else if (last.view === 'question') {
      scrollTo(0, listScroll);
      document.getElementById('q-' + from)?.focus({ preventScroll: true });
    }
  };
  const settle = async (): Promise<void> => {
    await tick();
    await document.fonts.ready;
    markReady();
  };

  // A hash step fires popstate AND hashchange, and a transition writes `view` later: compare against the state already asked for.
  let asked: HashState = readHash();
  const onHash = (): void => {
    const next = readHash();
    const last = asked;
    asked = next;
    if (c === null) {
      view = next;
      return;
    }
    if (hashOf(next) === hashOf(last)) return;
    if (last.view !== 'question') listScroll = scrollY;
    if (next.view === 'question') from = next.id;
    else list = next;
    const apply = async () => {
      view = next;
      await tick();
      place(next, last);
    };
    // The one orchestrated moment: the line shrinks from the list into the strip above the answer, and back.
    const turns = (next.view === 'question') !== (last.view === 'question');
    if (turns && 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const turn = document.startViewTransition(apply);
      // A skipped transition (hidden tab, a second step meanwhile) rejects `ready`; the view itself still changed.
      turn.ready.catch(() => undefined);
      void turn.finished.then(settle, settle);
    } else void apply().then(settle);
  };

  $effect(() => {
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    loadCatalog().then(
      async (data) => {
        c = data;
        if (view.view === 'question') from = view.id;
        else list = view;
        await tick();
        await document.fonts.ready;
        place(view, { view: 'start' });
        await settle();
      },
      (e: unknown) => (failed = e instanceof Error ? e.message : String(e)),
    );
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  const question = $derived(c !== null && view.view === 'question' ? questionOf(c, view.id) : undefined);
  $effect(() => {
    document.title = question?.text ?? 'Prepared questions along the course of care';
  });
</script>

{#if failed}
  <main class="note"><h1>The questions did not load</h1><p>{failed}</p></main>
{:else if c === null}
  <main class="note"><p>Loading the questions.</p></main>
{:else if view.view === 'question'}
  {#if question}
    {#key question.id}
      <Answer {c} {question} at={view.at} {list} />
    {/key}
  {:else}
    <main class="note">
      <h1>No prepared question has this address</h1>
      <p>The address names the question “{view.id}”. The list does not hold it.</p>
      <p><a href="#start">Show the whole path of questions</a></p>
    </main>
  {/if}
{:else}
  <CoursePath
    {c}
    query={view.view === 'find' ? view.query : ''}
    {opened}
    onOpened={(next) => (opened = next)}
    onQuery={(query) => {
      go(query === '' ? { view: 'start' } : { view: 'find', query }, true);
    }}
  />
{/if}

<style>
  .note { width: min(100% - 2rem, 44rem); margin: 4rem auto; }
  .note h1 { font-size: 1.5rem; line-height: 1.2; }
  .note a { color: var(--action); }

  :global(body) { font-size: 1rem; line-height: 1.5; }
  :global(:focus-visible) { outline: 2px solid var(--focus-ring); outline-offset: 3px; border-radius: 2px; }
  :global(h1[tabindex='-1']:focus) { outline: none; }
  :global(.visually-hidden) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  :global(::view-transition-group(course)) { animation-duration: 340ms; animation-timing-function: cubic-bezier(0.3, 0, 0.1, 1); }
  :global(::view-transition-old(root)), :global(::view-transition-new(root)) { animation-duration: 180ms; }
</style>
