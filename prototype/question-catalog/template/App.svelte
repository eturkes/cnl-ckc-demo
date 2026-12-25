<script lang="ts">
  // Template: copy to variants/<id>/, keep main.ts + the harness calls, replace the rest.
  import { loadCatalog, markReady, readHash, recordedNote, type Catalog, type HashState } from '../../shared/data.js';

  let c = $state.raw<Catalog | null>(null);
  let view = $state.raw<HashState>(readHash());

  $effect(() => {
    const onHash = () => (view = readHash());
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog().then((data) => (c = data));
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (c === null) return;
    void view;
    queueMicrotask(markReady);
  });
</script>

<main>
  {#if c === null}
    <p>Loading the questions.</p>
  {:else}
    <h1>Template</h1>
    <p>{c.counts.questions} questions, state {view.view}. {recordedNote(c)}</p>
  {/if}
</main>
