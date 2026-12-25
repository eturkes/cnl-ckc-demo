<script lang="ts">
  import { loadCatalog, type Catalog } from '../shared/data.js';
  import Thumb from './Thumb.svelte';
  import { VARIANTS, type Variant } from './variants.js';

  const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
  const href = (id: string, hash = '#start') => `./variants/${id}/?theme=${theme}${hash}`;
  const finalists = VARIANTS.filter((v) => v.finalist !== undefined);
  const others = VARIANTS.filter((v) => v.finalist === undefined);
  const groups = [
    { label: 'Finalists', items: finalists },
    { label: finalists.length > 0 ? 'Also built: conventional' : 'Conventional', items: others.filter((v) => !v.unconventional) },
    { label: finalists.length > 0 ? 'Also built: unconventional' : 'Unconventional', items: others.filter((v) => v.unconventional) },
  ].filter((g) => g.items.length > 0);
  let c = $state.raw<Catalog | null>(null);
  void loadCatalog().then((data) => (c = data));
</script>

{#snippet card(v: Variant)}
  <li>
    <div class="shots">
      <Thumb title={`${v.title}, question list`} shot={`${v.id}-start-${theme}`} href={href(v.id)} />
      <Thumb title={`${v.title}, an answer`} shot={`${v.id}-large-${theme}`} href={href(v.id, '#q=continue-or-taper')} />
    </div>
    <h3><a href={href(v.id)}>{v.title}</a></h3>
    {#if v.finalist}<p>{v.finalist}</p>{/if}
    <dl>
      <dt>List</dt><dd>{v.list}</dd>
      <dt>Answer</dt><dd>{v.answer}</dd>
    </dl>
    <p class="states">
      Open <a href={href(v.id, '#q=continue-or-taper')}>a long answer</a>,
      <a href={href(v.id, '#q=sleep-apnea')}>a short answer</a>,
      <a href={href(v.id, '#q=oud-refer')}>an answer with superseded statements</a>,
      <a href={href(v.id, '#q=mme')}>an answer with a calculation</a>, or
      <a href={href(v.id, '#find=naloxone')}>a search for naloxone</a>.
    </p>
    <code>{v.id}</code>
  </li>
{/snippet}

<main class="contact">
  <header>
    <h1>Prepared questions: {VARIANTS.length} ways to list and answer them</h1>
    <p>
      Every design uses the same draft question set{#if c}: {c.counts.questions} questions in {c.counts.topics} topics, over all {c.counts.passages} passages of the guideline{/if}.
      They differ in how you find a question and how its answer reads.
    </p>
    <p>
      These are prototypes. {#if c}Prolog derived {c.counts.derived} of the knowledge base's {c.counts.statements} sentences on {c.recorded.date}, and the pages replay that run.{/if}
      The finished page will run Prolog live, and its chat for free-text questions will sit above the list. The chat is not on these pages.
    </p>
    <p><a href={`?theme=${theme === 'dark' ? 'light' : 'dark'}`}>Show the {theme === 'dark' ? 'light' : 'dark'} theme</a></p>
  </header>
  {#each groups as group (group.label)}
    <h2>{group.label}</h2>
    <ul class="grid">{#each group.items as v (v.id)}{@render card(v)}{/each}</ul>
  {/each}
  {#if c}
    <h2 id="questions">The draft question set</h2>
    <p>Bold questions form the short starting list. The number is how many guideline passages answer the question.</p>
    <div class="topics">
      {#each c.topics as t (t.id)}
        <section>
          <h3>{t.title}</h3>
          <ul>
            {#each t.questions as id (id)}
              {@const q = c.questions.find((x) => x.id === id)}
              {#if q}<li class:core={q.core}>{q.text} <span>{q.counts.passages}</span></li>{/if}
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</main>

<style>
  .contact { max-width: 88rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; }
  header p { max-width: 70ch; }
  .grid { list-style: none; padding: 0; display: grid; gap: 2rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 34rem), 1fr)); }
  .grid > li { border-top: 2px solid var(--border); padding-top: 0.75rem; min-width: 0; }
  .shots { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
  h3 { margin: 0.75rem 0 0.25rem; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.1rem 0.75rem; margin: 0.5rem 0; }
  dt, .states, code, .topics span { color: var(--text-muted); }
  dd { margin: 0; }
  code { font-size: 0.85em; }
  .topics { columns: 22rem; column-gap: 2rem; }
  .topics section { break-inside: avoid; margin-bottom: 1rem; }
  .topics ul { margin: 0; padding-left: 1.1rem; }
  .core { font-weight: 700; }
  .topics span { font-weight: 400; font-variant-numeric: tabular-nums; }
  a { color: var(--action); }
  a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
</style>
