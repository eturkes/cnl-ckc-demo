<script lang="ts">
  import {go, hashOf, search, type Catalog, type Question} from '../../shared/data.js';
  import Sorter from './Sorter.svelte';

  let {c, query}: {c: Catalog; query: string} = $props();
  const names = $derived(new Map(c.topics.map(t => [t.id, t.title])));
  // A passage may discuss a recommendation without including the graded rule itself.
  const families = $derived(new Map(c.questions.map(q => {
    const refs = q.passages.map(id => c.passages[id]!.rec).filter(n => n !== null);
    return [q.id, [...new Set(refs)].sort((a,b) => a-b)] as const;
  })));
  const numbers = $derived([...new Set([...families.values()].flat())].sort((a,b) => a-b));
  function belongs(q:Question) {
    const refs = families.get(q.id)!;
    return !rec || (rec === 'none' ? !refs.length : refs.includes(Number(rec)));
  }
  const maxCount = $derived(Math.max(...c.questions.map(q => q.counts.statements)));
  const size = 10;
  let page = $state(0);
  let core = $state(false);
  let topic = $state('');
  let rec = $state('');
  let sort = $state(0);
  const hasFilter = $derived(!!(query || topic || rec || sort || core));
  const matches = $derived(query.trim() ? search(c, query) : c.questions.map(question => ({question, hits:0, inTitle:false})));
  const results = $derived(matches.filter(({question:q}) => (!core || q.core) && (!topic || q.topic === topic)
    && belongs(q))
    .sort((a, b) => Math.sign(sort) * compare(a.question,b.question,Math.abs(sort))));
  const offset = $derived(page*size);
  const rows = $derived(results.slice(offset, offset+size));
  function compare(a:Question,b:Question,column:number) {
    if(column===1) return a.text.localeCompare(b.text,'en');
    if(column===2) return names.get(a.topic)!.localeCompare(names.get(b.topic)!,'en');
    if(column===3) {
      const left = families.get(a.id)!;
      const right = families.get(b.id)!;
      return (left[0]??Infinity)-(right[0]??Infinity) || left.length-right.length;
    }
    if(column===4) return a.counts.statements - b.counts.statements;
    return 0;
  }
  function find(value:string) {
    page=0;
    go(value ? {view:'find',query:value} : {view:'start'},true);
  }
  function reset() {
    topic = rec = '';
    core=false;
    sort=0;
    find('');
    document.getElementById('filter')?.focus();
  }
  function step(amount:number) {
    page+=amount;
    const top = document.getElementById('range')!;
    top.focus({preventScroll:true});
    top.scrollIntoView({block:'nearest'});
  }
</script>

{#snippet pager()}
  <div class="paging">
    <button disabled={!page} onclick={() => step(-1)}>Previous</button>
    <button disabled={offset+size>=results.length} onclick={() => step(1)}>Next</button>
  </div>
{/snippet}

<header class="title">
  <h1>Prepared questions</h1>
  <div role="group" aria-label="Question set" class="set">
    <button aria-pressed={!core} onclick={() => {core=false; page=0}}>All <b>{c.questions.length}</b></button>
    <button aria-pressed={core} onclick={() => {core=true; page=0}}>Core <b>{c.counts.core}</b></button>
  </div>
</header>
<div class="filters">
  <label class="query">Filter prepared questions
    <span class="input">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>
      <input id="filter" type="search" placeholder="Question, topic or answer" value={query}
        oninput={e => find(e.currentTarget.value)} onkeydown={e => {
          if (e.key==='Enter' && rows[0]) document.getElementById('question-'+rows[0].question.id)?.focus();
        }}/>
    </span>
  </label>
  <label>Topic
    <select bind:value={topic} onchange={() => page=0}>
      <option value="">All topics</option>
      {#each c.topics as t}<option value={t.id}>{t.title}</option>{/each}
    </select>
  </label>
  <label>Recommendation
    <select bind:value={rec} onchange={() => page=0}>
      <option value="">Any or none</option>
      {#each numbers as n}<option value={String(n)}>{n}</option>{/each}
      <option value="none">None</option>
    </select>
  </label>
</div>
<div class="tools" id="range" tabindex="-1">
  <output aria-live="polite">
    {#if results.length>size}{offset+1}–{offset+rows.length} of{' '}{/if}{results.length} {results.length===1 ? 'question':'questions'}
  </output>
  {#if hasFilter}<button class="link" onclick={reset}>Reset</button>{/if}
  {#if results.length>size}{@render pager()}{/if}
</div>
{#if rows.length}
  <table class="catalog" aria-label="Prepared questions">
    <colgroup><col/><col style="width:20%"/><col style="width:21%"/><col style="width:15%"/></colgroup>
    <Sorter columns={['Question','Topic','Recommendation','Statements']} original={query.trim()?'Best match':'Catalog order'} bind:sort={() => sort, v => {sort=v;page=0}}/>
    <tbody>
      {#each rows as {question:q,hits,inTitle} (q.id)}
        <tr>
          <th scope="row">
            <a href={hashOf({view:'question',id:q.id,at:null})} id={'question-'+q.id}>{q.text}</a>
            {#if query.trim() && !inTitle}
              <small>{hits} matching {hits===1?'statement':'statements'}</small>
            {/if}
          </th>
          <td class="topic">{names.get(q.topic)}</td>
          <td class="rec">
            {#each families.get(q.id)! as n}
              <div class:matched={rec === String(n)}>
                {#if q.recs.includes(n)}<strong>Recommendation {n}</strong>{:else}Text on recommendation {n}{/if}
              </div>
            {:else}
              No numbered recommendation
            {/each}
          </td>
          <td class="count">
            <span class="meter" aria-hidden="true"><i style:width={q.counts.statements/maxCount*100+'%'}></i></span>
            <span>{q.counts.statements}<span class="mobile">statements</span></span>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  {#if results.length>size}
    <div class="tools bottom"><span>{offset+1}–{offset+rows.length} of {results.length} questions</span>{@render pager()}</div>
  {/if}
{:else}
  <p class="empty">No questions match these filters. Try fewer words or reset the filters.</p>
{/if}
