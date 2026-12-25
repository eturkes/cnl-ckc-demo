<script lang="ts">
  import { search, type Catalog, type Question } from '../../shared/data.js';
  import {
    questionOf,
    recSummary,
    sharedLinkReason,
    starterChains,
    topicOf,
    type StarterChain,
  } from './trail.js';

  interface Props {
    catalog: Catalog;
    query: string;
    onOpenQuestion: (id: string) => void;
    onOpenChain: (ids: string[]) => void;
    onClearQuery: () => void;
  }

  let { catalog, query, onOpenQuestion, onOpenChain, onClearQuery }: Props = $props();

  type Scope = 'core' | 'all' | string;
  let selectedScope = $state<Scope>('core');

  const isFinding = $derived(query.trim().length > 0);
  const searchResults = $derived(isFinding ? search(catalog, query) : []);

  // On #find=, show real connected trails starting from the top matching questions; on #start, show core chains.
  const activeChains = $derived.by<StarterChain[]>(() => {
    if (!isFinding || searchResults.length === 0) return starterChains(catalog);
    const derivedChains: StarterChain[] = [];
    const seen = new Set<string>();
    for (const r of searchResults) {
      for (const rid of r.question.related) {
        const next = questionOf(catalog, rid);
        if (next === undefined) continue;
        const pairKey = [r.question.id, next.id].sort().join(':');
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        derivedChains.push({
          first: r.question,
          second: next,
          reason: sharedLinkReason(catalog, r.question, next),
        });
        break;
      }
      if (derivedChains.length >= 3) break;
    }
    return derivedChains.length > 0 ? derivedChains : starterChains(catalog);
  });

  const topicGroups = $derived.by(() => {
    const qMap = new Map(catalog.questions.map((q) => [q.id, q]));
    if (selectedScope === 'core') {
      return catalog.topics
        .map((t) => ({
          topic: t,
          questions: t.questions
            .map((id) => qMap.get(id))
            .filter((q): q is Question => q !== undefined && q.core),
        }))
        .filter((g) => g.questions.length > 0);
    }
    if (selectedScope === 'all') {
      return catalog.topics.map((t) => ({
        topic: t,
        questions: t.questions
          .map((id) => qMap.get(id))
          .filter((q): q is Question => q !== undefined),
      }));
    }
    const chosen = catalog.topics.find((t) => t.id === selectedScope);
    if (chosen === undefined) return [];
    return [
      {
        topic: chosen,
        questions: chosen.questions
          .map((id) => qMap.get(id))
          .filter((q): q is Question => q !== undefined),
      },
    ];
  });

  const activeScopeHeading = $derived.by(() => {
    if (isFinding) return `Matching questions for "${query.trim()}"`;
    if (selectedScope === 'core') return 'Core starting questions';
    if (selectedScope === 'all') return 'All 75 prepared questions';
    return topicOf(catalog, selectedScope)?.title ?? 'Prepared questions';
  });

  const selectScope = (scope: Scope): void => {
    selectedScope = scope;
    if (isFinding) onClearQuery();
  };

  const matchReason = (inTitle: boolean, hits: number): string => {
    if (inTitle && hits > 0) {
      return `Matches question title and ${hits} ${hits === 1 ? 'statement' : 'statements'}`;
    }
    if (inTitle) return 'Matches question title or topic';
    return `Matches ${hits} ${hits === 1 ? 'statement' : 'statements'}`;
  };
</script>

<div class="index-desk">
  <nav class="topics-column" aria-label="Question topics">
    <div class="topics-inner">
      <div class="topics-header">
        <h2 class="col-heading">Topics</h2>
        <p class="col-note">Start with 20 core questions or browse all 12 topics.</p>
      </div>

      <div class="scope-list" role="list">
        {#if isFinding}
          <div class="scope-item" role="listitem">
            <button type="button" class="scope-btn is-selected" aria-current="true">
              <span class="scope-name">Matches</span>
              <span class="scope-count">{searchResults.length}</span>
            </button>
          </div>
        {/if}

        <div class="scope-item" role="listitem">
          <button
            type="button"
            class="scope-btn"
            class:is-selected={!isFinding && selectedScope === 'core'}
            aria-current={!isFinding && selectedScope === 'core' ? 'true' : undefined}
            onclick={() => selectScope('core')}
          >
            <span class="scope-name">Core list</span>
            <span class="scope-count">{catalog.counts.core}</span>
          </button>
        </div>

        <div class="scope-item" role="listitem">
          <button
            type="button"
            class="scope-btn"
            class:is-selected={!isFinding && selectedScope === 'all'}
            aria-current={!isFinding && selectedScope === 'all' ? 'true' : undefined}
            onclick={() => selectScope('all')}
          >
            <span class="scope-name">All questions</span>
            <span class="scope-count">{catalog.counts.questions}</span>
          </button>
        </div>

        <hr class="scope-divider" />

        {#each catalog.topics as topic (topic.id)}
          <div class="scope-item" role="listitem">
            <button
              type="button"
              class="scope-btn"
              class:is-selected={!isFinding && selectedScope === topic.id}
              aria-current={!isFinding && selectedScope === topic.id ? 'true' : undefined}
              onclick={() => selectScope(topic.id)}
            >
              <span class="scope-name">{topic.title}</span>
              <span class="scope-count">{topic.questions.length}</span>
            </button>
          </div>
        {/each}
      </div>
    </div>
  </nav>

  <section class="questions-column" aria-label="Prepared questions">
    <div class="questions-inner">
      <header class="list-header">
        <h1 class="list-title">{activeScopeHeading}</h1>
        {#if isFinding}
          <p class="list-sub">
            {searchResults.length === 0
              ? `No prepared questions match "${query.trim()}".`
              : `Found ${searchResults.length} of ${catalog.counts.questions} prepared questions. Select any question to open its answer.`}
          </p>
        {:else if selectedScope === 'core'}
          <p class="list-sub">
            20 starting questions spanning all 12 topics and all 12 guideline recommendations. Select
            any question to begin a trail.
          </p>
        {:else if selectedScope === 'all'}
          <p class="list-sub">
            All 75 prepared questions grouped by topic. Select any question to open its answer
            column.
          </p>
        {:else}
          <p class="list-sub">Select a question to open its answer.</p>
        {/if}
      </header>

      {#if isFinding}
        {#if searchResults.length === 0}
          <div class="empty-box">
            <p class="empty-msg">
              Try a broader clinical term such as taper, naloxone, methadone, pregnancy, or sleep
              apnea, or browse by topic.
            </p>
            <button type="button" class="primary-btn" onclick={onClearQuery}>
              Show core starting questions
            </button>
          </div>
        {:else}
          <ul class="question-list">
            {#each searchResults as item (item.question.id)}
              {@const t = topicOf(catalog, item.question.topic)}
              {@const rec = recSummary(item.question)}
              <li>
                <button
                  type="button"
                  class="q-row"
                  onclick={() => onOpenQuestion(item.question.id)}
                >
                  <span class="q-text">{item.question.text}</span>
                  <span class="q-meta">
                    <span class="q-match">{matchReason(item.inTitle, item.hits)}</span>
                    <span class="q-detail">{t?.title ?? item.question.topic}</span>
                    {#if rec !== ''}
                      <span class="q-detail">{rec}</span>
                    {/if}
                    <span class="q-detail">{item.question.counts.statements} statements</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      {:else}
        <div class="topic-groups">
          {#each topicGroups as group (group.topic.id)}
            <section class="topic-group" aria-label={group.topic.title}>
              {#if selectedScope === 'core' || selectedScope === 'all'}
                <div class="group-header-row">
                  <h2 class="group-title">{group.topic.title}</h2>
                  {#if selectedScope === 'core' && group.topic.questions.length > group.questions.length}
                    <button
                      type="button"
                      class="topic-more-btn"
                      onclick={() => selectScope(group.topic.id)}
                    >
                      All {group.topic.questions.length} in topic
                    </button>
                  {/if}
                </div>
              {/if}

              <ul class="question-list">
                {#each group.questions as q (q.id)}
                  {@const rec = recSummary(q)}
                  <li>
                    <button
                      type="button"
                      class="q-row"
                      onclick={() => onOpenQuestion(q.id)}
                    >
                      <span class="q-text">{q.text}</span>
                      <span class="q-meta">
                        {#if rec !== ''}
                          <span class="q-rec">{rec}</span>
                        {/if}
                        <span class="q-detail">{q.counts.statements} statements</span>
                        {#if q.related.length > 0}
                          <span class="q-detail">
                            {q.related.length} linked {q.related.length === 1
                              ? 'follow-up'
                              : 'follow-ups'}
                          </span>
                        {/if}
                      </span>
                    </button>
                  </li>
                {/each}
              </ul>
            </section>
          {/each}
        </div>

        {#if selectedScope === 'core'}
          <div class="browse-all-bar">
            <p class="browse-all-text">
              Looking for a narrower clinical scenario? Browse all 75 prepared questions across 12
              topics.
            </p>
            <button type="button" class="secondary-btn" onclick={() => selectScope('all')}>
              Show all 75 questions
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </section>

  <aside class="horizon-column" aria-label="How the question trail works">
    <div class="horizon-inner">
      <section class="horizon-intro">
        <h2 class="col-heading">How this trail works</h2>
        <p class="horizon-copy">
          Choosing a question opens its answer as a reading column here on the right. Every answer
          ends with connected questions that open further columns to the right while earlier choices
          stay docked along the left edge so you can walk back at any point.
        </p>
        <p class="horizon-copy">
          Selecting any derived statement opens its verbatim CDC guideline passage and recorded
          Prolog run beside the answer.
        </p>
      </section>

      {#if activeChains.length > 0}
        <section class="starter-chains" aria-label="Connected trails">
          <h2 class="col-heading">
            {isFinding && searchResults.length > 0
              ? 'Connected trails from these results'
              : 'Connected starting trails'}
          </h2>
          <p class="col-note">
            Open any first question alone, or open a connected two-column trail directly.
          </p>

          <ul class="chain-list">
            {#each activeChains as chain (chain.first.id + chain.second.id)}
              <li class="chain-item">
                <button
                  type="button"
                  class="chain-step-btn"
                  onclick={() => onOpenQuestion(chain.first.id)}
                >
                  <span class="chain-step-label">First column</span>
                  <span class="chain-step-text">{chain.first.text}</span>
                </button>
                <div class="chain-connector">
                  <span class="chain-reason">{chain.reason}</span>
                </div>
                <button
                  type="button"
                  class="chain-step-btn chain-step-next"
                  onclick={() => onOpenChain([chain.first.id, chain.second.id])}
                >
                  <span class="chain-step-label">Open two-column trail</span>
                  <span class="chain-step-text">{chain.second.text}</span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <p class="horizon-disclaimer">
        2022 CDC Clinical Practice Guideline for Prescribing Opioids for Pain. Formal knowledge-base
        demonstration only; does not offer clinical advice for patient care.
      </p>
    </div>
  </aside>
</div>

<style>
  .index-desk {
    display: flex;
    flex-direction: row;
    width: 100%;
    height: 100%;
    min-width: 0;
  }

  .topics-column {
    flex: 0 0 264px;
    width: 264px;
    background: var(--surface);
    border-right: 1px solid var(--border);
    overflow-y: auto;
    height: 100%;
  }

  .topics-inner {
    padding: 1.1rem 0.9rem 2rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .topics-header {
    padding: 0 0.35rem;
  }

  .col-heading {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--text);
  }

  .col-note {
    margin: 0.25rem 0 0;
    font-size: 0.84375rem;
    line-height: 1.45;
    color: var(--text-muted);
  }

  .scope-list {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .scope-divider {
    border: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
    margin: 0.45rem 0.25rem;
  }

  .scope-btn {
    width: 100%;
    min-height: 2.3rem;
    padding: 0.4rem 0.65rem;
    border: 1px solid transparent;
    border-left: 3px solid transparent;
    border-radius: 0.15rem;
    background: transparent;
    color: var(--text);
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    text-align: left;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .scope-btn:hover {
    background: var(--surface-raised);
  }

  .scope-btn.is-selected {
    background: var(--surface-raised);
    border-color: color-mix(in srgb, var(--border) 55%, transparent);
    border-left-color: var(--action);
    font-weight: 700;
    color: var(--action);
  }

  .scope-name {
    min-width: 0;
    line-height: 1.35;
  }

  .scope-count {
    flex: 0 0 auto;
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .questions-column {
    flex: 1 1 560px;
    min-width: 0;
    background: var(--surface-raised);
    overflow-y: auto;
    height: 100%;
  }

  .questions-inner {
    padding: 1.15rem 1.5rem 2.75rem;
    max-width: 42rem;
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .list-header {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding-bottom: 0.8rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  }

  .list-title {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1.44rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--text);
  }

  .list-sub {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.48;
    color: var(--text-muted);
  }

  .secondary-btn,
  .primary-btn,
  .topic-more-btn {
    min-height: 2.15rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface);
    color: var(--text);
    font-size: 0.84375rem;
    font-weight: 600;
    cursor: pointer;
  }

  .primary-btn {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }

  .topic-more-btn {
    min-height: 1.85rem;
    padding: 0.16rem 0.5rem;
    font-size: 0.8125rem;
    color: var(--action);
    background: transparent;
    border-color: color-mix(in srgb, var(--border) 55%, transparent);
  }

  .secondary-btn:hover,
  .topic-more-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .topic-groups {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .topic-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .group-header-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.35rem 0.5rem;
  }

  .group-title {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--text);
  }

  .question-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .q-row {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    padding: 0.68rem 0.6rem;
    border: none;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .q-row:hover {
    background: var(--surface);
    border-left-color: var(--action);
  }

  .q-text {
    font-size: 0.96875rem;
    font-weight: 600;
    line-height: 1.38;
    color: var(--text);
  }

  .q-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
    font-size: 0.8125rem;
  }

  .q-match,
  .q-rec {
    font-weight: 600;
    color: var(--action);
  }

  .q-detail {
    color: var(--text-muted);
  }

  .empty-box {
    padding: 0.95rem;
    background: var(--surface);
    border-left: 3px solid var(--border);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.65rem;
  }

  .empty-msg {
    margin: 0;
    font-size: 0.9rem;
    color: var(--text);
  }

  .browse-all-bar {
    padding: 0.85rem 0.95rem;
    background: var(--surface-sunken);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
  }

  .browse-all-text {
    margin: 0;
    font-size: 0.875rem;
    color: var(--text);
  }

  .horizon-column {
    flex: 0 1 456px;
    width: 456px;
    min-width: 300px;
    background: var(--surface-sunken);
    border-left: 1px solid var(--border);
    overflow-y: auto;
    height: 100%;
  }

  .horizon-inner {
    padding: 1.15rem 1.3rem 2.25rem;
    display: flex;
    flex-direction: column;
    gap: 1.3rem;
  }

  .horizon-intro {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .horizon-copy {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.52;
    color: var(--text-muted);
  }

  .starter-chains {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .chain-list {
    margin: 0.15rem 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .chain-item {
    border-top: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    background: var(--surface-raised);
  }

  .chain-step-btn {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
    padding: 0.55rem 0.78rem;
    border: none;
    border-left: 3px solid transparent;
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .chain-step-btn:hover {
    background: var(--surface);
  }

  .chain-step-next {
    border-top: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    padding-left: 1.15rem;
    border-left: 3px solid var(--action);
  }

  .chain-step-label {
    font-size: 0.78125rem;
    font-weight: 600;
    color: var(--action);
  }

  .chain-step-text {
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.38;
    color: var(--text);
  }

  .chain-connector {
    padding: 0.18rem 0.78rem;
    background: var(--surface);
    border-top: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
  }

  .chain-reason {
    font-size: 0.78125rem;
    color: var(--text-muted);
  }

  .horizon-disclaimer {
    margin: 0;
    padding-top: 0.8rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    font-size: 0.8125rem;
    line-height: 1.48;
    color: var(--text-muted);
  }

  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 1040px) and (min-width: 900px) {
    .topics-column {
      flex: 0 0 220px;
      width: 220px;
    }

    .horizon-column {
      flex: 0 1 310px;
      width: 310px;
      min-width: 260px;
    }
  }

  @media (max-width: 899px) {
    .index-desk {
      flex-direction: column;
      height: auto;
    }

    .topics-column {
      flex: 0 0 auto;
      width: 100%;
      height: auto;
      overflow-y: visible;
      border-right: none;
      border-bottom: 1px solid var(--border);
    }

    .topics-inner {
      padding: 0.55rem 0.85rem 0.65rem;
      gap: 0.4rem;
    }

    .topics-header {
      display: none;
    }

    .scope-list {
      flex-direction: row;
      flex-wrap: nowrap;
      overflow-x: auto;
      gap: 0.35rem;
      padding-bottom: 0.15rem;
    }

    .scope-item {
      flex: 0 0 auto;
    }

    .scope-divider {
      display: none;
    }

    .scope-btn {
      width: auto;
      white-space: nowrap;
      border: 1px solid color-mix(in srgb, var(--border) 65%, transparent);
      border-left-width: 1px;
      background: var(--surface-raised);
      padding: 0.32rem 0.58rem;
      font-size: 0.8125rem;
      min-height: 2.1rem;
    }

    .scope-btn.is-selected {
      background: var(--action);
      border-color: var(--action);
      color: var(--action-text);
    }

    .scope-btn.is-selected .scope-count {
      color: var(--action-text);
    }

    .questions-column {
      flex: 0 0 auto;
      height: auto;
      overflow-y: visible;
    }

    .questions-inner {
      padding: 0.9rem 0.85rem 1.65rem;
      gap: 0.9rem;
    }

    .list-title {
      font-size: 1.24rem;
    }

    .horizon-column {
      flex: 0 0 auto;
      width: 100%;
      min-width: 0;
      height: auto;
      overflow-y: visible;
      border-left: none;
      border-top: 1px solid var(--border);
    }

    .horizon-inner {
      padding: 0.95rem 0.85rem 2rem;
    }
  }
</style>
