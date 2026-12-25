<script lang="ts">
  import { gradeText, KIND_LABEL, pdfHref, type Catalog } from '../../shared/data.js';
  import { formatCalculation, strengthLabel, type LookupEntry } from './model.js';

  interface Props {
    catalog: Catalog;
    entry: LookupEntry | null;
    missingRef: string | null;
    onClose: () => void;
  }

  let { catalog, entry, missingRef, onClose }: Props = $props();

  const uid = $props.id();
  let closeBtn = $state<HTMLButtonElement | undefined>(undefined);

  const calc = $derived(entry !== null ? formatCalculation(entry.statement) : null);

  export const focusClose = (): void => {
    closeBtn?.focus();
  };
</script>

<aside class="evidence-pane" aria-labelledby="{uid}-heading">
  <header class="evidence-header">
    <div class="evidence-title-block">
      <h2 id="{uid}-heading">
        {#if entry !== null}
          {entry.label} evidence
        {:else}
          Evidence unavailable
        {/if}
      </h2>
      {#if entry !== null}
        <code class="stmt-id">{entry.passage.id}:{entry.statement.n}</code>
      {/if}
    </div>
    <button type="button" class="close-btn" bind:this={closeBtn} onclick={onClose}>
      Close evidence
    </button>
  </header>

  <div class="evidence-body">
    {#if entry === null}
      <div class="missing-box">
        <p>Statement <code>{missingRef ?? 'unknown'}</code> was not found in this answer.</p>
        <p>Close this panel and select any numbered statement to inspect its passage and run.</p>
      </div>
    {:else}
      {@const { passage, statement } = entry}

      {#if statement.superseded !== null}
        <section class="superseded-banner" aria-label="Supersession notice">
          <h3>No longer applies</h3>
          <p>
            <strong>Superseded {statement.superseded.date}:</strong>
            <a href={statement.superseded.url} target="_blank" rel="noopener noreferrer">
              {statement.superseded.law}
            </a>
          </p>
        </section>
      {/if}

      <section class="ev-section" aria-labelledby="{uid}-source-h">
        <h3 id="{uid}-source-h">Guideline passage (verbatim)</h3>

        <dl class="meta-dl">
          <div class="meta-row">
            <dt>Document kind</dt>
            <dd>{KIND_LABEL[passage.kind]}</dd>
          </div>
          {#if passage.grade !== null}
            <div class="meta-row">
              <dt>Grade</dt>
              <dd>{gradeText(passage.grade)}</dd>
            </div>
          {/if}
          <div class="meta-row">
            <dt>Section</dt>
            <dd>{passage.section}</dd>
          </div>
          <div class="meta-row">
            <dt>Guideline PDF</dt>
            <dd>
              <a href={pdfHref(passage)} target="_blank" rel="noopener noreferrer">
                Page {passage.page} (open PDF)
              </a>
            </dd>
          </div>
        </dl>

        <blockquote class="cdc-quote">{passage.source}</blockquote>
      </section>

      <section class="ev-section" aria-labelledby="{uid}-ace-h">
        <h3 id="{uid}-ace-h">Controlled English (ACE)</h3>
        <code class="ace-block">{statement.ace}</code>
      </section>

      <section class="ev-section" aria-labelledby="{uid}-run-h">
        <h3 id="{uid}-run-h">Recorded Prolog run</h3>
        <dl class="meta-dl">
          <div class="meta-row">
            <dt>Derivation</dt>
            <dd class:warn-ink={!statement.run.derived}>
              {statement.run.derived ? 'Proved in recorded run' : 'Not proved by this run'}
            </dd>
          </div>
          <div class="meta-row">
            <dt>Clauses</dt>
            <dd class="num-val">{statement.run.clauses}</dd>
          </div>
          <div class="meta-row">
            <dt>Premises</dt>
            <dd class="num-val">{statement.run.premises}</dd>
          </div>
          <div class="meta-row">
            <dt>Duration</dt>
            <dd class="num-val">{statement.run.ms} ms</dd>
          </div>
          {#if statement.run.threshold}
            <div class="meta-row">
              <dt>Threshold rule</dt>
              <dd>Yes</dd>
            </div>
          {/if}
          {#if calc !== null}
            <div class="meta-row">
              <dt>Example calculation</dt>
              <dd class="num-val">{calc}</dd>
            </div>
          {/if}
          <div class="meta-row">
            <dt>Recorded</dt>
            <dd>{catalog.recorded.date}, {catalog.recorded.engine}</dd>
          </div>
        </dl>
      </section>

      <section class="ev-section" aria-labelledby="{uid}-stmt-h">
        <h3 id="{uid}-stmt-h">Statement details and readings</h3>

        <dl class="meta-dl">
          <div class="meta-row">
            <dt>Strength</dt>
            <dd class:warn-ink={statement.negative}>{strengthLabel(statement)}</dd>
          </div>
          <div class="meta-row">
            <dt>Wording source</dt>
            <dd>
              {statement.form === 'sentence'
                ? 'KB sentence (knowledge base wording)'
                : 'Rendered English'}
            </dd>
          </div>
          {#if statement.role === 'example'}
            <div class="meta-row">
              <dt>Role</dt>
              <dd>Example list (not clinical advice)</dd>
            </div>
          {:else if statement.role === 'exclusion'}
            <div class="meta-row">
              <dt>Role</dt>
              <dd class="warn-ink">Scope exclusion</dd>
            </div>
          {/if}
        </dl>

        <div class="stmt-preview">
          {#if statement.superseded !== null}
            <del class="preview-del">{statement.text}</del>
          {:else}
            <p class="preview-text">{statement.text}</p>
          {/if}
        </div>

        {#if statement.readings.length > 0}
          <div class="readings-wrap">
            <h4>Extracted readings</h4>
            <ul class="readings-list">
              {#each statement.readings as r, i (i)}
                <li>
                  {#if r.from.length > 0}
                    <span class="r-from">{r.from.join(', ')}</span>
                  {/if}
                  <strong class="r-verb">{r.reading}</strong>
                  {#if r.to !== null}
                    <span class="r-to">{r.to}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </section>
    {/if}
  </div>
</aside>

<style>
  .evidence-pane {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    background: var(--surface-raised);
    color: var(--text);
  }

  .evidence-header {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 0.72rem 0.9rem 0.62rem;
    background: var(--surface-sunken);
    border-top: 3px solid var(--action);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .evidence-title-block {
    min-width: 0;
  }

  .evidence-header h2 {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.25;
    color: var(--text);
  }

  .stmt-id {
    display: block;
    margin-top: 0.16rem;
    color: var(--text-muted);
    font-family: var(--font-code);
    font-size: 0.73rem;
    overflow-wrap: anywhere;
  }

  .close-btn {
    flex-shrink: 0;
    padding: 0.28rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }

  .close-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .evidence-body {
    padding: 0.72rem 0.9rem 1.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .missing-box {
    padding: 0.75rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
    font-size: 0.84rem;
  }

  .missing-box p {
    margin: 0 0 0.45rem;
  }

  .missing-box p:last-child {
    margin-bottom: 0;
  }

  .superseded-banner {
    padding: 0.6rem 0.75rem;
    border-left: 3px solid var(--warn);
    background: var(--surface-sunken);
  }

  .superseded-banner h3 {
    margin: 0 0 0.2rem;
    color: var(--warn);
    font-size: 0.86rem;
    font-weight: 700;
  }

  .superseded-banner p {
    margin: 0;
    font-size: 0.8rem;
    line-height: 1.42;
  }

  .superseded-banner a {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    overflow-wrap: anywhere;
  }

  .ev-section {
    padding-top: 0.72rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .ev-section:first-child {
    padding-top: 0;
    border-top: 0;
  }

  .ev-section h3 {
    margin: 0 0 0.4rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text);
  }

  .meta-dl {
    margin: 0;
    display: grid;
    gap: 0.24rem;
  }

  .meta-row {
    display: grid;
    grid-template-columns: 6.8rem minmax(0, 1fr);
    gap: 0.45rem;
    align-items: baseline;
    font-size: 0.78rem;
    line-height: 1.36;
  }

  .meta-row dt {
    color: var(--text-muted);
    font-weight: 600;
  }

  .meta-row dd {
    margin: 0;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .meta-row a {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
  }

  .num-val {
    font-variant-numeric: tabular-nums;
  }

  .meta-row dd.warn-ink,
  .warn-ink {
    color: var(--warn);
    font-weight: 700;
  }

  .cdc-quote {
    margin: 0.55rem 0 0;
    padding: 0.55rem 0.7rem;
    border-left: 3px solid var(--action);
    background: var(--surface-sunken);
    font-family: var(--font-prose);
    font-size: 0.855rem;
    line-height: 1.5;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .stmt-preview {
    margin-top: 0.6rem;
    padding: 0.55rem 0.7rem;
    background: var(--surface-sunken);
    font-size: 0.84rem;
    line-height: 1.46;
  }

  .preview-text {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .preview-del {
    color: var(--text-muted);
    text-decoration: line-through;
    overflow-wrap: anywhere;
  }

  .readings-wrap {
    margin-top: 0.65rem;
  }

  .readings-wrap h4 {
    margin: 0 0 0.35rem;
    color: var(--text-muted);
    font-size: 0.78rem;
    font-weight: 700;
  }

  .readings-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.3rem;
  }

  .readings-list li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.35rem;
    padding: 0.32rem 0.5rem;
    border: 1px solid color-mix(in srgb, var(--border) 36%, transparent);
    font-size: 0.78rem;
    line-height: 1.35;
  }

  .r-from {
    color: var(--text-muted);
  }

  .r-verb {
    color: var(--text);
    font-weight: 700;
  }

  .r-to {
    color: var(--text);
  }

  .ace-block {
    display: block;
    padding: 0.65rem 0.75rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    font-family: var(--font-code);
    font-size: 0.79rem;
    line-height: 1.5;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 24rem) {
    .meta-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.1rem;
    }
  }
</style>
