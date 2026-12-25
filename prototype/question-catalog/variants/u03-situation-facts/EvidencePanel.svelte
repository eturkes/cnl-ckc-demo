<script lang="ts">
  import {
    KIND_LABEL,
    gradeText,
    pdfHref,
    type Passage,
    type Statement,
  } from '../../shared/data.js';
  import { passagePlace, strengthLabel } from './facts.js';

  interface Props {
    passage: Passage;
    statement: Statement;
    onClose: () => void;
  }

  let { passage, statement, onClose }: Props = $props();

  let closeBtn = $state<HTMLButtonElement | null>(null);

  export function focusClose(): void {
    closeBtn?.focus();
  }

  const meta = $derived(strengthLabel(statement));
</script>

<aside class="evidence" aria-labelledby="evidence-heading">
  <header class="ev-head">
    <div class="ev-head-copy">
      <h2 id="evidence-heading" class="ev-title">Statement evidence</h2>
      <p class="ev-sub">
        {KIND_LABEL[passage.kind]} ({passagePlace(passage)}, sentence {statement.n})
      </p>
    </div>
    <button type="button" class="ev-close" bind:this={closeBtn} onclick={onClose}>
      Close evidence
    </button>
  </header>

  {#if statement.superseded !== null}
    <div class="ev-alert" role="note">
      <strong>No longer applies.</strong>
      Superseded {statement.superseded.date} by
      <a href={statement.superseded.url} target="_blank" rel="noopener noreferrer">
        {statement.superseded.law}
      </a>.
    </div>
  {/if}

  {#if !statement.run.derived}
    <div class="ev-alert" role="note">
      <strong>Not proved by this run.</strong> The recorded Prolog run did not derive this statement.
    </div>
  {/if}

  <section class="ev-section" aria-labelledby="ev-source-label">
    <h3 id="ev-source-label" class="ev-label">CDC guideline passage (verbatim)</h3>
    <dl class="ev-facts">
      <div class="ev-fact-row">
        <dt>Kind</dt>
        <dd>
          {KIND_LABEL[passage.kind]}
          {#if passage.grade !== null}
            ({gradeText(passage.grade)})
          {/if}
        </dd>
      </div>
      <div class="ev-fact-row">
        <dt>Section</dt>
        <dd>{passage.section}</dd>
      </div>
      <div class="ev-fact-row">
        <dt>Guideline PDF</dt>
        <dd>
          <a href={pdfHref(passage)} target="_blank" rel="noopener noreferrer">
            Open page {passage.page} in guideline PDF
          </a>
        </dd>
      </div>
    </dl>
    <blockquote class="ev-prose">{passage.source}</blockquote>
  </section>

  <section class="ev-section" aria-labelledby="ev-ace-label">
    <h3 id="ev-ace-label" class="ev-label">Controlled-language sentence</h3>
    <p class="ev-code">{statement.ace}</p>
  </section>

  <section class="ev-section" aria-labelledby="ev-run-label">
    <h3 id="ev-run-label" class="ev-label">Recorded Prolog run</h3>
    <dl class="ev-run-list">
      <div class="ev-run-cell">
        <dt>Status</dt>
        <dd class:ev-warn-ink={!statement.run.derived}>
          {statement.run.derived ? 'Proved' : 'Not proved'}
        </dd>
      </div>
      <div class="ev-run-cell">
        <dt>Clauses</dt>
        <dd class="ev-mono-val">{statement.run.clauses}</dd>
      </div>
      <div class="ev-run-cell">
        <dt>Premises</dt>
        <dd class="ev-mono-val">{statement.run.premises}</dd>
      </div>
      <div class="ev-run-cell">
        <dt>Time</dt>
        <dd class="ev-mono-val">{statement.run.ms} ms</dd>
      </div>
    </dl>
    {#if statement.run.example !== undefined && statement.run.computed !== undefined}
      <p class="ev-extra">
        Calculation: input <code>{statement.run.example}</code> (example) returned
        <code>{statement.run.computed.join(', ')}</code>.
      </p>
    {/if}
    {#if statement.run.threshold}
      <p class="ev-extra">Threshold check: this run evaluated a numeric threshold.</p>
    {/if}
  </section>

  <section class="ev-section" aria-labelledby="ev-stmt-label">
    <h3 id="ev-stmt-label" class="ev-label">Selected statement ({meta.label})</h3>
    {#if statement.superseded !== null}
      <p class="ev-stmt"><s class="struck">{statement.text}</s></p>
    {:else}
      <p class="ev-stmt">{statement.text}</p>
    {/if}
  </section>
</aside>

<style>
  .evidence {
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-top: 3px solid var(--action);
    padding: 0.8rem 0.9rem;
    min-width: 0;
  }

  .ev-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--border);
  }

  .ev-head-copy {
    min-width: 0;
  }

  .ev-title {
    margin: 0;
    font-size: 1rem;
    line-height: 1.25;
    font-weight: 700;
  }

  .ev-sub {
    margin: 0.15rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .ev-close {
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.28rem 0.62rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .ev-close:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .ev-close:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .ev-alert {
    margin-top: 0.6rem;
    padding: 0.5rem 0.65rem;
    background: var(--surface-sunken);
    border-left: 3px solid var(--warn);
    color: var(--text);
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }

  .ev-alert a {
    color: var(--action);
    font-weight: 600;
  }

  .ev-section {
    margin-top: 0.65rem;
    padding-top: 0.65rem;
    border-top: 1px solid var(--border);
  }

  .ev-section:first-of-type {
    border-top: none;
    padding-top: 0;
  }

  .ev-label {
    margin: 0 0 0.35rem;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--text);
  }

  .ev-facts {
    margin: 0 0 0.5rem;
    display: grid;
    gap: 0.2rem;
    font-size: 0.8125rem;
  }

  .ev-fact-row {
    display: grid;
    grid-template-columns: minmax(5.5rem, 6.25rem) minmax(0, 1fr);
    gap: 0.45rem;
    align-items: baseline;
  }

  .ev-fact-row dt {
    color: var(--text-muted);
    font-weight: 600;
  }

  .ev-fact-row dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ev-fact-row a {
    color: var(--action);
    font-weight: 600;
  }

  .ev-fact-row a:focus-visible,
  .ev-alert a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .ev-prose {
    margin: 0;
    padding: 0.55rem 0.75rem;
    background: var(--surface-sunken);
    border-left: 3px solid var(--border);
    font-family: var(--font-prose);
    font-size: 0.875rem;
    line-height: 1.55;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .ev-code {
    margin: 0;
    padding: 0.5rem 0.65rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    font-family: var(--font-code);
    font-size: 0.78125rem;
    line-height: 1.48;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .ev-run-list {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4rem;
    font-size: 0.8125rem;
  }

  .ev-run-cell {
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    padding: 0.3rem 0.45rem;
    min-width: 0;
  }

  .ev-run-cell dt {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .ev-run-cell dd {
    margin: 0.1rem 0 0;
    font-weight: 700;
  }

  .ev-mono-val {
    font-family: var(--font-code);
    font-variant-numeric: tabular-nums;
  }

  .ev-warn-ink {
    color: var(--warn);
  }

  .ev-extra {
    margin: 0.45rem 0 0;
    font-size: 0.8125rem;
  }

  .ev-extra code {
    font-family: var(--font-code);
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    padding: 0.04rem 0.25rem;
  }

  .ev-stmt {
    margin: 0;
    font-size: 0.84375rem;
    line-height: 1.48;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .struck {
    text-decoration: line-through;
  }

  @media (max-width: 30rem) {
    .ev-fact-row {
      grid-template-columns: 1fr;
      gap: 0.05rem;
    }

    .ev-run-list {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
