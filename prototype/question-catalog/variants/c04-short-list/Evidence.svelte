<script lang="ts">
  import { KIND_LABEL, pdfHref, type Passage, type Statement } from '../../shared/data.js';
  import { count } from './text.js';

  interface Props { id: string; passage: Passage; s: Statement; whole: boolean; onclose: () => void }
  let { id, passage, s, whole, onclose }: Props = $props();
  const run = $derived(
    s.run.derived
      ? 'Prolog proved this statement from ' + count(s.run.clauses, 'clause') + ' and ' + (s.run.premises === 0 ? 'no premises' : count(s.run.premises, 'premise')) + '.'
      : 'The recorded run did not prove this statement.',
  );
</script>

<div class="evidence" class:headed={whole} {id} role="group" aria-label="Evidence for this statement">
  {#if whole}<p class="whole">{s.text}</p>{/if}
  <div class="source">
    <h4>The guideline’s own words</h4>
    <blockquote>{passage.source}</blockquote>
  </div>
  <dl>
    <div><dt>Document kind</dt><dd>{KIND_LABEL[passage.kind]}</dd></div>
    <div><dt>Section</dt><dd>{passage.section}</dd></div>
    <div><dt>Page</dt><dd><a href={pdfHref(passage)} target="_blank" rel="noreferrer">Open page {passage.page} of the guideline (PDF)</a></dd></div>
    <div><dt>Recorded run</dt><dd>{run}{#if s.run.example !== undefined}{' '}Example: with {s.run.example} for each unknown amount, Prolog calculated {s.run.computed?.join(', ')}.{/if}</dd></div>
    <div><dt>Sentence {s.n} in the knowledge base’s controlled language</dt><dd class="ace">{s.ace}</dd></div>
  </dl>
  <button type="button" onclick={onclose}>Close the evidence</button>
</div>

<style>
  .evidence {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem 2.25rem;
    margin: 0.35rem 0 0.75rem;
    border-left: 3px solid var(--action);
    padding: 1rem 1.25rem 1.1rem;
    background: var(--surface-raised);
    font-size: 0.875rem;
  }

  .whole,
  .source,
  button {
    grid-column: 1;
  }

  .whole {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1rem;
  }

  h4 {
    margin: 0 0 0.3rem;
    color: var(--text-muted);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  blockquote {
    max-width: 68ch;
    margin: 0;
    font-family: var(--font-prose);
    font-size: 0.9375rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  dl {
    display: grid;
    gap: 0.7rem;
    align-content: start;
    margin: 0;
  }

  dt {
    color: var(--text-muted);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .ace {
    font-family: var(--font-code);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  button {
    justify-self: start;
    border: 0;
    padding: 0.4rem 0;
    background: none;
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  @container answer (min-width: 44rem) {
    .evidence {
      grid-template-rows: auto 1fr;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    }

    .headed {
      grid-template-rows: auto auto 1fr;
    }

    button {
      align-self: start;
    }

    .whole {
      grid-column: 1 / -1;
    }

    dl {
      grid-row: span 2;
      grid-column: 2;
    }
  }
</style>
