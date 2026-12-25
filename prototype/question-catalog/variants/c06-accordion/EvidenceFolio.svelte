<script lang="ts">
  import {
    gradeText,
    KIND_LABEL,
    pdfHref,
    type Passage,
    type Statement,
  } from '../../shared/data.js';

  interface Props {
    passage: Passage;
    statement: Statement;
    onClose: () => void;
  }

  let { passage, statement, onClose }: Props = $props();
</script>

<section class="folio" aria-label="Evidence for statement {statement.n}">
  <header class="folio-head">
    <div class="folio-meta">
      <span class="folio-kind">{KIND_LABEL[passage.kind]}</span>
      <span class="folio-section">{passage.section}</span>
      <a
        class="folio-pdf"
        href={pdfHref(passage)}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open guideline PDF, <span class="nowrap">page {passage.page}</span>
      </a>
    </div>
    <button type="button" class="folio-close" onclick={onClose}>
      Close evidence
    </button>
  </header>

  {#if passage.grade !== null}
    <p class="folio-grade">{gradeText(passage.grade)}</p>
  {/if}

  {#if statement.superseded !== null}
    <div class="folio-superseded">
      <strong>Superseded {statement.superseded.date}</strong> by
      <a
        href={statement.superseded.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {statement.superseded.law}
      </a>.
    </div>
  {/if}

  <div class="folio-block">
    <h4 class="folio-label">Guideline passage (verbatim)</h4>
    <blockquote class="folio-source">
      <p class="folio-source-text">{passage.source}</p>
    </blockquote>
  </div>

  <div class="folio-block">
    <h4 class="folio-label">
      Controlled-language sentence
      {#if statement.form === 'sentence'}
        <span class="folio-form-note">(shown directly as KB sentence)</span>
      {/if}
    </h4>
    <p class="folio-ace">{statement.ace}</p>
  </div>

  <div class="folio-block">
    <h4 class="folio-label">Recorded Prolog run</h4>
    <dl class="run-grid">
      <div class="run-cell">
        <dt>Result</dt>
        <dd class:run-unproved={!statement.run.derived}>
          {statement.run.derived
            ? 'Derived'
            : 'Not derived — the recorded run did not prove this statement'}
        </dd>
      </div>
      <div class="run-cell">
        <dt>Clauses</dt>
        <dd class="run-num">{statement.run.clauses}</dd>
      </div>
      <div class="run-cell">
        <dt>Premises</dt>
        <dd class="run-num">{statement.run.premises}</dd>
      </div>
      <div class="run-cell">
        <dt>Run time</dt>
        <dd class="run-num">{statement.run.ms} ms</dd>
      </div>
      {#if statement.run.threshold}
        <div class="run-cell">
          <dt>Threshold</dt>
          <dd>Checked guideline threshold</dd>
        </div>
      {/if}
      {#if statement.run.example !== undefined}
        <div class="run-cell run-cell-wide">
          <dt>Example calculation</dt>
          <dd>
            Input <code class="run-code">{statement.run.example}</code> (example)
            {#if statement.run.computed !== undefined && statement.run.computed.length > 0}
              yielded <code class="run-code">{statement.run.computed.join(', ')}</code>
            {/if}
          </dd>
        </div>
      {/if}
    </dl>
  </div>
</section>

<style>
  .folio {
    margin: 0.35rem 0 0.75rem 0;
    padding: 0.9rem 1rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    border-left: 3px solid var(--action);
    min-width: 0;
  }

  .folio-head {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem 0.75rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
  }

  .folio-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.35rem 0.9rem;
    font-size: 0.8438rem;
    min-width: 0;
  }

  .folio-kind {
    font-weight: 700;
    color: var(--text);
  }

  .folio-section {
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  .folio-pdf {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .nowrap {
    white-space: nowrap;
  }

  .folio-pdf:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .folio-close {
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.25rem 0.65rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .folio-close:hover {
    border-color: var(--text);
  }

  .folio-close:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .folio-grade {
    margin: 0.55rem 0 0;
    font-size: 0.8438rem;
    font-weight: 600;
    color: var(--text);
  }

  .folio-superseded {
    margin: 0.65rem 0 0;
    padding: 0.5rem 0.7rem;
    background: var(--surface-raised);
    border-left: 3px solid var(--warn);
    font-size: 0.8438rem;
    color: var(--text);
  }

  .folio-superseded strong {
    color: var(--warn);
  }

  .folio-superseded a {
    color: var(--action);
    text-decoration: underline;
    text-underline-offset: 2px;
    overflow-wrap: anywhere;
  }

  .folio-block {
    margin-top: 0.8rem;
  }

  .folio-label {
    margin: 0 0 0.3rem;
    font-size: 0.8438rem;
    font-weight: 700;
    color: var(--text);
  }

  .folio-form-note {
    font-weight: 400;
    color: var(--text-muted);
  }

  .folio-source {
    margin: 0;
    padding: 0.6rem 0.85rem;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
  }

  .folio-source-text {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 0.9375rem;
    line-height: 1.58;
    color: var(--text);
    max-width: 66ch;
    overflow-wrap: break-word;
  }

  .folio-ace {
    margin: 0;
    padding: 0.55rem 0.75rem;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    font-family: var(--font-code);
    font-size: 0.8125rem;
    line-height: 1.5;
    color: var(--text);
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .run-grid {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.25rem;
    padding: 0.55rem 0.75rem;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
  }

  .run-cell {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }

  .run-cell-wide {
    flex-basis: 100%;
    padding-top: 0.35rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 30%, transparent);
  }

  .run-cell dt {
    font-size: 0.7813rem;
    color: var(--text-muted);
  }

  .run-cell dd {
    margin: 0;
    font-size: 0.875rem;
    color: var(--text);
    font-weight: 500;
  }

  .run-num {
    font-family: var(--font-code);
    font-variant-numeric: tabular-nums;
  }

  .run-unproved {
    color: var(--warn);
    font-weight: 700;
  }

  .run-code {
    font-family: var(--font-code);
    font-size: 0.8125rem;
    padding: 0.05rem 0.3rem;
    background: var(--surface-sunken);
  }

  @media (max-width: 40rem) {
    .folio {
      padding: 0.65rem;
    }

    .folio-source {
      padding: 0.5rem 0.65rem;
    }

    .folio-source-text {
      font-size: 0.875rem;
      line-height: 1.5;
    }
  }
</style>
