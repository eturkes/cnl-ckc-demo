<script lang="ts">
  import { hashOf, recordedNote, search, type Catalog, type Question } from '../../shared/data.js';

  interface Props {
    catalog: Catalog;
    mode: 'start' | 'find';
    query: string;
    onQueryChange: (q: string) => void;
    onSelectQuestion: (id: string) => void;
    onOpenDrawer: () => void;
  }

  let { catalog, mode, query, onQueryChange, onSelectQuestion, onOpenDrawer }: Props = $props();

  const uid = $props.id();
  const inlineFilterId = `${uid}-inline-filter`;

  const topicTitleById = $derived(new Map(catalog.topics.map((t) => [t.id, t.title])));
  const questionById = $derived(new Map(catalog.questions.map((q) => [q.id, q])));

  const coreByTopic = $derived(
    catalog.topics
      .map((topic) => ({
        topic,
        questions: topic.questions
          .map((id) => questionById.get(id))
          .filter((q): q is Question => q !== undefined && q.core),
      }))
      .filter((group) => group.questions.length > 0),
  );

  const trimmedQuery = $derived(query.trim());
  const results = $derived(trimmedQuery.length > 0 ? search(catalog, trimmedQuery) : []);

  const handleLinkClick = (event: MouseEvent, id: string): void => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onSelectQuestion(id);
  };
</script>

<div class="start-pane">
  {#if mode === 'find' && trimmedQuery.length > 0}
    <header class="pane-header">
      <div class="pane-kicker-row">
        <span class="pane-context">Filtered prepared questions</span>
        <button type="button" class="inline-action" onclick={() => onQueryChange('')}>
          Clear filter
        </button>
      </div>
      <h1>Results for "{trimmedQuery}"</h1>
      <p class="pane-lead">
        {results.length}
        {results.length === 1 ? 'prepared question matches' : 'prepared questions match'} across the
        {catalog.counts.questions} prepared questions. Question-title matches appear first.
      </p>
      <div class="mobile-filter-bar">
        <label class="sr-only" for={inlineFilterId}>Filter prepared questions</label>
        <input
          id={inlineFilterId}
          type="search"
          class="mobile-filter-input"
          value={query}
          placeholder="Filter 75 questions"
          oninput={(e) => onQueryChange(e.currentTarget.value)}
        />
      </div>
    </header>

    {#if results.length === 0}
      <section class="empty-results">
        <h2>No prepared questions match "{trimmedQuery}"</h2>
        <p>
          Try a broader clinical term such as naloxone, taper, sleep, or pregnancy, or clear the
          filter to browse all {catalog.counts.topics} topics.
        </p>
        <div class="empty-actions">
          <button type="button" class="primary-btn" onclick={() => onQueryChange('')}>
            Clear filter
          </button>
          <button type="button" class="secondary-btn mobile-only" onclick={onOpenDrawer}>
            Open topic tree
          </button>
        </div>
      </section>
    {:else}
      <ol class="results-list">
        {#each results as { question, hits, inTitle }, idx (question.id)}
          <li class="result-row">
            <span class="result-num">{String(idx + 1).padStart(2, '0')}</span>
            <div class="result-main">
              <a
                class="result-link"
                href={hashOf({ view: 'question', id: question.id, at: null })}
                onclick={(e) => handleLinkClick(e, question.id)}
              >
                {question.text}
              </a>
              <span class="result-topic">
                {topicTitleById.get(question.topic) ?? question.topic}
                {#if question.core}
                  (core starting question)
                {/if}
              </span>
            </div>
            <div class="result-facts">
              <span class="match-fact">
                {#if inTitle && hits > 0}
                  Title and {hits} {hits === 1 ? 'statement' : 'statements'}
                {:else if inTitle}
                  Matches question title
                {:else}
                  {hits} {hits === 1 ? 'matching statement' : 'matching statements'}
                {/if}
              </span>
              <span class="count-fact">
                {question.counts.passages} passages, {question.counts.statements} statements
              </span>
            </div>
          </li>
        {/each}
      </ol>
    {/if}
  {:else}
    <header class="pane-header">
      <h1>Prepared questions on the CDC 2022 opioid guideline</h1>
      <p class="pane-lead">
        Open any topic to browse all {catalog.counts.questions} prepared questions, read numbered
        statements with aligned facts, and inspect verbatim guideline evidence alongside each rule.
      </p>

      <div class="mobile-filter-bar">
        <label class="mobile-filter-label" for={inlineFilterId}>Filter prepared questions</label>
        <input
          id={inlineFilterId}
          type="search"
          class="mobile-filter-input"
          value={query}
          placeholder="Filter 75 questions"
          oninput={(e) => onQueryChange(e.currentTarget.value)}
        />
        <p class="mobile-filter-note">Filters prepared questions only; free-text chat is separate.</p>
      </div>

      <dl class="stat-bar">
        <div class="stat-cell">
          <dt>Topics</dt>
          <dd>{catalog.counts.topics.toLocaleString('en-US')}</dd>
        </div>
        <div class="stat-cell">
          <dt>Prepared questions</dt>
          <dd>{catalog.counts.questions.toLocaleString('en-US')}</dd>
        </div>
        <div class="stat-cell">
          <dt>Guideline passages</dt>
          <dd>{catalog.counts.passages.toLocaleString('en-US')}</dd>
        </div>
        <div class="stat-cell">
          <dt>Statements</dt>
          <dd>{catalog.counts.statements.toLocaleString('en-US')}</dd>
        </div>
      </dl>

      <p class="recorded-line">
        {recordedNote(catalog)} Reference demo only; not for clinical care or decisions about a real
        patient.
      </p>
    </header>

    <section class="core-directory" aria-labelledby="{uid}-core-heading">
      <div class="section-head">
        <h2 id="{uid}-core-heading">Starting questions ({catalog.counts.core} core)</h2>
        <p class="section-note">
          At least one core question per topic, covering all twelve recommendations. Open any topic
          in the tree for all {catalog.counts.questions} questions.
        </p>
      </div>

      <div class="core-grid">
        {#each coreByTopic as { topic, questions } (topic.id)}
          <section class="topic-group">
            <h3 class="topic-group-title">
              <span>{topic.title}</span>
              <span class="topic-total">{topic.questions.length} total</span>
            </h3>
            <ul class="core-list">
              {#each questions as q (q.id)}
                <li>
                  <a
                    class="core-link"
                    href={hashOf({ view: 'question', id: q.id, at: null })}
                    onclick={(e) => handleLinkClick(e, q.id)}
                  >
                    <span class="core-q-text">{q.text}</span>
                    <span class="core-q-count">
                      {q.counts.statements} statements
                    </span>
                  </a>
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      </div>
    </section>
  {/if}
</div>

<style>
  .start-pane {
    max-width: 58rem;
    padding: 1.4rem 1.75rem 3rem;
  }

  .pane-header {
    padding-bottom: 1.15rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .pane-kicker-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.35rem;
  }

  .pane-context {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .inline-action {
    padding: 0.25rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--action);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }

  h1 {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1.45rem;
    font-weight: 600;
    line-height: 1.24;
    max-width: 44ch;
    color: var(--text);
  }

  .pane-lead {
    margin: 0.55rem 0 0;
    max-width: 68ch;
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1.5;
  }

  .mobile-filter-bar {
    display: none;
    margin-top: 0.85rem;
  }

  .mobile-filter-label {
    display: block;
    margin-bottom: 0.25rem;
    font-size: 0.8rem;
    font-weight: 600;
  }

  .mobile-filter-input {
    display: block;
    width: 100%;
    padding: 0.44rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.875rem;
  }

  .mobile-filter-note {
    margin: 0.28rem 0 0;
    color: var(--text-muted);
    font-size: 0.78rem;
  }

  .stat-bar {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.75rem;
    margin: 1rem 0 0;
    padding: 0.65rem 0.8rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .stat-cell {
    display: flex;
    flex-direction: column-reverse;
    gap: 0.1rem;
  }

  .stat-cell dt {
    color: var(--text-muted);
    font-size: 0.76rem;
    line-height: 1.25;
  }

  .stat-cell dd {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }

  .recorded-line {
    margin: 0.75rem 0 0;
    max-width: 72ch;
    color: var(--text-muted);
    font-size: 0.8rem;
    line-height: 1.48;
  }

  .core-directory {
    margin-top: 1.25rem;
  }

  .section-head h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
  }

  .section-note {
    margin: 0.25rem 0 0;
    max-width: 68ch;
    color: var(--text-muted);
    font-size: 0.825rem;
    line-height: 1.45;
  }

  .core-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.9rem 1.5rem;
    margin-top: 1rem;
  }

  .topic-group {
    padding-top: 0.6rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .topic-group-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0 0 0.4rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text);
  }

  .topic-total {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: 0.76rem;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .core-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .core-list li + li {
    margin-top: 0.25rem;
  }

  .core-link {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    padding: 0.35rem 0.5rem;
    margin-left: -0.5rem;
    border-left: 2px solid transparent;
    color: var(--text);
    text-decoration: none;
  }

  .core-link:hover {
    border-left-color: var(--action);
    background: var(--surface-sunken);
  }

  .core-q-text {
    color: var(--action);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.35;
  }

  .core-link:hover .core-q-text {
    text-decoration: underline;
  }

  .core-q-count {
    color: var(--text-muted);
    font-size: 0.76rem;
    font-variant-numeric: tabular-nums;
  }

  .results-list {
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  .result-row {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr) 13.5rem;
    gap: 0.75rem;
    align-items: baseline;
    padding: 0.65rem 0;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .result-num {
    color: var(--text-muted);
    font-size: 0.8rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .result-main {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
  }

  .result-link {
    color: var(--action);
    font-size: 0.925rem;
    font-weight: 600;
    line-height: 1.35;
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .result-link:hover {
    text-decoration: underline;
  }

  .result-topic {
    color: var(--text-muted);
    font-size: 0.78rem;
  }

  .result-facts {
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
    font-size: 0.78rem;
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }

  .match-fact {
    color: var(--text);
    font-weight: 600;
  }

  .count-fact {
    color: var(--text-muted);
  }

  .empty-results {
    margin-top: 1.5rem;
    padding: 1.1rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .empty-results h2 {
    margin: 0;
    font-size: 1rem;
  }

  .empty-results p {
    margin: 0.45rem 0 0.85rem;
    max-width: 60ch;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .empty-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .primary-btn,
  .secondary-btn {
    padding: 0.4rem 0.75rem;
    border-radius: 0.2rem;
    font-size: 0.825rem;
    font-weight: 600;
    cursor: pointer;
  }

  .primary-btn {
    border: 1px solid var(--action);
    background: var(--action);
    color: var(--action-text);
  }

  .secondary-btn {
    border: 1px solid var(--border);
    background: var(--surface-raised);
    color: var(--text);
  }

  .mobile-only {
    display: none;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  a:focus-visible,
  button:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 59.99rem) {
    .start-pane {
      padding: 1rem 0.9rem 2.25rem;
    }

    .mobile-filter-bar {
      display: block;
    }

    .mobile-only {
      display: inline-flex;
    }

    .stat-bar {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .core-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.8rem;
    }

    .result-row {
      grid-template-columns: 1.75rem minmax(0, 1fr);
      gap: 0.35rem 0.55rem;
    }

    .result-facts {
      grid-column: 2;
    }
  }
</style>
