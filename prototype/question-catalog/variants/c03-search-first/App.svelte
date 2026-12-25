<script lang="ts">
  import { tick } from 'svelte';
  import {
    go,
    hashOf,
    loadCatalog,
    markReady,
    readHash,
    recordedNote,
    shown,
    type Catalog,
    type HashState,
    type Passage,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import EvidencePanel from './EvidencePanel.svelte';
  import PassageBlock from './PassageBlock.svelte';
  import {
    defaultUnfolded,
    groupSearchResults,
    highlightParts,
    plural,
  } from './helpers.js';

  let catalog = $state.raw<Catalog | null>(null);
  let loadError = $state<string | null>(null);
  let view = $state.raw<HashState>(readHash());

  let queryInput = $state(view.view === 'find' ? view.query : '');
  let answerQuery = $state('');
  let activeTopicId = $state<string | null>(null);
  let showCoreList = $state(false);
  let exclusionsOpen = $state(false);
  let lastListState = $state<HashState>(view.view === 'find' ? view : { view: 'start' });
  let isNarrow = $state(
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  );

  // Manual unfold overrides keyed by passage id for the currently opened question.
  let manualUnfold = $state<Record<string, boolean>>({});
  let lastQuestionId = '';
  let lastScrolledKey = '';

  let mainSearchEl = $state<HTMLInputElement | null>(null);
  let answerSearchEl = $state<HTMLInputElement | null>(null);
  let resultsContainerEl = $state<HTMLElement | null>(null);

  $effect(() => {
    const syncHash = () => {
      const next = readHash();
      view = next;
      if (next.view === 'find') {
        queryInput = next.query;
        lastListState = next;
      } else if (next.view === 'start') {
        queryInput = '';
        lastListState = next;
      }
    };

    addEventListener('hashchange', syncHash);
    addEventListener('popstate', syncHash);

    const mq = window.matchMedia('(max-width: 1023px)');
    isNarrow = mq.matches;
    const onMq = (e: MediaQueryListEvent) => {
      isNarrow = e.matches;
    };
    mq.addEventListener('change', onMq);

    void loadCatalog()
      .then((data) => {
        catalog = data;
      })
      .catch((err: unknown) => {
        loadError = err instanceof Error ? err.message : 'Unable to load the question catalog.';
      });

    return () => {
      removeEventListener('hashchange', syncHash);
      removeEventListener('popstate', syncHash);
      mq.removeEventListener('change', onMq);
    };
  });

  // Reset per-answer transient UI when switching questions.
  $effect(() => {
    const qid = view.view === 'question' ? view.id : '';
    if (qid !== lastQuestionId) {
      lastQuestionId = qid;
      manualUnfold = {};
      exclusionsOpen = false;
      answerQuery = '';
      lastScrolledKey = '';
      if (qid) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }
  });

  const questionById = $derived.by(() => {
    if (!catalog) return new Map<string, Question>();
    return new Map(catalog.questions.map((q) => [q.id, q]));
  });

  const topicById = $derived.by(() => {
    if (!catalog) return new Map<string, Catalog['topics'][number]>();
    return new Map(catalog.topics.map((t) => [t.id, t]));
  });

  const activeQuery = $derived(view.view === 'find' ? view.query.trim() : '');

  const groupedResults = $derived.by(() => {
    if (!catalog || !activeQuery) return [];
    return groupSearchResults(catalog, activeQuery);
  });

  const totalResultCount = $derived(
    groupedResults.reduce((sum, g) => sum + g.items.length, 0),
  );

  const activeTopic = $derived(
    catalog && activeTopicId ? (topicById.get(activeTopicId) ?? null) : null,
  );

  const coreByTopic = $derived.by(() => {
    if (!catalog) return [];
    return catalog.topics
      .map((topic) => ({
        topic,
        questions: topic.questions
          .map((id) => questionById.get(id))
          .filter((q): q is Question => q !== undefined && q.core),
      }))
      .filter((g) => g.questions.length > 0);
  });

  const currentQuestion = $derived(
    view.view === 'question' ? (questionById.get(view.id) ?? null) : null,
  );

  const currentTopic = $derived(
    currentQuestion ? (topicById.get(currentQuestion.topic) ?? null) : null,
  );

  const currentPassages = $derived.by((): Passage[] => {
    if (!catalog || !currentQuestion) return [];
    return currentQuestion.passages
      .map((id) => catalog!.passages[id])
      .filter((p): p is Passage => p !== undefined);
  });

  const answerHasSentenceForm = $derived(
    currentPassages.some((p) => shown(p).some((s) => s.form === 'sentence')),
  );

  const supersededPassages = $derived(
    currentPassages.filter((p) => shown(p).some((s) => s.superseded !== null)),
  );

  const selectedEvidence = $derived.by((): { passage: Passage; statement: Statement } | null => {
    if (view.view !== 'question' || view.at === null || !currentQuestion) return null;
    const target = view.at;
    const passage = currentPassages.find((p) => p.id === target.passage);
    if (!passage) return null;
    const statement = shown(passage).find((s) => s.n === target.n);
    if (!statement) return null;
    return { passage, statement };
  });

  const missingEvidenceRef = $derived(
    view.view === 'question' &&
      currentQuestion !== null &&
      view.at !== null &&
      selectedEvidence === null,
  );

  const isPassageExpanded = (index: number): boolean => {
    const p = currentPassages[index];
    if (!p) return false;
    const override = manualUnfold[p.id];
    if (override !== undefined) return override;
    return defaultUnfolded(
      currentPassages,
      index,
      selectedEvidence?.passage.id ?? null,
    );
  };

  const allPassagesExpanded = $derived(
    currentPassages.length > 0 && currentPassages.every((_, i) => isPassageExpanded(i)),
  );

  const relatedQuestions = $derived.by((): Question[] => {
    if (!currentQuestion) return [];
    return currentQuestion.related
      .map((id) => questionById.get(id))
      .filter((q): q is Question => q !== undefined);
  });

  // Ensure evidence target unfolds and scrolls into view cleanly on narrow screens, then mark ready.
  $effect(() => {
    if (catalog === null) return;
    const currentView = view;
    const ev = selectedEvidence;
    const narrow = isNarrow;
    void tick().then(() => {
      if (currentView.view === 'question' && ev) {
        const key = `${currentView.id}|${ev.passage.id}:${String(ev.statement.n)}`;
        if (narrow && lastScrolledKey !== key) {
          lastScrolledKey = key;
          const el = document.getElementById(`stmt-${ev.passage.id}-${String(ev.statement.n)}`);
          el?.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
      }
      markReady();
    });
  });

  const handleGlobalKeydown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    const inInput =
      target !== null &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if (e.key === '/' && !inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (view.view === 'question') {
        answerSearchEl?.focus();
      } else {
        mainSearchEl?.focus();
      }
      return;
    }

    if (e.key === 'Escape') {
      if (view.view === 'question' && selectedEvidence) {
        e.preventDefault();
        closeEvidence(true);
      } else if (view.view !== 'question' && activeTopicId !== null && !activeQuery) {
        e.preventDefault();
        activeTopicId = null;
      }
    }
  };

  const onMainSearchInput = (e: Event): void => {
    const value = (e.currentTarget as HTMLInputElement).value;
    queryInput = value;
    const trimmed = value.trim();
    if (trimmed) {
      activeTopicId = null;
      go({ view: 'find', query: trimmed }, true);
    } else {
      go({ view: 'start' }, true);
    }
  };

  const onMainSearchKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && queryInput) {
      e.preventDefault();
      clearSearch();
    } else if (e.key === 'ArrowDown' && activeQuery) {
      const firstLink = resultsContainerEl?.querySelector<HTMLAnchorElement>('a.result-link');
      if (firstLink) {
        e.preventDefault();
        firstLink.focus();
      }
    }
  };

  const clearSearch = (): void => {
    queryInput = '';
    go({ view: 'start' }, true);
    mainSearchEl?.focus();
  };

  const onAnswerSearchInput = (e: Event): void => {
    const value = (e.currentTarget as HTMLInputElement).value;
    answerQuery = value;
  };

  const onAnswerSearchSubmit = (e: Event): void => {
    e.preventDefault();
    const trimmed = answerQuery.trim();
    if (trimmed) {
      go({ view: 'find', query: trimmed });
    } else {
      go({ view: 'start' });
    }
  };

  const openQuestion = (id: string, e?: MouseEvent): void => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;
    e?.preventDefault();
    go({ view: 'question', id, at: null });
  };

  const goBack = (): void => {
    go(lastListState);
  };

  const openTopicFromAnswer = (topicId: string): void => {
    activeTopicId = topicId;
    queryInput = '';
    go({ view: 'start' });
  };

  const togglePassage = (id: string, index: number): void => {
    const currentlyOpen = isPassageExpanded(index);
    manualUnfold = { ...manualUnfold, [id]: !currentlyOpen };
  };

  const toggleAllPassages = (): void => {
    const nextState = !allPassagesExpanded;
    const nextMap: Record<string, boolean> = {};
    for (const p of currentPassages) {
      nextMap[p.id] = nextState;
    }
    manualUnfold = nextMap;
  };

  const selectStatement = (passageId: string, n: number): void => {
    if (!currentQuestion) return;
    const alreadyOpen =
      selectedEvidence?.passage.id === passageId && selectedEvidence?.statement.n === n;
    if (alreadyOpen) {
      closeEvidence(false);
      return;
    }
    manualUnfold = { ...manualUnfold, [passageId]: true };
    go({ view: 'question', id: currentQuestion.id, at: { passage: passageId, n } }, true);
  };

  const closeEvidence = (restoreFocus = false): void => {
    if (!currentQuestion) return;
    const prev = selectedEvidence;
    go({ view: 'question', id: currentQuestion.id, at: null }, true);
    if (restoreFocus && prev) {
      void tick().then(() => {
        const btn = document.querySelector<HTMLButtonElement>(
          `#stmt-${prev.passage.id}-${String(prev.statement.n)} button.stmt-btn`,
        );
        btn?.focus();
      });
    }
  };

  const onResultLinkKeydown = (e: KeyboardEvent, isFirst: boolean): void => {
    if (e.key === 'ArrowUp' && isFirst) {
      e.preventDefault();
      mainSearchEl?.focus();
    }
  };
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="shell">
  {#if view.view === 'question'}
    <header class="topbar topbar-answer">
      <div class="topbar-inner topbar-inner-wide">
        <div class="topbar-row-primary">
          <button type="button" class="back-btn" onclick={goBack}>
            {lastListState.view === 'find'
              ? `Back to "${lastListState.query}"`
              : 'Back to questions'}
          </button>
          <p class="clinical-disclaimer clinical-disclaimer-mobile">Not for clinical use</p>
        </div>

        <form class="quick-search-form" role="search" onsubmit={onAnswerSearchSubmit}>
          <label for="answer-search" class="sr-only">Filter another prepared question</label>
          <input
            bind:this={answerSearchEl}
            id="answer-search"
            type="search"
            class="quick-search-input"
            value={answerQuery}
            oninput={onAnswerSearchInput}
            placeholder="Filter another prepared question"
          />
          {#if answerQuery.trim()}
            <button type="submit" class="quick-search-go">Search</button>
          {/if}
        </form>

        <p class="clinical-disclaimer clinical-disclaimer-desktop">
          Research prototype, not for clinical use
        </p>
      </div>
    </header>
  {:else}
    <header class="topbar">
      <div class="topbar-inner">
        <span class="site-label">2022 CDC Opioid Prescribing Guideline</span>
        <p class="clinical-disclaimer">Research prototype, not for clinical use</p>
      </div>
    </header>
  {/if}

  <main class="main" class:main-answer={view.view === 'question'}>
    {#if loadError}
      <div class="centered-col">
        <div class="error-box" role="alert">
          <h1>Could not load the prepared questions</h1>
          <p>{loadError}</p>
        </div>
      </div>
    {:else if catalog === null}
      <div class="centered-col">
        <p class="loading-text">Loading the prepared questions…</p>
      </div>
    {:else if view.view === 'question'}
      {#if currentQuestion === null}
        <div class="centered-col">
          <div class="error-box" role="alert">
            <h1>Prepared question not found</h1>
            <p>
              No prepared question matches the identifier <code>{view.id}</code>. Use the search
              field above or return to the full catalog of {catalog.counts.questions} prepared
              questions.
            </p>
            <button type="button" class="primary-btn" onclick={() => go({ view: 'start' })}>
              Return to prepared questions
            </button>
          </div>
        </div>
      {:else}
        <div class="answer-frame" class:has-aside={selectedEvidence !== null && !isNarrow}>
          <div class="answer-column">
            <header class="answer-header">
              {#if currentTopic}
                <button
                  type="button"
                  class="topic-crumb"
                  onclick={() => openTopicFromAnswer(currentTopic.id)}
                >
                  {currentTopic.title}
                </button>
              {/if}

              <h1 class="answer-title">{currentQuestion.text}</h1>

              <div class="answer-facts">
                <span class="fact-item">
                  {plural(currentQuestion.counts.passages, 'guideline passage', 'guideline passages')}
                </span>
                <span class="fact-item">
                  {plural(currentQuestion.counts.statements, 'derived statement', 'derived statements')}
                </span>
                {#if currentQuestion.recs.length > 0}
                  <span class="fact-item">
                    Includes {currentQuestion.recs.length === 1 ? 'Recommendation' : 'Recommendations'}
                    {currentQuestion.recs.join(', ')}
                  </span>
                {/if}
                {#if currentPassages.length > 1}
                  <button type="button" class="fold-all-btn" onclick={toggleAllPassages}>
                    {allPassagesExpanded ? 'Fold all passages' : 'Unfold all passages'}
                  </button>
                {/if}
              </div>

              {#if supersededPassages.length > 0}
                {@const firstSup = supersededPassages[0]!}
                {@const supMeta = shown(firstSup).find((s) => s.superseded !== null)?.superseded}
                <div class="superseded-jump" role="note">
                  <span>
                    {supersededPassages.length === 1
                      ? '1 passage in this answer no longer applies'
                      : `${String(supersededPassages.length)} passages in this answer no longer apply`}{#if supMeta}{' '}(Superseded {supMeta.date}){/if}.
                  </span>
                  <a href={`#passage-${firstSup.id}`}>Jump to superseded passage</a>
                </div>
              {/if}

              <div class="exclusions-strip">
                <div class="exclusions-compact">
                  <p class="exclusions-summary">
                    <strong>Exclusions:</strong> Recommendations do not apply when
                    {catalog.exclusions
                      .slice(0, 2)
                      .map((ex) => ex.condition)
                      .join(', or ')}{' '}
                    (2 of {catalog.exclusions.length} listed conditions).
                  </p>
                  <button
                    type="button"
                    class="exclusions-toggle"
                    aria-expanded={exclusionsOpen}
                    aria-controls="exclusions-full-list"
                    onclick={() => (exclusionsOpen = !exclusionsOpen)}
                  >
                    {exclusionsOpen
                      ? `Hide all ${String(catalog.exclusions.length)}`
                      : `Show all ${String(catalog.exclusions.length)} conditions`}
                  </button>
                </div>

                {#if exclusionsOpen}
                  <ul class="exclusions-list" id="exclusions-full-list">
                    {#each catalog.exclusions as ex, idx (idx)}
                      <li class="exclusion-item">
                        <span>When {ex.condition}.</span>
                        <span class="exclusion-src">
                          ({ex.sources
                            .map((src) => `${src.document} sentence ${String(src.sentence)}`)
                            .join(', ')})
                        </span>
                      </li>
                    {/each}
                  </ul>
                {/if}
              </div>

              <div class="provenance-note">
                <p>{recordedNote(catalog)}</p>
                {#if answerHasSentenceForm}
                  <p class="kb-sentence-legend">
                    Statements marked <strong>KB sentence</strong> show the knowledge base's own
                    wording (hyphens removed) rather than rendered prose.
                  </p>
                {/if}
              </div>

              {#if missingEvidenceRef && view.at}
                <div class="missing-ev-note" role="status">
                  <span>
                    Statement {view.at.passage}:{view.at.n} was not found in this answer.
                  </span>
                  <button type="button" class="link-btn" onclick={() => closeEvidence(false)}>
                    Dismiss
                  </button>
                </div>
              {/if}
            </header>

            <section class="passages-stream" aria-label="Guideline passages and derived statements">
              {#each currentPassages as passage, idx (passage.id)}
                <PassageBlock
                  {passage}
                  expanded={isPassageExpanded(idx)}
                  selectedN={selectedEvidence?.passage.id === passage.id
                    ? selectedEvidence.statement.n
                    : null}
                  inlineEvidence={isNarrow}
                  onToggle={() => togglePassage(passage.id, idx)}
                  onSelectStatement={(n) => selectStatement(passage.id, n)}
                  onCloseEvidence={() => closeEvidence(true)}
                />
              {/each}
            </section>

            {#if relatedQuestions.length > 0}
              <nav class="related-block" aria-label="Related prepared questions">
                <h2 class="related-heading">Related prepared questions</h2>
                <ul class="related-list">
                  {#each relatedQuestions as rq (rq.id)}
                    <li>
                      <a
                        class="related-link"
                        href={hashOf({ view: 'question', id: rq.id, at: null })}
                        onclick={(e) => openQuestion(rq.id, e)}
                      >
                        <span class="related-q-text">{rq.text}</span>
                        <span class="related-q-meta">
                          {plural(rq.counts.passages, 'passage', 'passages')}
                        </span>
                      </a>
                    </li>
                  {/each}
                </ul>
              </nav>
            {/if}
          </div>

          {#if selectedEvidence && !isNarrow}
            <aside class="evidence-aside" aria-label="Statement evidence inspector">
              <EvidencePanel
                passage={selectedEvidence.passage}
                statement={selectedEvidence.statement}
                onClose={() => closeEvidence(true)}
              />
            </aside>
          {/if}
        </div>
      {/if}
    {:else}
      <!-- LIST VIEW: #start and #find= -->
      <div class="centered-col list-view" class:is-searching={Boolean(activeQuery)}>
        <section class="search-console" aria-label="Filter prepared questions">
          <h1 class="landing-title">Prepared questions</h1>
          <p class="landing-scope">
            Search {catalog.counts.questions} prepared questions and
            {catalog.counts.statements.toLocaleString('en-US')} derived statements across
            {catalog.counts.topics} topics (for example naloxone, taper, sleep apnea, or MME). This
            field filters the prepared list; ask free-text questions in the chat above.
          </p>

          <search class="search-field-wrap">
            <label for="question-search" class="sr-only">
              Filter prepared questions by clinical topic, drug or condition
            </label>
            <div class="search-box">
              <svg
                class="search-icon"
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
              >
                <circle cx="8.75" cy="8.75" r="5.75" />
                <line x1="13.2" y1="13.2" x2="17.25" y2="17.25" stroke-linecap="round" />
              </svg>
              <input
                bind:this={mainSearchEl}
                id="question-search"
                type="search"
                class="search-input"
                value={queryInput}
                oninput={onMainSearchInput}
                onkeydown={onMainSearchKeydown}
                placeholder="Filter prepared questions"
                autocomplete="off"
                spellcheck="false"
              />
              {#if queryInput}
                <button type="button" class="clear-btn" onclick={clearSearch}>Clear</button>
              {:else}
                <kbd class="slash-hint" aria-hidden="true">/</kbd>
              {/if}
            </div>
          </search>
        </section>

        {#if activeQuery}
          <section
            class="results-region"
            aria-label="Matching prepared questions"
            bind:this={resultsContainerEl}
          >
            <p class="results-status" role="status" aria-live="polite">
              {#if totalResultCount > 0}
                {plural(totalResultCount, 'prepared question matches', 'prepared questions match')}
                "{activeQuery}" across {plural(groupedResults.length, 'topic', 'topics')}.
              {:else}
                No prepared questions match "{activeQuery}".
              {/if}
            </p>

            {#if totalResultCount === 0}
              <div class="empty-results">
                <p>
                  Try a broader clinical term such as naloxone, taper, benzodiazepines, pregnancy or
                  MME, or browse the topics below.
                </p>
                <button type="button" class="secondary-btn" onclick={clearSearch}>
                  Clear search
                </button>
              </div>
            {:else}
              <div class="result-groups">
                {#each groupedResults as group, gIdx (group.topic.id)}
                  <section class="result-group" aria-labelledby={`res-topic-${group.topic.id}`}>
                    <div class="result-group-head">
                      <h2 class="result-group-title" id={`res-topic-${group.topic.id}`}>
                        {group.topic.title}
                      </h2>
                      <span class="result-group-count">
                        {plural(group.items.length, 'question', 'questions')}
                      </span>
                    </div>
                    <ul class="result-list">
                      {#each group.items as item, iIdx (item.question.id)}
                        <li class="result-row">
                          <a
                            class="result-link"
                            href={hashOf({ view: 'question', id: item.question.id, at: null })}
                            onclick={(e) => openQuestion(item.question.id, e)}
                            onkeydown={(e) => onResultLinkKeydown(e, gIdx === 0 && iIdx === 0)}
                          >
                            <span class="result-q-text">
                              {#each highlightParts(item.question.text, activeQuery) as part, pIdx (pIdx)}
                                {#if part.hit}
                                  <mark class="hit-mark">{part.text}</mark>
                                {:else}
                                  {part.text}
                                {/if}
                              {/each}
                            </span>

                            <span class="result-meta">
                              <span class="result-match-reason">
                                {#if item.inTitle && item.hits > 0}
                                  Matches title and {plural(item.hits, 'derived statement', 'derived statements')}
                                {:else if item.inTitle}
                                  Matches question title
                                {:else}
                                  {plural(item.hits, 'matching statement', 'matching statements')}
                                {/if}
                              </span>
                              <span class="result-passages">
                                {plural(item.question.counts.passages, 'passage', 'passages')}
                              </span>
                              {#if item.question.recs.length > 0}
                                <span class="result-recs">
                                  {item.question.recs.length === 1 ? 'Rec' : 'Recs'}
                                  {item.question.recs.join(', ')}
                                </span>
                              {/if}
                            </span>

                            {#if item.snippet}
                              <span class="result-snippet">
                                {#each highlightParts(item.snippet, activeQuery) as part, sIdx (sIdx)}
                                  {#if part.hit}
                                    <mark class="hit-mark">{part.text}</mark>
                                  {:else}
                                    {part.text}
                                  {/if}
                                {/each}
                              </span>
                            {/if}
                          </a>
                        </li>
                      {/each}
                    </ul>
                  </section>
                {/each}
              </div>
            {/if}
          </section>
        {/if}

        <section
          class="topics-section"
          class:is-below-results={Boolean(activeQuery)}
          aria-labelledby="topics-heading"
        >
          <div class="topics-head">
            <h2 class="topics-heading" id="topics-heading">
              {activeQuery ? 'Or browse by topic' : 'Browse by topic'}
            </h2>
            {#if activeTopic}
              <button type="button" class="link-btn" onclick={() => (activeTopicId = null)}>
                Close topic
              </button>
            {/if}
          </div>

          <ul class="topic-shortcuts">
            {#each catalog.topics as topic (topic.id)}
              {@const selected = activeTopicId === topic.id && !activeQuery}
              <li>
                <button
                  type="button"
                  class="topic-btn"
                  class:is-active={selected}
                  aria-expanded={selected}
                  onclick={() => {
                    if (activeQuery) {
                      queryInput = '';
                      go({ view: 'start' }, true);
                    }
                    activeTopicId = selected ? null : topic.id;
                  }}
                >
                  <span class="topic-name">{topic.title}</span>
                  <span class="topic-count">{topic.questions.length}</span>
                </button>
              </li>
            {/each}
          </ul>

          {#if activeTopic && !activeQuery}
            <div class="topic-shelf" aria-label={`Questions in ${activeTopic.title}`}>
              <div class="topic-shelf-head">
                <h3 class="topic-shelf-title">{activeTopic.title}</h3>
                <span class="topic-shelf-count">
                  {plural(activeTopic.questions.length, 'prepared question', 'prepared questions')}
                </span>
              </div>
              <ul class="shelf-list">
                {#each activeTopic.questions as qid (qid)}
                  {@const q = questionById.get(qid)}
                  {#if q}
                    <li>
                      <a
                        class="shelf-link"
                        href={hashOf({ view: 'question', id: q.id, at: null })}
                        onclick={(e) => openQuestion(q.id, e)}
                      >
                        <span class="shelf-q-text">{q.text}</span>
                        <span class="shelf-q-meta">
                          {#if q.core}
                            <span class="core-label">Starting question</span>
                          {/if}
                          <span>{plural(q.counts.passages, 'passage', 'passages')}</span>
                          <span>{plural(q.counts.statements, 'statement', 'statements')}</span>
                        </span>
                      </a>
                    </li>
                  {/if}
                {/each}
              </ul>
            </div>
          {/if}
        </section>

        {#if !activeQuery}
          <section class="core-disclosure" aria-label="Starting questions">
            <button
              type="button"
              class="core-toggle"
              aria-expanded={showCoreList}
              aria-controls="core-questions-panel"
              onclick={() => (showCoreList = !showCoreList)}
            >
              {showCoreList
                ? `Hide the ${String(catalog.counts.core)} starting questions`
                : `Show the ${String(catalog.counts.core)} starting questions`}
            </button>

            {#if showCoreList}
              <div class="core-panel" id="core-questions-panel">
                {#each coreByTopic as group (group.topic.id)}
                  <div class="core-group">
                    <h3 class="core-group-title">{group.topic.title}</h3>
                    <ul class="core-list">
                      {#each group.questions as q (q.id)}
                        <li>
                          <a
                            class="core-link"
                            href={hashOf({ view: 'question', id: q.id, at: null })}
                            onclick={(e) => openQuestion(q.id, e)}
                          >
                            <span>{q.text}</span>
                            <span class="core-meta">
                              {plural(q.counts.passages, 'passage', 'passages')}
                            </span>
                          </a>
                        </li>
                      {/each}
                    </ul>
                  </div>
                {/each}
              </div>
            {/if}
          </section>
        {/if}
      </div>
    {/if}
  </main>
</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  .topbar {
    background: var(--surface-raised);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .topbar-inner {
    max-width: 48rem;
    margin: 0 auto;
    padding: 0.55rem 1.25rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem 1rem;
  }

  .topbar-inner-wide {
    max-width: 74rem;
  }

  .topbar-row-primary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .clinical-disclaimer-mobile {
    display: none;
  }

  .site-label {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text);
  }

  .clinical-disclaimer {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .back-btn {
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.38rem 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    line-height: 1.3;
    transition: border-color 110ms ease, color 110ms ease;
  }

  .back-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .quick-search-form {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex: 1 1 15rem;
    max-width: 24rem;
    min-width: 0;
  }

  .quick-search-input {
    width: 100%;
    min-width: 0;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.36rem 0.65rem;
    font-size: 0.875rem;
    line-height: 1.3;
  }

  .quick-search-input::placeholder {
    color: var(--text-muted);
  }

  .quick-search-go {
    background: var(--action);
    color: var(--action-text);
    border: 1px solid var(--action);
    padding: 0.36rem 0.7rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .main {
    flex: 1;
    padding: 1.5rem 1.25rem 3.5rem;
  }

  .main.main-answer {
    padding-top: 1rem;
  }

  .centered-col {
    max-width: 48rem;
    margin: 0 auto;
    min-width: 0;
  }

  .list-view {
    padding-top: 2rem;
    display: flex;
    flex-direction: column;
    gap: 2.25rem;
  }

  .list-view.is-searching {
    padding-top: 0.25rem;
    gap: 1.75rem;
  }

  /* The ONE bold element on landing: the search console */
  .search-console {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .landing-title {
    margin: 0;
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }

  .landing-scope {
    margin: 0;
    font-size: 0.9375rem;
    color: var(--text-muted);
    max-width: 64ch;
    line-height: 1.5;
  }

  .search-field-wrap {
    display: block;
    margin-top: 0.35rem;
  }

  .search-box {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    background: var(--surface-raised);
    border: 2px solid var(--border);
    padding: 0.35rem 0.75rem 0.35rem 0.95rem;
    min-height: 3.5rem;
    transition: border-color 110ms ease;
  }

  .search-box:focus-within {
    border-color: var(--action);
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .search-icon {
    flex-shrink: 0;
    color: var(--text-muted);
  }

  .search-input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    font-size: 1.0625rem;
    line-height: 1.4;
    padding: 0.4rem 0;
    outline: none;
  }

  .search-input::placeholder {
    color: var(--text-muted);
  }

  .search-input::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }

  .clear-btn {
    flex-shrink: 0;
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.3rem 0.65rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .clear-btn:hover {
    border-color: var(--text);
  }

  .slash-hint {
    flex-shrink: 0;
    font-family: var(--font-code);
    font-size: 0.8125rem;
    color: var(--text-muted);
    border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
    background: var(--surface-sunken);
    padding: 0.12rem 0.45rem;
    line-height: 1.3;
  }

  /* Live grouped results */
  .results-region {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
  }

  .results-status {
    margin: 0;
    font-size: 0.9rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .empty-results {
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .empty-results p {
    margin: 0;
    max-width: 60ch;
  }

  .result-groups {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .result-group {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .result-group-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.35rem;
    border-bottom: 1px solid var(--border);
  }

  .result-group-title {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--text);
  }

  .result-group-count {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .result-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .result-row {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .result-link {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem 0.5rem;
    color: inherit;
    text-decoration: none;
    transition: background-color 110ms ease;
  }

  .result-link:hover {
    background: var(--surface-raised);
  }

  .result-q-text {
    font-size: 1rem;
    font-weight: 600;
    color: var(--action);
    line-height: 1.4;
    overflow-wrap: break-word;
  }

  .result-link:hover .result-q-text {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .hit-mark {
    background: var(--surface-sunken);
    color: var(--text);
    font-weight: 700;
    padding: 0 0.12rem;
    border-bottom: 2px solid var(--action);
  }

  .result-meta {
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.9rem;
    row-gap: 0.2rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .result-match-reason {
    font-weight: 600;
    color: var(--text);
  }

  .result-snippet {
    font-size: 0.875rem;
    color: var(--text-muted);
    line-height: 1.48;
    max-width: 68ch;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  /* Quiet topic shortcuts */
  .topics-section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .topics-section.is-below-results {
    padding-top: 1.5rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .topics-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .topics-heading {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .topic-shortcuts {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 1.5rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .topic-shortcuts li {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .topic-btn {
    width: 100%;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.65rem 0.6rem;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.9rem;
    line-height: 1.35;
    transition: background-color 110ms ease, color 110ms ease;
  }

  .topic-btn:hover {
    background: var(--surface-raised);
    color: var(--action);
  }

  .topic-btn.is-active {
    background: var(--surface-raised);
    color: var(--action);
    font-weight: 700;
    box-shadow: inset 3px 0 0 var(--action);
  }

  .topic-name {
    overflow-wrap: break-word;
  }

  .topic-count {
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  .topic-shelf {
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    border-left: 3px solid var(--action);
    padding: 1rem 1.125rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .topic-shelf-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    padding-bottom: 0.45rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .topic-shelf-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
  }

  .topic-shelf-count {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .shelf-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .shelf-list li {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 32%, transparent);
  }

  .shelf-list li:last-child {
    border-bottom: 0;
  }

  .shelf-link {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.6rem 0.25rem;
    text-decoration: none;
    color: inherit;
  }

  .shelf-q-text {
    font-weight: 600;
    color: var(--action);
    line-height: 1.4;
  }

  .shelf-link:hover .shelf-q-text {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .shelf-q-meta {
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.85rem;
    row-gap: 0.15rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .core-label {
    font-weight: 700;
    color: var(--text);
  }

  /* Quiet 20 starting questions disclosure */
  .core-disclosure {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.85rem;
  }

  .core-toggle {
    background: transparent;
    color: var(--action);
    border: 1px solid var(--border);
    padding: 0.42rem 0.8rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .core-toggle:hover {
    background: var(--surface-raised);
    border-color: var(--action);
  }

  .core-panel {
    width: 100%;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    padding: 1rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .core-group-title {
    margin: 0 0 0.35rem;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .core-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .core-link {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.35rem 1rem;
    padding: 0.45rem 0;
    text-decoration: none;
    color: var(--action);
    font-weight: 600;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 30%, transparent);
  }

  .core-link:hover span:first-child {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .core-meta {
    font-size: 0.8125rem;
    font-weight: 400;
    color: var(--text-muted);
    white-space: nowrap;
  }

  /* Answer layout */
  .answer-frame {
    max-width: 48rem;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.5rem;
    align-items: start;
  }

  .answer-frame.has-aside {
    max-width: 74rem;
    grid-template-columns: minmax(0, 44rem) minmax(20rem, 26rem);
    justify-content: center;
  }

  .answer-column {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-width: 0;
  }

  .evidence-aside {
    position: sticky;
    top: 0.75rem;
    max-height: calc(100vh - 1.5rem);
    overflow-y: auto;
    min-width: 0;
  }

  .answer-header {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .topic-crumb {
    align-self: flex-start;
    background: transparent;
    border: 0;
    padding: 0;
    color: var(--action);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .topic-crumb:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .answer-title {
    margin: 0;
    font-size: 1.4rem;
    font-weight: 700;
    line-height: 1.24;
  }

  .answer-facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 1rem;
    row-gap: 0.4rem;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .fact-item {
    font-weight: 600;
  }

  .fold-all-btn {
    margin-left: auto;
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.3rem 0.7rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .fold-all-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .superseded-jump {
    background: var(--surface-raised);
    border: 1px solid var(--warn);
    border-left: 3px solid var(--warn);
    padding: 0.55rem 0.8rem;
    font-size: 0.875rem;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4rem 0.9rem;
  }

  .superseded-jump span {
    font-weight: 600;
    color: var(--warn);
  }

  .superseded-jump a {
    color: var(--action);
    font-weight: 600;
    text-underline-offset: 2px;
  }

  .exclusions-strip {
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    padding: 0.48rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .exclusions-compact {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem 0.75rem;
  }

  .exclusions-summary {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.42;
    color: var(--text);
    flex: 1 1 18rem;
  }

  .exclusions-toggle {
    flex-shrink: 0;
    background: var(--surface-raised);
    color: var(--action);
    border: 1px solid var(--border);
    padding: 0.25rem 0.6rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .exclusions-toggle:hover {
    border-color: var(--action);
  }

  .exclusions-list {
    margin: 0;
    padding: 0.45rem 0 0 1.2rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.8125rem;
    line-height: 1.48;
  }

  .exclusion-src {
    color: var(--text-muted);
    margin-left: 0.25rem;
  }

  .provenance-note {
    font-size: 0.8125rem;
    line-height: 1.42;
    color: var(--text-muted);
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .provenance-note p {
    margin: 0;
  }

  .kb-sentence-legend {
    color: var(--text);
  }

  .missing-ev-note {
    background: var(--surface-raised);
    border: 1px solid var(--warn);
    padding: 0.55rem 0.75rem;
    font-size: 0.875rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .passages-stream {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .related-block {
    margin-top: 0.75rem;
    padding-top: 1.15rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .related-heading {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .related-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .related-link {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 0.9rem;
    padding: 0.55rem 0.25rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 34%, transparent);
    text-decoration: none;
    color: var(--action);
    font-weight: 600;
  }

  .related-link:hover .related-q-text {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .related-q-meta {
    font-size: 0.8125rem;
    font-weight: 400;
    color: var(--text-muted);
    white-space: nowrap;
  }

  /* Shared utility buttons & states */
  .primary-btn {
    background: var(--action);
    color: var(--action-text);
    border: 1px solid var(--action);
    padding: 0.5rem 0.95rem;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
  }

  .secondary-btn {
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.42rem 0.85rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .link-btn {
    background: transparent;
    border: 0;
    padding: 0.15rem 0.25rem;
    color: var(--action);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .error-box {
    background: var(--surface-raised);
    border: 1px solid var(--warn);
    border-left: 4px solid var(--warn);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .error-box h1 {
    margin: 0;
    font-size: 1.25rem;
  }

  .error-box p {
    margin: 0;
    max-width: 60ch;
  }

  .error-box code {
    font-family: var(--font-code);
    font-size: 0.875rem;
    background: var(--surface-sunken);
    padding: 0.08rem 0.35rem;
  }

  .loading-text {
    color: var(--text-muted);
    padding: 2rem 0;
  }

  /* Focus ring across interactive controls */
  button:focus-visible,
  a:focus-visible,
  .quick-search-input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 820px) {
    .topic-shortcuts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 640px) {
    .topbar-inner {
      padding: 0.5rem 0.85rem;
    }

    .topbar-answer .topbar-inner {
      flex-direction: column;
      align-items: stretch;
      gap: 0.45rem;
    }

    .clinical-disclaimer-mobile {
      display: block;
      font-size: 0.78rem;
      text-align: right;
    }

    .clinical-disclaimer-desktop {
      display: none;
    }

    .back-btn {
      padding: 0.3rem 0.6rem;
      font-size: 0.8125rem;
    }

    .quick-search-form {
      max-width: none;
      flex: 0 0 auto;
    }

    .main {
      padding: 0.95rem 0.85rem 2.5rem;
    }

    .main.main-answer {
      padding-top: 0.75rem;
    }

    .list-view {
      padding-top: 0.25rem;
      gap: 1.25rem;
    }

    .landing-title {
      font-size: 1.4rem;
    }

    .search-box {
      min-height: 3rem;
      padding: 0.2rem 0.5rem 0.2rem 0.65rem;
    }

    .search-input {
      font-size: 1rem;
    }

    .slash-hint {
      display: none;
    }

    .topic-shortcuts {
      grid-template-columns: minmax(0, 1fr);
      column-gap: 0;
    }

    .topic-btn {
      padding: 0.52rem 0.35rem;
    }

    .answer-title {
      font-size: 1.25rem;
    }

    .fold-all-btn {
      margin-left: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .back-btn,
    .search-box,
    .result-link,
    .topic-btn {
      transition: none;
    }
  }
</style>
