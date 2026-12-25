<script lang="ts">
  import { KIND_LABEL, pdfHref, type Passage, type Statement } from '../../shared/data.js';
  import { plural } from './course.js';
  interface Props { id: string; passage: Passage; s: Statement }
  let { id, passage, s }: Props = $props();
</script>

<div class="evidence" {id} role="group" aria-label="Evidence for this statement">
  <div class="words">
    <h3>The guideline’s own words</h3>
    <blockquote>{passage.source}</blockquote>
    <p>{KIND_LABEL[passage.kind]}. Section: {passage.section}.</p>
    <p><a href={pdfHref(passage)} target="_blank" rel="noreferrer">Open page {passage.page} of the guideline (PDF)</a></p>
  </div>
  <div class="logic">
    <div>
    <h3>The sentence in the knowledge base</h3>
    <p class="ace">{s.ace}</p>
    {#if s.form === 'sentence'}<p>The statement above is this sentence with its hyphens dropped.</p>{/if}
    </div>
    <div>
    <h3>The recorded run</h3>
    {#if s.run.derived}
      <p>
        Prolog proved the statement with {plural(s.run.clauses, 'clause')} of the knowledge base{s.run.premises > 0 ? ' and ' + plural(s.run.premises, 'premise') : ''}. The run took {s.run.ms} ms.
        {#if s.run.premises > 0}The premises are facts that the run assumed, so that the statement applies.{/if}
      </p>
      {#if s.run.example !== undefined}<p>The run used the example amount {s.run.example}. Prolog calculated {s.run.computed?.join(', ')}.</p>{/if}
    {:else}
      <p>The run did not prove this statement{s.superseded ? ', because a later law superseded it' : ''}.</p>
    {/if}
    </div>
  </div>
</div>

<style>
  .evidence {
    margin: 0.35rem 0 1rem;
    border: 1.5px solid var(--border); border-left: 4px solid var(--action); padding: 1rem 1.25rem 1.1rem; background: var(--surface-raised); font-weight: 400;
  }
  h3 { margin: 0; font-size: 0.875rem; font-weight: 700; }
  .logic { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 0.9rem 2rem; margin-top: 1.1rem; border-top: 1.5px solid var(--border); padding-top: 0.9rem; }
  blockquote { margin: 0.4rem 0 0.7rem; font-family: var(--font-prose); font-size: 1.0625rem; line-height: 1.55; overflow-wrap: anywhere; }
  p { margin: 0.3rem 0 0; color: var(--text-muted); font-size: 0.875rem; line-height: 1.45; }
  .ace { color: var(--text); font-family: var(--font-code); font-size: 0.8125rem; line-height: 1.55; overflow-wrap: anywhere; }
  a { color: var(--action); text-underline-offset: 0.2em; }
  @media (max-width: 61.99rem) {
    .evidence { margin-left: -1.4rem; padding: 0.9rem 1rem 1rem; }
    .logic { grid-template-columns: minmax(0, 1fr); }
  }
</style>
