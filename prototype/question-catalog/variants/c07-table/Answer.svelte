<script lang="ts">
  import {
    go, gradeText, hashOf, KIND_LABEL, pdfHref, recordedNote, shown,
    type Catalog, type Kind, type Passage, type Question, type Statement
  } from '../../shared/data.js';
  import { arrange, wording, type Group } from './matrix.js';
  import Sorter from './Sorter.svelte';

  let {c,q,at}: {c: Catalog; q:Question; at:{passage:string;n:number}|null} = $props();
  const passages = $derived(q.passages.map(id => c.passages[id]!));
  const statements = $derived(passages.flatMap(shown));
  const old = $derived(statements.filter(s => s.superseded));
  const hasSentences = $derived(statements.some(s => s.form==='sentence'));
  const selected = $derived(passages.find(p => p.id === at?.passage));
  const sentence = $derived(selected && shown(selected).find(s => s.n === at?.n));
  let group = $state<Group>('passage');
  let sort = $state(0);
  let separate = $state(false);
  const groups = $derived(arrange(passages,group,sort,separate));
  const canMerge = $derived(passages.some(p => {
    const rules = shown(p).filter(s => s.role !== 'example');
    return new Set(rules.map(s => s.conclusion)).size < rules.length;
  }));
  function open(event:MouseEvent, target:typeof at) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    go({view:'question',id:q.id,at:target},true);
  }
  function heading(p:Passage) {
    return KIND_LABEL[p.kind] + (p.kind==='recommendation' ? ' '+p.rec : '');
  }
</script>

{#snippet citation(p: Passage,s:Statement)}
  {@const target = {passage:p.id,n:s.n}}
  <a class="cite" href={hashOf({view:'question',id:q.id,at:target})} id={p.id+':'+s.n}
    aria-label={'Show evidence for sentence '+s.n+' of '+p.id+', page '+p.page}
    onclick={event => open(event,target)}>p. {p.page}, s. {s.n}</a>
{/snippet}

{#snippet calculation(s:Statement)}
  {#if s.run.example !== undefined}
    <div class="calculation"><b>Example</b> X = {s.run.example}{#if s.condition?.includes(' Z')}, Z = {s.run.example}{/if}{#if s.run.computed?.length}, Y = {s.run.computed.join(', ')}{/if}</div>
  {/if}
{/snippet}

{#snippet law(s:Statement)}
  {#if s.superseded}
    <p class="law"><b>Superseded {s.superseded.date}</b> <a href={s.superseded.url}>{s.superseded.law}</a></p>
  {/if}
  {#if !s.run.derived}<p class="warn">The run did not prove this statement.</p>{/if}
{/snippet}

{#snippet scope()}
  <details class="scope">
    <summary>Recommendations do not apply if {c.exclusions[0]!.condition}, if {c.exclusions[1]!.condition}, or in {c.exclusions.length-2} other cases.</summary>
    <ul>
      {#each c.exclusions as exclusion}
        <li>If {exclusion.condition}
          <small>{exclusion.sources.map(source=>source.document+', sentence '+source.sentence).join('; ')}</small>
        </li>
      {/each}
    </ul>
  </details>
{/snippet}

<h1 tabindex="-1">{q.text}</h1>
{#if at}
  <div class="evidence-title">
    <h2>Statement evidence</h2>
    <a class="back" href={hashOf({view:'question',id:q.id,at:null})} onclick={event => open(event,null)}>Back to table</a>
  </div>
  {#if sentence && selected}
    {@const p = selected}
    {@const s = sentence}
    <section class="evidence" aria-label="Source and run">
      <div class="band">
        <strong>{heading(p)}</strong>
        <a href={pdfHref(p)}>Page {p.page} (PDF)</a>
      </div>
      <div class="location">{p.section}{#if p.grade} <b>{gradeText(p.grade)}</b>{/if}</div>
      {#if s.superseded}
        <div class="expired"><h3>This statement no longer applies</h3>{@render law(s)}</div>
      {/if}
      <div class="comparison" class:obsolete={!!s.superseded}>
        <div class="original">
          <h3>CDC passage</h3>
          <blockquote>{p.source}</blockquote>
        </div>
        <div class="proof">
          <h3>Knowledge base, sentence {s.n}</h3>
          {#if s.role==='example'}<strong>Example list</strong>{/if}
          <p class="ace">{s.ace}</p>
          <h3>Recorded Prolog run</h3>
          <p>{s.run.derived ? 'The run proved this statement.' : 'The run did not prove this statement.'}</p>
          {@render calculation(s)}
          <dl>
            <div><dt>Clauses</dt><dd>{s.run.clauses}</dd></div>
            <div><dt>Premises</dt><dd>{s.run.premises}</dd></div>
            <div><dt>Time</dt><dd>{s.run.ms} ms</dd></div>
          </dl>
        </div>
      </div>
    </section>
    <p class="note">The Centers for Disease Control and Prevention (CDC) provides the guideline free on its website. CDC does not endorse this demo.</p>
  {:else}
    <p role="alert">This statement does not appear in the answer. Go back to the table to choose a source.</p>
  {/if}
  <p class="note">{recordedNote(c)} This demo is not for clinical use.</p>
  {@render scope()}
{:else}
  <p class="note">{recordedNote(c)} This demo is not for clinical use.</p>
  {@render scope()}
  {#if old.length}
    <p class="jump warn">{old.length} statements no longer apply. The run did not prove them.
      <button class="link" onclick={() => document.getElementById('old')?.focus()}>See superseded statements</button>
    </p>
  {/if}
  <div class="tools matrix-tools">
    <strong>{q.counts.statements} statements from {q.counts.passages} passages</strong>
    {#if canMerge}<label class="check"><input type="checkbox" bind:checked={separate}/> <span class="wide">Separate repeated conclusions</span><span class="mobile">Split repeats</span></label>{/if}
    <label class="group"><span>Group<span class="wide">{' '}by</span></span>
      <select bind:value={group}>
        <option value="passage">Passage</option>
        <option value="kind">Source type</option>
        <option value="strength">Strength</option>
      </select>
    </label>
  </div>
  <p class="guide">Select a source for evidence.{#if hasSentences}{' '}“KB” marks the knowledge base’s own sentences.{/if}</p>
  <table class="matrix" aria-label="Guideline statements">
    <colgroup><col style="width:36%"/><col/><col style="width:13%"/><col style="width:13%"/></colgroup>
    <Sorter columns={['Situation','What the guideline states','Strength','Source']} original="Answer order" bind:sort/>
    {#each groups as blocks, oldIndex}
      {#if blocks.length && oldIndex}
        <tbody><tr class="expired"><th colspan="4"><h2 id="old" tabindex="-1">These statements no longer apply</h2></th></tr></tbody>
      {/if}
      {#each blocks as block}
        <tbody>
          {#if group!=='passage'}
            <tr class="block"><th scope="rowgroup" colspan="4">
              {group==='kind' ? KIND_LABEL[block.key as Kind] : 'Strength: '+block.key}
              <span>{block.count} {block.count===1?'statement':'statements'}</span>
            </th></tr>
          {/if}
          {#each block.entries as row,i (row.passage.id+':'+row.statement.n)}
            {@const s = row.statement}
            {@const p = row.passage}
            {#if i===0 || block.entries[i-1]?.passage!==p}
              <tr class="passage">
                <th colspan="4"><span class="origin">{heading(p)}</span>
                  {#if p.grade}<span class="grade">{gradeText(p.grade)}</span>{/if}
                  {#if group==='passage'}<span class="subtotal">{block.count} {block.count===1?'statement':'statements'}</span>{/if}
                </th>
              </tr>
            {/if}
            <tr class="rule" class:stripe={i%2!==0} class:obsolete={!!s.superseded}>
              <td class="situation">
                {#if s.condition}<span class="words"><b>If</b> {s.condition}</span>{:else}<span class="none">No condition stated</span>{/if}
                {#if row.alternatives.length}
                  <details class="more">
                    <summary>{row.alternatives.length} more {row.alternatives.length===1?'situation':'situations'}</summary>
                    {#each row.alternatives as alternative}
                      <p><b>Or if</b> {alternative.condition} {@render citation(p,alternative)}</p>
                    {/each}
                  </details>
                {/if}
              </td>
              <td class="conclusion">
                {#if s.form==='sentence'}<b class="kb">KB</b> {/if}<span class="words">{s.conclusion}</span>
                {@render calculation(s)}
                {@render law(s)}
              </td>
              <td class="strength"><span class="mobile">Strength:</span>{wording(s)}</td>
              <td class="source">{@render citation(p,s)}</td>
            </tr>
            {#if row.examples.length}
              <tr class="examples"><td colspan="4">
                <b>Examples from this passage</b>
                <ul>
                  {#each row.examples as example}
                    <li>{#if example.form==='sentence'}<b class="kb">KB</b> {/if}{example.text} {@render citation(p,example)}</li>
                  {/each}
                </ul>
              </td></tr>
            {/if}
          {/each}
        </tbody>
      {/each}
    {/each}
  </table>
  <div class="tools bottom"><button class="link" onclick={() => document.querySelector<HTMLElement>('#answer h1')?.focus()}>Back to the question</button></div>
{/if}
