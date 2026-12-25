<script lang="ts">
  import { go, KIND_LABEL, pdfHref, type Passage, type Statement } from '../../shared/data.js';
  import { ref, type Selection } from './reading.js';

  let { id, p, s, at }: { id: string; p: Passage; s: Statement; at: Selection } = $props();
  const open = $derived(p.id === at?.passage && s.n === at.n);
  const lead = $derived(s.condition ? ['If ' + s.condition + ', ', 'If ' + s.condition + ' then '].find(x => s.text.startsWith(x)) : null);
  const example = $derived(s.role === 'example');
  let anchor: HTMLButtonElement;
  function toggle() {
    if (open) anchor.focus();
    go({ view: 'question', id, at: open ? null : { passage: p.id, n: s.n } }, true);
  }
</script>

<div id={open ? 'selected' : undefined} class:open>
  <button id={ref(p, s)} class="statement" class:example bind:this={anchor} aria-expanded={open}
    aria-controls={open ? 'evidence' : undefined} onclick={toggle}>
    <span class="number"><span class="sr-only">{open ? 'Hide' : 'Show'} evidence for sentence </span>{s.n}</span>
    <span>
      {#if s.superseded}
        <del>{s.ace}</del>
      {:else if lead}
        {lead}<strong>{s.text.slice(lead.length)}</strong>
      {:else}
        {s.text}
      {/if}
      {#if !s.superseded && s.form === 'sentence'}<sup aria-label="Knowledge base wording">†</sup>{/if}
    </span>
  </button>
  {#if s.superseded}
    <p class="note warning">Superseded {s.superseded.date} by <a href={s.superseded.url}>{s.superseded.law}</a></p>
  {:else if !s.run.derived}
    <p class="note warning">Prolog did not prove this statement.</p>
  {/if}
  {#if s.run.example != null}
    <p class="note calculation">Example input: <strong>{s.run.example}</strong>. Prolog calculated <strong>{s.run.computed?.join(', ')}</strong>.</p>
  {/if}
  {#if open}
    <aside id="evidence" aria-label="Statement evidence">
      <div class="heading">
        <h4>Evidence for sentence {s.n}</h4>
        <button onclick={toggle}>Close evidence</button>
      </div>
      <p>{KIND_LABEL[p.kind]}, <a href={pdfHref(p)}>page {p.page} (PDF)</a></p>
      <p class="muted">{p.section}</p>
      <p class="credit muted">The Centers for Disease Control and Prevention (CDC) offers this guideline free on its website. CDC does not endorse this demo.</p>
      {#if s.superseded}<p class="warning">This passage no longer applies. Superseded {s.superseded.date} by <a href={s.superseded.url}>{s.superseded.law}</a></p>{/if}
      <h5>CDC guideline</h5>
      <blockquote>{#if s.superseded}<del>{p.source}</del>{:else}{p.source}{/if}</blockquote>
      <h5>Controlled-language sentence</h5>
      <p>{#if s.superseded}<del>{s.ace}</del>{:else}{s.ace}{/if}</p>
      <h5>Recorded Prolog run</h5>
      <p>Prolog {s.run.derived ? 'proved' : 'did not prove'} this statement.
        {s.run.clauses} {s.run.clauses === 1 ? 'clause' : 'clauses'}, {s.run.premises} {s.run.premises === 1 ? 'premise' : 'premises'}.
      </p>
      <button class="return" onclick={toggle}>Return to the statement</button>
    </aside>
  {/if}
</div>

<style>
  div, .statement { scroll-margin-top: var(--offset); }
  .statement {
    display: grid;
    grid-template-columns: var(--inset) 1fr;
    width: 100%;
    padding-block: .62rem;
    color: var(--text);
    font: 380 1.0625rem/1.6 var(--font-prose);
    text-decoration: none;
    align-items: baseline;
  }
  .number {
    color: var(--action);
    font: 645 .9375rem/1 var(--font-ui);
    font-variant-numeric: tabular-nums;
    text-decoration: underline;
    text-align: center;
  }
  .statement strong { font-weight: 615; }
  .statement span:last-child { text-wrap: pretty; }
  .statement:hover, .statement:focus-visible, .open { background: var(--surface); }
  .statement:hover .number, .open .number { font-weight: 800; }
  .open .number { text-decoration-thickness: .16em; }
  .example { font: 400 1rem/1.45 var(--font-ui); padding-block: .38rem; }
  sup { color: var(--action); font: 730 .85em/0 var(--font-ui); }
  .note { padding: 0 .2rem .65rem var(--inset); font-size: .975rem; }
  .calculation { font-variant-numeric: tabular-nums; }
  aside { padding: 1rem 1.25rem 1.35rem; border-left: .28rem solid var(--action); margin-bottom: .9rem; }
  .heading { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .25rem .8rem; margin-bottom: .55rem; }
  h4 { font-size: 1.125rem; margin: 0; }
  h5 { font-size: 1rem; margin: 1.1rem 0 .2rem; }
  blockquote { font: 410 1rem/1.55 var(--font-prose); white-space: pre-line; }
  aside a[href*=".pdf"] { white-space: nowrap; }
  .credit { font-size: .925rem; margin-block: .4rem; }
  .return { margin-top: 1rem; }
  @media (max-width: 38rem) {
    .statement { font-size: 1rem; line-height: 1.53; }
    .number { text-align: left; }
    .example { font-size: .9625rem; }
    aside { padding: .85rem .65rem .9rem .9rem; }
  }
</style>
