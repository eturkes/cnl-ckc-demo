<script lang="ts">
  import {
    KIND_LABEL,
    gradeText,
    pdfHref,
    type Catalog,
    type Question,
  } from '../../shared/data.js';
  import { formatComputed, strengthInfo } from './trail.js';

  interface Props {
    catalog: Catalog;
    question: Question;
    passageId: string;
    sentenceN: number;
    onClose: () => void;
  }

  let { catalog, question, passageId, sentenceN, onClose }: Props = $props();

  const passage = $derived(catalog.passages[passageId]);
  const statement = $derived(passage?.statements.find((s) => s.n === sentenceN));
  const belongsToQuestion = $derived(question.passages.includes(passageId));
  const strength = $derived(statement !== undefined ? strengthInfo(statement) : null);
</script>

<aside class="evidence-column" aria-label="Statement evidence">
  <div class="evidence-head">
    <div class="evidence-title-block">
      <h2 class="evidence-heading">Evidence</h2>
      {#if passage !== undefined && statement !== undefined}
        <p class="evidence-sub">Sentence {statement.n} of <code>{passage.id}</code></p>
      {/if}
    </div>
    <button type="button" class="close-btn" onclick={onClose}>Close evidence</button>
  </div>

  {#if passage === undefined || statement === undefined}
    <div class="evidence-body">
      <p class="missing-notice">
        No statement matches <code>{passageId}:{sentenceN}</code> in the recorded catalog.
      </p>
      <button type="button" class="action-link" onclick={onClose}>Return to answer</button>
    </div>
  {:else}
    <div class="evidence-body">
      {#if !belongsToQuestion}
        <p class="warn-note">
          This passage is in the knowledge base, though it is not linked directly to this question.
        </p>
      {/if}

      <section class="ev-section" aria-label="Selected statement">
        <div class="tag-row">
          {#if strength !== null}
            <span class="tag" class:tag-warn={strength.isNegative}>{strength.label}</span>
          {/if}
          {#if statement.role === 'example'}
            <span class="tag">Example list</span>
          {/if}
          {#if statement.form === 'sentence'}
            <span class="tag">KB sentence</span>
          {/if}
          {#if !statement.run.derived}
            <span class="tag tag-warn">Not derived</span>
          {/if}
        </div>

        {#if statement.superseded !== null}
          <div class="superseded-box">
            <p class="superseded-heading">No longer applies (superseded by law)</p>
            <p class="stmt-text"><del>{statement.text}</del></p>
            <p class="superseded-law">
              Superseded {statement.superseded.date} by
              <a
                href={statement.superseded.url}
                target="_blank"
                rel="noopener noreferrer"
              >{statement.superseded.law}</a>.
            </p>
          </div>
        {:else}
          <p class="stmt-text">{statement.text}</p>
        {/if}

        {#if statement.form === 'sentence'}
          <p class="plain-note">
            Shown using the knowledge base's own controlled-language sentence (hyphens removed)
            because no rendered English phrasing exists for this form.
          </p>
        {/if}

        {#if statement.run.example !== undefined && statement.run.computed !== undefined}
          <div class="calc-box">
            <p class="calc-line">
              <strong>Example calculation:</strong> input <code>{statement.run.example}</code>
              (example amount) gave <code>{formatComputed(statement.run.computed)}</code>.
            </p>
          </div>
        {/if}
      </section>

      <section class="ev-section" aria-label="Recorded Prolog run">
        <h3 class="section-heading">Recorded Prolog run</h3>
        {#if !statement.run.derived}
          <p class="warn-note">
            The recorded Prolog run did not prove this statement.{statement.superseded !== null
              ? ' Superseded statements are excluded from derivation.'
              : ''}
          </p>
        {/if}

        <dl class="run-strip">
          <div class="run-cell">
            <dt>Status</dt>
            <dd class:is-warn-text={!statement.run.derived}>
              {statement.run.derived ? 'Derived' : 'Not derived'}
            </dd>
          </div>
          <div class="run-cell">
            <dt>Clauses</dt>
            <dd><code>{statement.run.clauses}</code></dd>
          </div>
          <div class="run-cell">
            <dt>Premises</dt>
            <dd><code>{statement.run.premises}</code></dd>
          </div>
          <div class="run-cell">
            <dt>Time</dt>
            <dd><code>{statement.run.ms} ms</code></dd>
          </div>
        </dl>

        <p class="run-foot">
          Recorded {catalog.recorded.date} using {catalog.recorded.engine}.{statement.run.threshold
            ? ' Threshold condition evaluated.'
            : ''}
        </p>
      </section>

      <section class="ev-section" aria-label="Guideline passage verbatim">
        <h3 class="section-heading">Guideline passage (verbatim)</h3>
        <div class="passage-meta-grid">
          <div class="meta-chip">
            <span class="meta-k">Kind</span>
            <span class="meta-v">{KIND_LABEL[passage.kind]}</span>
          </div>
          {#if passage.grade !== null}
            <div class="meta-chip">
              <span class="meta-k">Grade</span>
              <span class="meta-v">{gradeText(passage.grade)}</span>
            </div>
          {/if}
          <div class="meta-chip meta-wide">
            <span class="meta-k">Section</span>
            <span class="meta-v">
              {passage.section}
              <a class="pdf-inline" href={pdfHref(passage)} target="_blank" rel="noopener noreferrer">
                Open PDF page {passage.page}
              </a>
            </span>
          </div>
        </div>

        <blockquote class="verbatim-quote">{passage.source}</blockquote>
      </section>

      <section class="ev-section" aria-label="Controlled-language sentence">
        <h3 class="section-heading">Controlled-language sentence</h3>
        <pre class="ace-block"><code>{statement.ace}</code></pre>

        {#if statement.readings.length > 0}
          <div class="readings-wrap">
            <h4 class="sub-heading">Derived relations</h4>
            <ul class="readings-list">
              {#each statement.readings as item, idx (idx)}
                <li>
                  {#if item.from.length > 0}
                    <span class="reading-part">From {item.from.join(', ')}:</span>
                  {/if}
                  <strong class="reading-verb">{item.reading}</strong>
                  {#if item.to !== null}
                    <span class="reading-part">{item.to}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </section>
    </div>
  {/if}
</aside>

<style>
  .evidence-column {
    display: flex;
    flex-direction: column;
    min-width: 0;
    background: var(--surface-sunken);
    border-left: 1px solid var(--border);
  }

  .evidence-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1.2rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    background: var(--surface-sunken);
    position: sticky;
    top: 0;
    z-index: 2;
  }

  .evidence-title-block {
    min-width: 0;
  }

  .evidence-heading {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.25;
    color: var(--text);
  }

  .evidence-sub {
    margin: 0.1rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .close-btn,
  .action-link {
    flex: 0 0 auto;
    min-height: 2.15rem;
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.84375rem;
    font-weight: 600;
    cursor: pointer;
  }

  .close-btn:hover,
  .action-link:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .close-btn:focus-visible,
  .action-link:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .evidence-body {
    padding: 0.95rem 1.2rem 2.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .ev-section {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding-bottom: 0.95rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
    min-width: 0;
  }

  .ev-section:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .section-heading {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text);
  }

  .sub-heading {
    margin: 0.25rem 0 0.2rem;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .tag-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tag {
    display: inline-block;
    padding: 0.08rem 0.42rem;
    border: 1px solid var(--border);
    border-radius: 0.15rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.78125rem;
    font-weight: 600;
    line-height: 1.35;
  }

  .tag-warn {
    border-color: var(--warn);
    color: var(--warn);
  }

  .stmt-text {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.5;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .superseded-box {
    border-left: 3px solid var(--warn);
    padding: 0.55rem 0.8rem;
    background: var(--surface-raised);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .superseded-heading {
    margin: 0;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--warn);
  }

  .superseded-law {
    margin: 0;
    font-size: 0.84375rem;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .calc-box {
    border-left: 3px solid var(--action);
    padding: 0.45rem 0.75rem;
    background: var(--surface-raised);
  }

  .calc-line {
    margin: 0;
    font-size: 0.84375rem;
    color: var(--text);
  }

  .run-strip {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    background: var(--surface-raised);
  }

  .run-cell {
    padding: 0.45rem 0.6rem;
    border-right: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }

  .run-cell:last-child {
    border-right: none;
  }

  .run-cell dt {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .run-cell dd {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .is-warn-text {
    color: var(--warn);
  }

  .run-foot {
    margin: 0;
    font-size: 0.8rem;
    line-height: 1.45;
    color: var(--text-muted);
  }

  .plain-note {
    margin: 0;
    font-size: 0.84375rem;
    line-height: 1.48;
    color: var(--text-muted);
  }

  .warn-note,
  .missing-notice {
    margin: 0;
    font-size: 0.84375rem;
    line-height: 1.48;
    color: var(--warn);
    font-weight: 600;
  }

  .passage-meta-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.4rem 0.8rem;
    font-size: 0.84375rem;
  }

  .meta-chip {
    display: flex;
    flex-direction: column;
    gap: 0.05rem;
    min-width: 0;
  }

  .meta-wide {
    grid-column: 1 / -1;
  }

  .meta-k {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .meta-v {
    color: var(--text);
    overflow-wrap: anywhere;
    line-height: 1.4;
  }

  .pdf-inline {
    margin-left: 0.5rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .verbatim-quote {
    margin: 0.25rem 0 0;
    padding: 0.75rem 0.9rem;
    border-left: 3px solid var(--border);
    background: var(--surface-raised);
    font-family: var(--font-prose);
    font-size: 0.9rem;
    line-height: 1.56;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .ace-block {
    margin: 0;
    padding: 0.65rem 0.8rem;
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    background: var(--surface-raised);
    font-family: var(--font-code);
    font-size: 0.78125rem;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--text);
  }

  code {
    font-family: var(--font-code);
    font-size: 0.86em;
  }

  .readings-wrap {
    margin-top: 0.15rem;
  }

  .readings-list {
    margin: 0;
    padding-left: 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    font-size: 0.84375rem;
    color: var(--text);
  }

  .reading-part {
    color: var(--text-muted);
  }

  .reading-verb {
    font-weight: 600;
    color: var(--text);
  }

  a {
    color: var(--action);
    text-underline-offset: 2px;
  }

  @media (max-width: 899px) {
    .evidence-column {
      border-left: none;
    }

    .evidence-head {
      position: static;
      padding: 0.8rem 0.9rem 0.7rem;
    }

    /* Top sticky bar already displays "Back to answer" on phone; avoid duplicate close button. */
    .close-btn {
      display: none;
    }

    .evidence-body {
      padding: 0.85rem 0.9rem 2rem;
    }

    .run-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .run-cell:nth-child(2) {
      border-right: none;
    }

    .run-cell:nth-child(1),
    .run-cell:nth-child(2) {
      border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    }

    .passage-meta-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .pdf-inline {
      display: inline-block;
      margin-left: 0;
      margin-top: 0.15rem;
    }
  }
</style>
