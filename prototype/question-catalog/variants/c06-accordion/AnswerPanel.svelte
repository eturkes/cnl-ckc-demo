<script lang="ts">
  import {
    KIND_LABEL,
    recordedNote,
    type Catalog,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import EvidenceFolio from './EvidenceFolio.svelte';
  import PassageBlock from './PassageBlock.svelte';
  import {
    hasSentenceForm,
    splitPassages,
    statementDomId,
    supersededStatements,
  } from './helpers.js';

  interface Props {
    catalog: Catalog;
    question: Question;
    topicTitle: string;
    isFocused: boolean;
    showRest: boolean;
    selected: { passage: string; n: number } | null;
    onToggleRest: () => void;
    onToggleEvidence: (passageId: string, n: number) => void;
    onCloseEvidence: () => void;
    onCloseAnswer: () => void;
    onBackToList: () => void;
    onOpenRelated: (relatedId: string) => void;
  }

  let {
    catalog,
    question,
    topicTitle,
    isFocused,
    showRest,
    selected,
    onToggleRest,
    onToggleEvidence,
    onCloseEvidence,
    onCloseAnswer,
    onBackToList,
    onOpenRelated,
  }: Props = $props();

  const split = $derived(splitPassages(catalog, question));
  const visibleActive = $derived(showRest ? [...split.lead, ...split.rest] : split.lead);
  const totalActive = $derived(split.lead.length + split.rest.length);
  const showSentenceNote = $derived(
    hasSentenceForm(visibleActive, false) || hasSentenceForm(split.superseded, true)
  );
  const previewExclusions = $derived(catalog.exclusions.slice(0, 2));
  const relatedQuestions = $derived(
    question.related
      .map((id) => catalog.questions.find((item) => item.id === id))
      .filter((item): item is Question => item !== undefined)
  );

  const isSelected = (passageId: string, s: Statement): boolean =>
    selected !== null && selected.passage === passageId && selected.n === s.n;
</script>

<div
  id="panel-{question.id}"
  class="answer-sheet"
  role="region"
  aria-labelledby="btn-{question.id}"
>
  <div class="answer-bar">
    <div class="answer-bar-actions">
      {#if isFocused}
        <button type="button" class="back-btn" onclick={onBackToList}>
          Back to list
        </button>
      {/if}
      <span class="answer-meta-inline">
        <span class="answer-topic">{topicTitle}</span>
        <span class="answer-coverage">
          {#if split.rest.length === 0 || showRest}
            All {totalActive} {totalActive === 1 ? 'passage' : 'passages'}
          {:else}
            {split.lead.length} of {totalActive} {split.superseded.length > 0 ? 'current passages' : 'passages'}
          {/if}
          {#if split.superseded.length > 0}
            ({split.superseded.length} superseded)
          {/if}
        </span>
      </span>
    </div>
    <button type="button" class="close-btn" onclick={onCloseAnswer}>
      Close
    </button>
  </div>

  <div class="provenance-strip">
    <p class="recorded-note">{recordedNote(catalog)}</p>
    {#if showSentenceNote}
      <p class="kb-sentence-note">
        Items marked <strong>KB sentence</strong> show the knowledge base's own controlled English directly.
      </p>
    {/if}
    <details class="exclusions">
      <summary class="exclusions-summary">
        <span class="exclusions-lead">Recommendations do not apply when:</span>
        {previewExclusions.map((e) => e.condition).join('; ')}
        <span class="exclusions-more">
          All {catalog.exclusions.length} conditions
        </span>
      </summary>
      <ul class="exclusions-list">
        {#each catalog.exclusions as ex (ex.condition)}
          <li>{ex.condition}</li>
        {/each}
      </ul>
    </details>
  </div>

  {#if split.superseded.length > 0}
    <section class="superseded-band" aria-label="No longer applies">
      <h4 class="superseded-head">No longer applies</h4>
      {#each split.superseded as passage (passage.id)}
        {@const items = supersededStatements(passage)}
        {@const lawInfo = items[0]?.superseded ?? null}
        <div class="superseded-passage">
          <div class="superseded-meta">
            <span class="superseded-kind">{KIND_LABEL[passage.kind]}</span>
            <span class="superseded-section">{passage.section}</span>
            <span class="superseded-page">Page {passage.page}</span>
          </div>
          {#if lawInfo !== null}
            <p class="superseded-law">
              <strong>Superseded {lawInfo.date}</strong> by
              <a href={lawInfo.url} target="_blank" rel="noopener noreferrer">
                {lawInfo.law}
              </a>. <strong class="unproved-inline">The recorded Prolog run did not prove these statements.</strong>
            </p>
          {/if}
          <ul class="superseded-list">
            {#each items as s (s.n)}
              {@const open = isSelected(passage.id, s)}
              <li
                class="superseded-item"
                class:is-selected={open}
                id={statementDomId(question.id, passage.id, s.n)}
              >
                <button
                  type="button"
                  class="superseded-btn"
                  aria-expanded={open}
                  onclick={() => onToggleEvidence(passage.id, s.n)}
                >
                  <span class="superseded-text">
                    <del>{s.text}</del>
                    <span class="superseded-tag">Not derived</span>
                  </span>
                  <span class="ev-cue">{open ? 'Hide evidence' : 'Evidence'}</span>
                </button>
                {#if open}
                  <EvidenceFolio {passage} statement={s} onClose={onCloseEvidence} />
                {/if}
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    </section>
  {/if}

  <div class="passages-stack">
    {#each split.lead as passage (passage.id)}
      <PassageBlock
        questionId={question.id}
        {passage}
        {selected}
        {onToggleEvidence}
        {onCloseEvidence}
      />
    {/each}

    {#if split.rest.length > 0 && showRest}
      <div class="rest-divider" aria-label="Additional passages">
        <span>Additional passages ({split.rest.length})</span>
      </div>
      {#each split.rest as passage (passage.id)}
        <PassageBlock
          questionId={question.id}
          {passage}
          {selected}
          {onToggleEvidence}
          {onCloseEvidence}
        />
      {/each}
    {/if}
  </div>

  {#if split.rest.length > 0}
    <div class="rest-control-wrap">
      <button
        type="button"
        class="rest-toggle"
        aria-expanded={showRest}
        onclick={onToggleRest}
      >
        {#if showRest}
          <span class="rest-toggle-main">Show fewer passages</span>
          <span class="rest-toggle-sub">
            Keep the first {split.lead.length} {split.lead.length === 1 ? 'passage' : 'passages'} open
          </span>
        {:else}
          <span class="rest-toggle-main">
            Show {split.rest.length} more {split.rest.length === 1 ? 'passage' : 'passages'}
            ({split.restStmtCount} {split.restStmtCount === 1 ? 'statement' : 'statements'})
          </span>
          <span class="rest-toggle-sub">{split.restKindsSummary}</span>
        {/if}
      </button>
    </div>
  {/if}

  {#if relatedQuestions.length > 0}
    <footer class="related-bar">
      <span class="related-label">Compare with related questions:</span>
      <div class="related-links">
        {#each relatedQuestions as rel (rel.id)}
          <button
            type="button"
            class="related-btn"
            onclick={() => onOpenRelated(rel.id)}
          >
            {rel.text}
          </button>
        {/each}
      </div>
    </footer>
  {/if}
</div>

<style>
  .answer-sheet {
    padding: 0 1.15rem 1.05rem;
    min-width: 0;
  }

  .answer-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem 0.75rem;
    padding: 0.38rem 0;
    border-top: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
  }

  .answer-bar-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.75rem;
    font-size: 0.8125rem;
    min-width: 0;
  }

  .answer-meta-inline {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 0.65rem;
  }

  .back-btn {
    background: var(--action);
    color: var(--action-text);
    border: 1px solid var(--action);
    padding: 0.18rem 0.6rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .back-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .answer-topic {
    font-weight: 600;
    color: var(--text);
  }

  .answer-coverage {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .close-btn {
    background: transparent;
    color: var(--text-muted);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    padding: 0.16rem 0.55rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    align-self: flex-start;
  }

  .close-btn:hover {
    color: var(--text);
    border-color: var(--text);
  }

  .close-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .provenance-strip {
    padding: 0.38rem 0 0.35rem;
    display: flex;
    flex-direction: column;
    gap: 0.28rem;
  }

  .recorded-note,
  .kb-sentence-note {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.38;
    color: var(--text-muted);
  }

  .kb-sentence-note strong {
    color: var(--text);
  }

  .exclusions {
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
    padding: 0.3rem 0.55rem;
    font-size: 0.8125rem;
    line-height: 1.38;
  }

  .exclusions-summary {
    cursor: pointer;
    color: var(--text);
  }

  .exclusions-summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .exclusions-lead {
    font-weight: 700;
  }

  .exclusions-more {
    color: var(--action);
    font-weight: 600;
    margin-left: 0.35rem;
    text-decoration: underline;
    text-underline-offset: 2px;
    white-space: nowrap;
  }

  .exclusions[open] .exclusions-more {
    display: none;
  }

  .exclusions-list {
    margin: 0.55rem 0 0.15rem;
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    color: var(--text);
    max-width: 72ch;
  }

  .passages-stack {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .rest-divider {
    margin-top: 0.5rem;
    padding: 0.35rem 0;
    border-top: 2px solid color-mix(in srgb, var(--border) 55%, transparent);
    font-size: 0.8438rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .rest-control-wrap {
    margin-top: 0.45rem;
  }

  .rest-toggle {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.15rem 1rem;
    padding: 0.48rem 0.8rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }

  .rest-toggle:hover {
    border-color: var(--action);
    background: color-mix(in srgb, var(--action) 6%, var(--surface-sunken));
  }

  .rest-toggle:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .rest-toggle-main {
    font-size: 0.9063rem;
    font-weight: 700;
    color: var(--action);
  }

  .rest-toggle-sub {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .superseded-band {
    margin: 0.35rem 0 0.65rem;
    padding: 0.6rem 0.8rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--border));
    border-left: 4px solid var(--warn);
  }

  .superseded-head {
    margin: 0 0 0.25rem;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--warn);
  }

  .superseded-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.75rem;
    font-size: 0.8125rem;
    margin-bottom: 0.25rem;
  }

  .superseded-kind {
    font-weight: 700;
    color: var(--text);
  }

  .superseded-section,
  .superseded-page {
    color: var(--text-muted);
  }

  .superseded-law {
    margin: 0 0 0.4rem;
    font-size: 0.8438rem;
    line-height: 1.44;
    color: var(--text);
    max-width: 74ch;
  }

  .superseded-law strong {
    color: var(--warn);
  }

  .superseded-law a {
    color: var(--action);
    text-decoration: underline;
    text-underline-offset: 2px;
    overflow-wrap: anywhere;
  }

  .superseded-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .superseded-item {
    border-top: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    scroll-margin-top: 3.85rem;
  }

  .superseded-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.32rem 0.2rem;
    cursor: pointer;
  }

  .superseded-btn:hover {
    background: var(--surface-raised);
  }

  .superseded-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .superseded-text {
    font-size: 0.875rem;
    line-height: 1.42;
    max-width: 68ch;
    min-width: 0;
    overflow-wrap: break-word;
  }

  .superseded-text del {
    color: var(--text);
    text-decoration-thickness: 1.5px;
  }

  .superseded-tag {
    display: inline-block;
    margin-left: 0.45rem;
    font-size: 0.7813rem;
    color: var(--warn);
    font-weight: 700;
    white-space: nowrap;
  }

  .unproved-inline {
    color: var(--warn);
  }

  .ev-cue {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--action);
    white-space: nowrap;
  }

  .related-bar {
    margin-top: 1rem;
    padding-top: 0.75rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .related-label {
    font-size: 0.8438rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .related-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 0.65rem;
  }

  .related-btn {
    background: var(--surface-sunken);
    color: var(--action);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    padding: 0.3rem 0.65rem;
    font-size: 0.8438rem;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .related-btn:hover {
    border-color: var(--action);
  }

  .related-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 48rem) {
    .answer-sheet {
      padding: 0 0.75rem 0.9rem;
    }

    .answer-bar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      row-gap: 0.3rem;
    }

    .answer-bar-actions {
      display: contents;
    }

    .back-btn {
      grid-column: 1;
      grid-row: 1;
      justify-self: start;
    }

    .close-btn {
      grid-column: 2;
      grid-row: 1;
    }

    .answer-meta-inline {
      grid-column: 1 / -1;
      grid-row: 2;
      font-size: 0.8125rem;
    }

    .answer-bar:not(:has(.back-btn)) .answer-meta-inline {
      grid-column: 1;
      grid-row: 1;
    }

    .superseded-item {
      scroll-margin-top: 0.75rem;
    }

    .superseded-btn {
      flex-direction: column;
      gap: 0.2rem;
    }
  }
</style>
