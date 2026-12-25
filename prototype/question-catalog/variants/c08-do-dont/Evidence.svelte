<script lang="ts">
  import { gradeText, KIND_LABEL, pdfHref, type Catalog, type Passage, type Statement } from '../../shared/data.js';
  import { count } from './lanes.js';
  let { id, passage, statement: s, c }: { id: string; passage: Passage; statement: Statement; c: Catalog } = $props();

  const kind = $derived(
    passage.kind === 'recommendation'
      ? 'Recommendation ' + String(passage.rec)
      : KIND_LABEL[passage.kind] + (passage.rec === null ? '' : ' for recommendation ' + String(passage.rec)),
  );
</script>

<div class="evidence" {id}>
  <section>
    <h4>The guideline’s own words</h4>
    <blockquote>{passage.source}</blockquote>
    <p>
      {kind}{#if passage.grade !== null}. {gradeText(passage.grade)}{/if}. Section: {passage.section}.
      <a href={pdfHref(passage)} target="_blank" rel="noreferrer">Open page {passage.page} of the guideline (PDF)</a>
    </p>
  </section>
  <section>
    <h4>Sentence {s.n} in the knowledge base’s controlled language</h4>
    <p class="code">{s.ace}</p>
  </section>
  <section>
    <h4>The recorded Prolog run</h4>
    {#if s.run.derived}
      <p>
        Prolog derived this statement on {c.recorded.date}. It used {count(s.run.clauses, 'clause', 'clauses')} of the knowledge base
        {#if s.run.premises > 0}and assumed {count(s.run.premises, 'premise', 'premises')} that {s.run.premises === 1 ? 'states' : 'state'} the condition{:else}and assumed nothing{/if}.
        {#if s.run.threshold}It also checked a numeric limit.{/if}
      </p>
    {:else}
      <p>The run of {c.recorded.date} did not prove this statement.</p>
    {/if}
  </section>
</div>

<style>
  .evidence {
    display: grid;
    gap: 1.125rem;
    margin: 0.5rem 0 1rem;
    border-top: 2px solid var(--text);
    padding: 1rem 1.125rem 1.125rem;
    background: var(--surface-sunken);
  }
  h4 {
    margin: 0 0 0.35rem;
    font-size: 0.8125rem;
    font-weight: 700;
  }
  p {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  blockquote {
    margin: 0 0 0.6rem;
    font-family: var(--font-prose);
    font-size: 1rem;
    line-height: 1.6;
    overflow-wrap: break-word;
  }
  .code {
    font-family: var(--font-code);
  }
  a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
