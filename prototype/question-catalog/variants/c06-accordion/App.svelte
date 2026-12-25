<script lang="ts">
  import { tick } from 'svelte';
  import {
    go,
    loadCatalog,
    markReady,
    readHash,
    search,
    type Catalog,
    type HashState,
    type Question,
  } from '../../shared/data.js';
  import AnswerPanel from './AnswerPanel.svelte';
  import { recsLabel, splitPassages, statementDomId } from './helpers.js';

  type EvidenceRef = { passage: string; n: number };

  let catalog = $state.raw<Catalog | null>(null);
  let loadError = $state<string | null>(null);
  let view = $state.raw<HashState>(readHash());

  let query = $state(view.view === 'find' ? view.query : '');
  let coreOnly = $state(false);
  let openIds = $state<Set<string>>(new Set());
  let expandedRest = $state<Set<string>>(new Set());
  let selectedEvidence = $state<Map<string, EvidenceRef>>(new Map());

  let enteredFromList = false;
  let internalAction = false;
  let lastOpenedId: string | null = null;
  let pendingScrollId = $state<string | null>(null);
  let pendingFocusId: string | null = null;

  const topicMap = $derived(
    catalog ? new Map(catalog.topics.map((t) => [t.id, t.title])) : new Map<string, string>()
  );

  const questionMap = $derived(
    catalog ? new Map(catalog.questions.map((q) => [q.id, q])) : new Map<string, Question>()
  );

  const trimmedQuery = $derived(query.trim());

  const searchResults = $derived(
    catalog && trimmedQuery.length > 0 ? search(catalog, trimmedQuery) : []
  );

  const unknownQuestionId = $derived(
    catalog !== null && view.view === 'question' && !questionMap.has(view.id) ? view.id : null
  );

  const openQuestions = $derived(
    catalog
      ? catalog.questions.filter((q) => openIds.has(q.id))
      : []
  );

  const syncFromView = (c: Catalog, next: HashState, isExternal: boolean): void => {
    if (next.view === 'start') {
      if (isExternal) {
        query = '';
        if (openIds.size > 0) {
          openIds = new Set();
          selectedEvidence = new Map();
          if (lastOpenedId !== null) pendingFocusId = `btn-${lastOpenedId}`;
        }
      }
      return;
    }

    if (next.view === 'find') {
      query = next.query;
      if (isExternal && openIds.size > 0) {
        openIds = new Set();
        selectedEvidence = new Map();
        if (lastOpenedId !== null) pendingFocusId = `btn-${lastOpenedId}`;
      }
      return;
    }

    const q = c.questions.find((item) => item.id === next.id);
    if (isExternal) enteredFromList = false;
    if (q === undefined) {
      if (isExternal) pendingScrollId = 'unknown-question-alert';
      return;
    }

    lastOpenedId = q.id;
    if (coreOnly && !q.core) coreOnly = false;
    if (
      trimmedQuery.length > 0 &&
      !search(c, trimmedQuery).some((hit) => hit.question.id === q.id)
    ) {
      query = '';
    }

    const nextOpen = new Set(openIds);
    nextOpen.add(q.id);
    openIds = nextOpen;

    const nextEv = new Map(selectedEvidence);
    if (next.at !== null) {
      nextEv.set(q.id, next.at);
      const split = splitPassages(c, q);
      if (split.rest.some((p) => p.id === next.at!.passage)) {
        const nextRest = new Set(expandedRest);
        nextRest.add(q.id);
        expandedRest = nextRest;
      }
    } else if (isExternal) {
      nextEv.delete(q.id);
    }
    selectedEvidence = nextEv;

    if (isExternal) {
      pendingScrollId =
        next.at !== null
          ? statementDomId(q.id, next.at.passage, next.at.n)
          : `q-${q.id}`;
    }
  };

  $effect(() => {
    const onHash = (): void => {
      const next = readHash();
      const wasInternal = internalAction;
      internalAction = false;
      view = next;
      if (catalog !== null) {
        syncFromView(catalog, next, !wasInternal);
      }
    };

    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);

    void loadCatalog()
      .then((data) => {
        catalog = data;
        syncFromView(data, view, true);
      })
      .catch((err: unknown) => {
        loadError = err instanceof Error ? err.message : 'Could not load the prepared questions.';
      });

    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (catalog === null) return;
    void view;
    const scrollTarget = pendingScrollId;
    const focusTarget = pendingFocusId;

    void tick().then(() => {
      if (scrollTarget !== null) {
        pendingScrollId = null;
        const el = document.getElementById(scrollTarget);
        el?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      if (focusTarget !== null) {
        pendingFocusId = null;
        const el = document.getElementById(focusTarget);
        el?.focus();
      }
      markReady();
    });
  });

  const navigate = (next: HashState, replace: boolean): void => {
    internalAction = true;
    go(next, replace);
    if (internalAction) {
      // go() was a no-op because hash was already identical
      internalAction = false;
      view = next;
    }
  };

  const onFilterInput = (e: Event): void => {
    const val = (e.currentTarget as HTMLInputElement).value;
    query = val;
    const cleaned = val.trim();
    if (cleaned.length > 0) {
      coreOnly = false;
      navigate({ view: 'find', query: cleaned }, true);
    } else if (openIds.size === 0) {
      navigate({ view: 'start' }, true);
    }
  };

  const clearFilter = (): void => {
    query = '';
    if (openIds.size === 0) {
      navigate({ view: 'start' }, true);
    }
    document.getElementById('question-filter')?.focus();
  };

  const toggleQuestion = (q: Question): void => {
    const nextOpen = new Set(openIds);
    if (nextOpen.has(q.id)) {
      nextOpen.delete(q.id);
      openIds = nextOpen;

      const nextEv = new Map(selectedEvidence);
      nextEv.delete(q.id);
      selectedEvidence = nextEv;

      if (nextOpen.size === 0) {
        const cleaned = query.trim();
        navigate(
          cleaned.length > 0 ? { view: 'find', query: cleaned } : { view: 'start' },
          true
        );
      } else if (view.view === 'question' && view.id === q.id) {
        const remaining = [...nextOpen].at(-1)!;
        navigate({ view: 'question', id: remaining, at: selectedEvidence.get(remaining) ?? null }, true);
      }
    } else {
      const firstOpen = nextOpen.size === 0 && view.view !== 'question';
      if (firstOpen) enteredFromList = true;
      lastOpenedId = q.id;
      nextOpen.add(q.id);
      openIds = nextOpen;
      navigate({ view: 'question', id: q.id, at: selectedEvidence.get(q.id) ?? null }, !firstOpen);
    }
  };

  const closeQuestion = (qId: string): void => {
    const q = questionMap.get(qId);
    if (q !== undefined) {
      toggleQuestion(q);
      pendingFocusId = `btn-${qId}`;
    }
  };

  const closeAll = (): void => {
    openIds = new Set();
    selectedEvidence = new Map();
    const cleaned = query.trim();
    navigate(
      cleaned.length > 0 ? { view: 'find', query: cleaned } : { view: 'start' },
      true
    );
  };

  const returnToAllQuestions = (): void => {
    enteredFromList = false;
    openIds = new Set();
    selectedEvidence = new Map();
    query = '';
    coreOnly = false;
    pendingFocusId = 'question-filter';
    navigate({ view: 'start' }, false);
  };

  const backToList = (): void => {
    const returnFocus = lastOpenedId !== null ? `btn-${lastOpenedId}` : 'question-filter';
    if (enteredFromList) {
      enteredFromList = false;
      pendingFocusId = returnFocus;
      history.back();
      return;
    }
    openIds = new Set();
    selectedEvidence = new Map();
    query = '';
    pendingFocusId = returnFocus;
    navigate({ view: 'start' }, false);
  };

  const toggleRest = (qId: string): void => {
    const next = new Set(expandedRest);
    if (next.has(qId)) next.delete(qId);
    else next.add(qId);
    expandedRest = next;
  };

  const toggleEvidence = (qId: string, passageId: string, n: number): void => {
    const cur = selectedEvidence.get(qId);
    const nextEv = new Map(selectedEvidence);
    const same = cur !== undefined && cur.passage === passageId && cur.n === n;
    if (same) {
      nextEv.delete(qId);
      selectedEvidence = nextEv;
      navigate({ view: 'question', id: qId, at: null }, true);
    } else {
      const ref: EvidenceRef = { passage: passageId, n };
      nextEv.set(qId, ref);
      selectedEvidence = nextEv;
      navigate({ view: 'question', id: qId, at: ref }, true);
    }
  };

  const closeEvidence = (qId: string): void => {
    const cur = selectedEvidence.get(qId);
    const nextEv = new Map(selectedEvidence);
    nextEv.delete(qId);
    selectedEvidence = nextEv;
    navigate({ view: 'question', id: qId, at: null }, true);
    if (cur !== undefined) {
      const container = document.getElementById(statementDomId(qId, cur.passage, cur.n));
      const trigger = container?.querySelector('button');
      if (trigger instanceof HTMLElement) trigger.focus();
    }
  };

  const openRelated = (relatedId: string): void => {
    const q = questionMap.get(relatedId);
    if (q === undefined) return;
    if (coreOnly && !q.core) coreOnly = false;
    if (trimmedQuery.length > 0) query = '';
    const nextOpen = new Set(openIds);
    nextOpen.add(q.id);
    openIds = nextOpen;
    lastOpenedId = q.id;
    pendingScrollId = `q-${q.id}`;
    navigate({ view: 'question', id: q.id, at: selectedEvidence.get(q.id) ?? null }, true);
  };

  const jumpToTopic = (e: Event): void => {
    const select = e.currentTarget as HTMLSelectElement;
    const topicId = select.value;
    if (!topicId) return;
    if (trimmedQuery.length > 0) {
      query = '';
      if (openIds.size === 0) navigate({ view: 'start' }, true);
    }
    void tick().then(() => {
      document.getElementById(`topic-${topicId}`)?.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
      select.value = '';
    });
  };

  const jumpToOpen = (qId: string): void => {
    document.getElementById(`q-${qId}`)?.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && view.view === 'question' && view.at !== null) {
      e.preventDefault();
      closeEvidence(view.id);
    }
  };
</script>

<svelte:window onkeydown={onKeyDown} />

<a class="skip-link" href="#question-list">Skip to prepared questions</a>

<div class="shell">
  <header class="page-head">
    <h1>Prepared questions</h1>
    <p class="page-lead">
      75 questions from the 2022 CDC Opioid Prescribing Guideline knowledge base. Open any question in place, or keep several open to compare. Prototype for evaluation; not for clinical use.
    </p>
  </header>

  {#if loadError !== null}
    <main id="question-list" class="status-box" role="alert">
      <p>{loadError}</p>
    </main>
  {:else if catalog === null}
    <main id="question-list" class="status-box">
      <p>Loading the prepared questions.</p>
    </main>
  {:else}
    <div class="toolbar" role="region" aria-label="Filter and navigation controls">
      <div class="toolbar-primary">
        <div class="filter-field">
          <label class="sr-only" for="question-filter">Filter the 75 prepared questions</label>
          <input
            id="question-filter"
            type="search"
            value={query}
            oninput={onFilterInput}
            placeholder="Filter the 75 prepared questions"
            autocomplete="off"
          />
          {#if trimmedQuery.length > 0}
            <button type="button" class="clear-btn" onclick={clearFilter}>
              Clear filter
            </button>
          {/if}
        </div>

        <div class="scope-group" role="group" aria-label="Question set">
          <button
            type="button"
            class="scope-btn"
            class:is-active={!coreOnly && trimmedQuery.length === 0}
            aria-pressed={!coreOnly && trimmedQuery.length === 0}
            onclick={() => {
              coreOnly = false;
              if (trimmedQuery.length > 0) clearFilter();
            }}
          >
            All {catalog.counts.questions}
          </button>
          <button
            type="button"
            class="scope-btn"
            class:is-active={coreOnly && trimmedQuery.length === 0}
            aria-pressed={coreOnly && trimmedQuery.length === 0}
            onclick={() => {
              if (trimmedQuery.length > 0) query = '';
              coreOnly = true;
              if (openIds.size === 0) navigate({ view: 'start' }, true);
            }}
          >
            Core {catalog.counts.core}
          </button>
        </div>

        <label class="sr-only" for="topic-jump">Jump to topic</label>
        <select id="topic-jump" class="topic-select" onchange={jumpToTopic}>
          <option value="">Jump to topic</option>
          {#each catalog.topics as topic (topic.id)}
            <option value={topic.id}>{topic.title}</option>
          {/each}
        </select>

        {#if openQuestions.length === 1}
          <div class="inline-open-cue">
            <span class="open-count">1 open</span>
            <button type="button" class="tray-action" onclick={closeAll}>
              Close all
            </button>
          </div>
        {/if}
      </div>

      {#if trimmedQuery.length > 0 || openQuestions.length >= 2}
        <div class="toolbar-status">
          {#if trimmedQuery.length > 0}
            <span class="status-text">
              {searchResults.length}
              {searchResults.length === 1 ? 'prepared question matches' : 'prepared questions match'}
              "{trimmedQuery}"
            </span>
          {/if}

          {#if openQuestions.length >= 2}
            <div class="open-tray">
              <span class="open-count">
                Comparing {openQuestions.length} open answers
              </span>
              <div class="open-jumps">
                {#each openQuestions as oq (oq.id)}
                  <button
                    type="button"
                    class="jump-chip"
                    onclick={() => jumpToOpen(oq.id)}
                    title={oq.text}
                  >
                    {oq.text}
                  </button>
                {/each}
              </div>
              <button type="button" class="tray-action" onclick={closeAll}>
                Close all
              </button>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    {#if unknownQuestionId !== null}
      <section id="unknown-question-alert" class="not-found" role="alert">
        <p class="not-found-text">
          No prepared question matches "{unknownQuestionId}". Choose a question from the list below or return to the full catalog.
        </p>
        <button type="button" class="not-found-btn" onclick={returnToAllQuestions}>
          Return to all 75 questions
        </button>
      </section>
    {/if}

    <main id="question-list" class="ledger-main">
      {#if trimmedQuery.length > 0}
        {#if searchResults.length === 0}
          <section class="empty-state">
            <p>
              No prepared questions match "{trimmedQuery}". Try another clinical term or clear the filter to browse all 75 questions.
            </p>
            <button type="button" class="empty-btn" onclick={clearFilter}>
              Show all 75 questions
            </button>
          </section>
        {:else}
          <section class="topic-band" aria-label="Matching prepared questions">
            <header class="topic-head">
              <h2>Matching prepared questions</h2>
              <span class="topic-count">
                {searchResults.length} {searchResults.length === 1 ? 'question' : 'questions'}
              </span>
            </header>

            <div class="ledger">
              {#each searchResults as hit (hit.question.id)}
                {@const q = hit.question}
                {@const isOpen = openIds.has(q.id)}
                {@const topicTitle = topicMap.get(q.topic) ?? q.topic}
                <article
                  id="q-{q.id}"
                  class="q-item"
                  class:is-open={isOpen}
                  class:is-core={q.core}
                >
                  <h3 class="q-heading">
                    <button
                      type="button"
                      id="btn-{q.id}"
                      class="q-trigger"
                      aria-expanded={isOpen}
                      aria-controls="panel-{q.id}"
                      onclick={() => toggleQuestion(q)}
                    >
                      <span class="q-sign" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                      <span class="q-text-wrap">
                        <span class="q-text">{q.text}</span>
                        <span class="q-search-sub">
                          <span class="q-topic-inline">{topicTitle}</span>
                          {#if hit.hits > 0}
                            <span class="q-hits">
                              {hit.hits} matching {hit.hits === 1 ? 'statement' : 'statements'}
                            </span>
                          {/if}
                        </span>
                      </span>
                      <span class="q-meta">
                        {#if q.core}
                          <span class="meta-core">Core</span>
                        {/if}
                        {#if q.recs.length > 0}
                          <span class="meta-rec">{recsLabel(q.recs)}</span>
                        {/if}
                        <span class="meta-stmts">{q.counts.statements} statements</span>
                      </span>
                    </button>
                  </h3>

                  {#if isOpen}
                    <AnswerPanel
                      {catalog}
                      question={q}
                      {topicTitle}
                      isFocused={view.view === 'question' && view.id === q.id}
                      showRest={expandedRest.has(q.id)}
                      selected={selectedEvidence.get(q.id) ?? null}
                      onToggleRest={() => toggleRest(q.id)}
                      onToggleEvidence={(pid, n) => toggleEvidence(q.id, pid, n)}
                      onCloseEvidence={() => closeEvidence(q.id)}
                      onCloseAnswer={() => closeQuestion(q.id)}
                      onBackToList={backToList}
                      onOpenRelated={openRelated}
                    />
                  {/if}
                </article>
              {/each}
            </div>
          </section>
        {/if}
      {:else}
        {#each catalog.topics as topic (topic.id)}
          {@const topicQuestions = topic.questions
            .map((id) => questionMap.get(id))
            .filter((q): q is Question => q !== undefined && (!coreOnly || q.core))}
          {#if topicQuestions.length > 0}
            <section id="topic-{topic.id}" class="topic-band">
              <header class="topic-head">
                <h2>{topic.title}</h2>
                <span class="topic-count">
                  {topicQuestions.length}
                  {topicQuestions.length === 1 ? 'question' : 'questions'}
                </span>
              </header>

              <div class="ledger">
                {#each topicQuestions as q (q.id)}
                  {@const isOpen = openIds.has(q.id)}
                  <article
                    id="q-{q.id}"
                    class="q-item"
                    class:is-open={isOpen}
                    class:is-core={q.core}
                  >
                    <h3 class="q-heading">
                      <button
                        type="button"
                        id="btn-{q.id}"
                        class="q-trigger"
                        aria-expanded={isOpen}
                        aria-controls="panel-{q.id}"
                        onclick={() => toggleQuestion(q)}
                      >
                        <span class="q-sign" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                        <span class="q-text">{q.text}</span>
                        <span class="q-meta">
                          {#if q.core && !coreOnly}
                            <span class="meta-core">Core</span>
                          {/if}
                          {#if q.recs.length > 0}
                            <span class="meta-rec">{recsLabel(q.recs)}</span>
                          {/if}
                          <span class="meta-stmts">{q.counts.statements} statements</span>
                        </span>
                      </button>
                    </h3>

                    {#if isOpen}
                      <AnswerPanel
                        {catalog}
                        question={q}
                        topicTitle={topic.title}
                        isFocused={view.view === 'question' && view.id === q.id}
                        showRest={expandedRest.has(q.id)}
                        selected={selectedEvidence.get(q.id) ?? null}
                        onToggleRest={() => toggleRest(q.id)}
                        onToggleEvidence={(pid, n) => toggleEvidence(q.id, pid, n)}
                        onCloseEvidence={() => closeEvidence(q.id)}
                        onCloseAnswer={() => closeQuestion(q.id)}
                        onBackToList={backToList}
                        onOpenRelated={openRelated}
                      />
                    {/if}
                  </article>
                {/each}
              </div>
            </section>
          {/if}
        {/each}
      {/if}
    </main>
  {/if}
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

  .skip-link {
    position: absolute;
    left: -9999px;
    top: 0.5rem;
    z-index: 100;
    padding: 0.45rem 0.8rem;
    background: var(--action);
    color: var(--action-text);
    font-weight: 700;
    text-decoration: none;
  }

  .skip-link:focus {
    left: 0.75rem;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .shell {
    max-width: 58rem;
    margin: 0 auto;
    padding: 1.35rem 1.25rem 3.5rem;
  }

  .page-head {
    margin-bottom: 1rem;
  }

  .page-head h1 {
    margin: 0;
    font-size: 1.5rem;
    line-height: 1.25;
    font-weight: 700;
    color: var(--text);
  }

  .page-lead {
    margin: 0.3rem 0 0;
    font-size: 0.9063rem;
    line-height: 1.5;
    color: var(--text-muted);
    max-width: 72ch;
  }

  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--surface);
    padding: 0.55rem 0;
    border-top: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    border-bottom: 1px solid var(--border);
    margin-bottom: 1.05rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .inline-open-cue {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    margin-left: auto;
    font-size: 0.8438rem;
  }

  .toolbar-primary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.65rem;
  }

  .filter-field {
    flex: 1 1 16rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }

  .filter-field input {
    width: 100%;
    min-width: 0;
    padding: 0.42rem 0.65rem;
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    font-size: 0.9063rem;
  }

  .filter-field input::placeholder {
    color: var(--text-muted);
  }

  .filter-field input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
    border-color: var(--action);
  }

  .clear-btn {
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.42rem 0.65rem;
    font-size: 0.8438rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .clear-btn:hover {
    border-color: var(--text);
  }

  .clear-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .scope-group {
    display: inline-flex;
    border: 1px solid var(--border);
    background: var(--surface-raised);
  }

  .scope-btn {
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.42rem 0.7rem;
    font-size: 0.8438rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .scope-btn + .scope-btn {
    border-left: 1px solid var(--border);
  }

  .scope-btn.is-active {
    background: var(--action);
    color: var(--action-text);
  }

  .scope-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .topic-select {
    padding: 0.42rem 0.65rem;
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    font-family: inherit;
    font-size: 0.8438rem;
    font-weight: 600;
    max-width: 100%;
    cursor: pointer;
  }

  .topic-select:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }

  .toolbar-status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem 0.9rem;
    padding-top: 0.4rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    font-size: 0.8438rem;
  }

  .status-text {
    color: var(--text-muted);
    font-weight: 600;
  }

  .open-tray {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 0.6rem;
    flex: 1 1 auto;
    min-width: 0;
  }

  .open-count {
    font-weight: 700;
    color: var(--action);
    white-space: nowrap;
  }

  .open-jumps {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    min-width: 0;
    flex: 1 1 auto;
  }

  .jump-chip {
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    padding: 0.15rem 0.5rem;
    font-size: 0.8125rem;
    max-width: 18rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .jump-chip:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .jump-chip:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 1px;
  }

  .tray-action {
    background: transparent;
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.18rem 0.55rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .tray-action:hover {
    border-color: var(--text);
  }

  .tray-action:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .not-found {
    margin-bottom: 1rem;
    padding: 0.85rem 1rem;
    background: var(--surface-raised);
    border: 1px solid var(--warn);
    border-left: 4px solid var(--warn);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem 1rem;
    scroll-margin-top: 6rem;
  }

  .not-found-text {
    margin: 0;
    font-size: 0.9063rem;
    color: var(--text);
    max-width: 64ch;
  }

  .not-found-btn,
  .empty-btn {
    background: var(--action);
    color: var(--action-text);
    border: 1px solid var(--action);
    padding: 0.35rem 0.8rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .not-found-btn:focus-visible,
  .empty-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .empty-state,
  .status-box {
    padding: 1.5rem 1rem;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .empty-state p,
  .status-box p {
    margin: 0 0 0.75rem;
    color: var(--text);
    max-width: 64ch;
  }

  .ledger-main {
    display: flex;
    flex-direction: column;
    gap: 1.6rem;
  }

  .topic-band {
    scroll-margin-top: 3.85rem;
  }

  .topic-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.4rem;
    border-bottom: 2px solid var(--border);
  }

  .topic-head h2 {
    margin: 0;
    font-size: 1.0625rem;
    line-height: 1.3;
    font-weight: 700;
    color: var(--text);
  }

  .topic-count {
    font-size: 0.8438rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .ledger {
    display: flex;
    flex-direction: column;
  }

  .q-item {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    scroll-margin-top: 3.85rem;
    min-width: 0;
  }

  .q-item.is-open {
    margin: 0.4rem 0;
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    border-left: 4px solid var(--action);
  }

  .q-heading {
    margin: 0;
    font-size: inherit;
    font-weight: inherit;
  }

  .q-trigger {
    width: 100%;
    display: grid;
    grid-template-columns: 1.4rem minmax(0, 1fr) auto;
    gap: 0.25rem 0.65rem;
    align-items: baseline;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.65rem 0.45rem;
    cursor: pointer;
  }

  .q-trigger:hover {
    background: var(--surface-raised);
  }

  .q-item.is-open .q-trigger {
    padding: 0.7rem 1.15rem 0.62rem 0.9rem;
    background: color-mix(in srgb, var(--action) 6%, var(--surface-raised));
  }

  .q-trigger:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .q-sign {
    font-size: 1.1rem;
    line-height: 1;
    font-weight: 700;
    color: var(--action);
    text-align: center;
  }

  .q-text-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
  }

  .q-text {
    font-size: 0.9688rem;
    line-height: 1.38;
    font-weight: 450;
    color: var(--text);
    overflow-wrap: break-word;
  }

  .q-item.is-core .q-text,
  .q-item.is-open .q-text {
    font-weight: 600;
  }

  .q-search-sub {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .q-hits {
    color: var(--action);
    font-weight: 600;
  }

  .q-meta {
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: 0.75rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .meta-core {
    color: var(--text);
    font-weight: 600;
  }

  .meta-rec {
    color: var(--text);
    font-weight: 500;
  }

  @media (max-width: 48rem) {
    .shell {
      padding: 0.9rem 0.75rem 2.5rem;
    }

    .page-head h1 {
      font-size: 1.3125rem;
    }

    .toolbar {
      position: static;
      padding: 0.6rem 0;
      margin-bottom: 0.9rem;
    }

    .filter-field {
      flex-basis: 100%;
    }

    .scope-group {
      flex: 0 0 auto;
    }

    .topic-select {
      flex: 1 1 9rem;
      min-width: 0;
    }

    .inline-open-cue {
      margin-left: 0;
    }

    .jump-chip {
      max-width: 100%;
    }

    .topic-band,
    .q-item,
    .not-found {
      scroll-margin-top: 0.75rem;
    }

    .q-trigger {
      grid-template-columns: 1.25rem minmax(0, 1fr);
      padding: 0.65rem 0.25rem;
    }

    .q-item.is-open .q-trigger {
      padding: 0.75rem 0.75rem 0.65rem 0.6rem;
    }

    .q-meta {
      grid-column: 2;
      justify-content: flex-start;
      flex-wrap: wrap;
      gap: 0.2rem 0.75rem;
      margin-top: 0.15rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    * {
      scroll-behavior: auto !important;
      transition: none !important;
      animation: none !important;
    }
  }
</style>
