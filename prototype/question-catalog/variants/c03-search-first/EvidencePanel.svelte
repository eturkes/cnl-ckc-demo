<script lang="ts">
  import {
    KIND_LABEL,
    gradeText,
    pdfHref,
    type Passage,
    type Statement,
  } from '../../shared/data.js';
  import { formatCalculation, strengthLabel } from './helpers.js';

  interface Props {
    passage: Passage;
    statement: Statement;
    inline?: boolean;
    onClose: () => void;
  }

  let { passage, statement, inline = false, onClose }: Props = $props();

  const label = $derived(strengthLabel(statement));
  const calc = $derived(formatCalculation(statement));
</script>

<section
  class="evidence-panel"
  class:is-inline={inline}
  aria-label={`Evidence for sentence ${String(statement.n)} of ${passage.section}`}
>
  <div class="ev-head">
    <div class="ev-head-row">
      <h2 class="ev-title">Evidence</h2>
      <button type="button" class="ev-close" onclick={onClose}>Close evidence</button>
    </div>
    <p class="ev-sub">Sentence {statement.n} in {passage.section}</p>
  </div>

  {#if statement.superseded}
    <div class="ev-superseded" role="note">
      <h3 class="ev-superseded-title">No longer applies</h3>
      <p class="ev-superseded-meta">
        Superseded {statement.superseded.date} by
        <a href={statement.superseded.url} target="_blank" rel="noopener">
          {statement.superseded.law}
        </a>
      </p>
    </div>
  {/if}

  <div class="ev-block">
    <h3 class="ev-section-title">Derived statement</h3>
    <div class="ev-tags">
      <span class="ev-tag" class:is-warn={statement.negative}>{label}</span>
      {#if statement.form === 'sentence'}
        <span class="ev-tag">KB sentence</span>
      {/if}
      {#if !statement.run.derived}
        <span class="ev-tag is-warn">Not proven in this run</span>
      {/if}
    </div>
    <p class="ev-statement" class:is-struck={statement.superseded !== null}>
      {#if statement.superseded}
        <s>{statement.text}</s>
      {:else}
        {statement.text}
      {/if}
    </p>
    {#if calc}
      <p class="ev-calc">{calc}</p>
    {/if}
  </div>

  <div class="ev-block">
    <h3 class="ev-section-title">Recorded Prolog run</h3>
    {#if !statement.run.derived}
      <p class="ev-unproven">
        This recorded Prolog run did not prove this statement.
      </p>
    {/if}
    <dl class="ev-run-grid">
      <div class="ev-run-row">
        <dt>Result</dt>
        <dd>{statement.run.derived ? 'Derived' : 'Not proven'}</dd>
      </div>
      <div class="ev-run-row">
        <dt>Clauses</dt>
        <dd class="mono">{statement.run.clauses}</dd>
      </div>
      <div class="ev-run-row">
        <dt>Premises</dt>
        <dd class="mono">{statement.run.premises}</dd>
      </div>
      <div class="ev-run-row">
        <dt>Time</dt>
        <dd class="mono">{statement.run.ms} ms</dd>
      </div>
      {#if statement.run.threshold}
        <div class="ev-run-row ev-run-wide">
          <dt>Threshold</dt>
          <dd>Uses a guideline dosage threshold condition</dd>
        </div>
      {/if}
      {#if statement.run.example !== undefined}
        <div class="ev-run-row ev-run-wide">
          <dt>Example input</dt>
          <dd class="mono">{statement.run.example} (example amount)</dd>
        </div>
      {/if}
      {#if statement.run.computed && statement.run.computed.length > 0}
        <div class="ev-run-row ev-run-wide">
          <dt>Computed output</dt>
          <dd class="mono">{statement.run.computed.join(', ')}</dd>
        </div>
      {/if}
    </dl>
  </div>

  <div class="ev-block">
    <h3 class="ev-section-title">Controlled-language sentence</h3>
    <p class="ev-ace">{statement.ace}</p>
  </div>

  <div class="ev-block">
    <h3 class="ev-section-title">Guideline passage (verbatim)</h3>
    <div class="ev-source-meta">
      <span class="ev-kind" data-kind={passage.kind}>{KIND_LABEL[passage.kind]}</span>
      {#if passage.grade}
        <span class="ev-grade">{gradeText(passage.grade)}</span>
      {/if}
      <span class="ev-section-name">{passage.section}</span>
      <a class="ev-pdf-link" href={pdfHref(passage)} target="_blank" rel="noopener">
        Page {passage.page} (open guideline PDF)
      </a>
    </div>
    <blockquote class="ev-prose">{passage.source}</blockquote>
  </div>

  {#if statement.readings.length > 0}
    <div class="ev-block">
      <h3 class="ev-section-title">Structured readings</h3>
      <ul class="ev-readings">
        {#each statement.readings as r, idx (idx)}
          <li class="ev-reading-item">
            {#if r.from.length > 0}
              <span class="ev-r-label">Given</span>
              <span class="ev-r-val">{r.from.join(', ')}</span>
            {/if}
            <span class="ev-r-label">Action</span>
            <span class="ev-r-val ev-r-verb">{r.reading}</span>
            {#if r.to}
              <span class="ev-r-label">Target</span>
              <span class="ev-r-val">{r.to}</span>
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</section>

<style>
  .evidence-panel {
    background: var(--surface-raised);
    border: 1px solid var(--border);
    padding: 0.95rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    min-width: 0;
  }

  .evidence-panel.is-inline {
    margin-top: 0.5rem;
    border-left: 3px solid var(--action);
    background: var(--surface-raised);
  }

  .ev-head {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .ev-head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .ev-title {
    margin: 0;
    font-size: 1.02rem;
    font-weight: 700;
    line-height: 1.25;
  }

  .ev-sub {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  .ev-close {
    flex-shrink: 0;
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.28rem 0.6rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    line-height: 1.25;
  }

  .ev-close:hover {
    background: var(--surface);
    border-color: var(--text);
  }

  .ev-close:focus-visible,
  .ev-pdf-link:focus-visible,
  .ev-superseded-meta a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .ev-superseded {
    background: var(--surface-sunken);
    border-left: 3px solid var(--warn);
    padding: 0.55rem 0.7rem;
  }

  .ev-superseded-title {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--warn);
  }

  .ev-superseded-meta {
    margin: 0.2rem 0 0;
    font-size: 0.8125rem;
    line-height: 1.45;
  }

  .ev-superseded-meta a {
    color: var(--action);
    text-underline-offset: 2px;
    overflow-wrap: anywhere;
  }

  .ev-block {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    min-width: 0;
  }

  .ev-section-title {
    margin: 0;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .ev-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .ev-tag {
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.1rem 0.42rem;
    border: 1px solid var(--border);
    background: var(--surface-sunken);
    color: var(--text);
    line-height: 1.25;
  }

  .ev-tag.is-warn {
    border-color: var(--warn);
    color: var(--warn);
    background: var(--surface-raised);
  }

  .ev-statement {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.48;
    overflow-wrap: break-word;
  }

  .ev-statement.is-struck {
    color: var(--text-muted);
  }

  .ev-calc {
    margin: 0.1rem 0 0;
    font-family: var(--font-code);
    font-size: 0.8125rem;
    padding: 0.3rem 0.5rem;
    background: var(--surface-sunken);
    border-left: 2px solid var(--action);
  }

  .ev-unproven {
    margin: 0;
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--warn);
  }

  .ev-run-grid {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.45rem 0.55rem;
    background: var(--surface-sunken);
    padding: 0.55rem 0.65rem;
  }

  .ev-run-row {
    display: flex;
    flex-direction: column;
    gap: 0.08rem;
    min-width: 0;
  }

  .ev-run-wide {
    grid-column: 1 / -1;
  }

  .ev-run-row dt {
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .ev-run-row dd {
    margin: 0;
    font-size: 0.84rem;
    font-weight: 600;
    overflow-wrap: break-word;
  }

  .mono {
    font-family: var(--font-code);
    font-size: 0.8rem;
  }

  .ev-ace {
    margin: 0;
    padding: 0.55rem 0.65rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
    font-family: var(--font-code);
    font-size: 0.79rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .ev-source-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.65rem;
    row-gap: 0.2rem;
    font-size: 0.8125rem;
  }

  .ev-kind {
    font-weight: 700;
    color: var(--text);
  }

  .ev-kind[data-kind='recommendation'] {
    color: var(--action);
  }

  .ev-grade {
    font-weight: 600;
    color: var(--text);
  }

  .ev-section-name {
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  .ev-pdf-link {
    color: var(--action);
    font-weight: 600;
    text-underline-offset: 2px;
  }

  .ev-prose {
    margin: 0.15rem 0 0;
    padding: 0.55rem 0.7rem;
    background: var(--surface-sunken);
    border-left: 2px solid var(--border);
    font-family: var(--font-prose);
    font-size: 0.89rem;
    line-height: 1.55;
    overflow-wrap: break-word;
  }

  .ev-readings {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .ev-reading-item {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.45rem;
    font-size: 0.8125rem;
    padding: 0.4rem 0.55rem;
    background: var(--surface-sunken);
  }

  .ev-r-label {
    color: var(--text-muted);
    font-weight: 600;
  }

  .ev-r-val {
    color: var(--text);
    overflow-wrap: break-word;
  }

  .ev-r-verb {
    font-weight: 700;
  }

  @media (max-width: 420px) {
    .ev-run-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
