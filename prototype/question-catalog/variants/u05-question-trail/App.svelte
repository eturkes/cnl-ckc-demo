<script lang="ts">
  import {
    go,
    loadCatalog,
    markReady,
    readHash,
    type Catalog,
    type HashState,
  } from '../../shared/data.js';
  import AnswerColumn from './AnswerColumn.svelte';
  import EvidenceColumn from './EvidenceColumn.svelte';
  import IndexDesk from './IndexDesk.svelte';
  import TrailCompanion from './TrailCompanion.svelte';
  import { questionOf } from './trail.js';

  const initialHash = readHash();
  let catalog = $state.raw<Catalog | null>(null);
  let loadError = $state<string | null>(null);
  let view = $state.raw<HashState>(initialHash);

  /** Ordered sequence of open question IDs forming the horizontal trail. */
  let trail = $state<string[]>([]);
  let activeStepIndex = $state(0);
  let lastFindQuery = $state(initialHash.view === 'find' ? initialHash.query : '');
  let filterText = $state(initialHash.view === 'find' ? initialHash.query : '');
  let jumpRequest = $state<{ passageId: string; seq: number } | null>(null);
  let jumpSeq = 0;

  let trailTrackEl = $state<HTMLElement>();
  let crumbsEl = $state<HTMLElement>();
  let filterInputEl = $state<HTMLInputElement>();
  let fromPopstate = false;
  let hasSettledOnce = false;

  const syncFromHash = (isPop: boolean): void => {
    fromPopstate = isPop;
    const next = readHash();
    view = next;
    if (next.view === 'find') {
      filterText = next.query;
      lastFindQuery = next.query;
    } else if (next.view === 'start') {
      filterText = '';
    }
  };

  $effect(() => {
    const onHash = () => syncFromHash(false);
    const onPop = () => syncFromHash(true);
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onPop);
    void loadCatalog()
      .then((data) => {
        catalog = data;
      })
      .catch((err: unknown) => {
        loadError = err instanceof Error ? err.message : 'Unable to load the question catalog.';
      });
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onPop);
    };
  });

  // Reconcile the horizontal trail array whenever `view` or `catalog` updates.
  $effect(() => {
    const c = catalog;
    const v = view;
    if (c === null) return;
    if (v.view !== 'question') {
      if (trail.length > 0) trail = [];
      activeStepIndex = 0;
      fromPopstate = false;
      return;
    }
    const q = questionOf(c, v.id);
    if (q === undefined) {
      if (trail.length > 0) trail = [];
      activeStepIndex = 0;
      fromPopstate = false;
      return;
    }
    const existingIdx = trail.indexOf(q.id);
    if (existingIdx >= 0) {
      activeStepIndex = existingIdx;
      if (fromPopstate && existingIdx < trail.length - 1) {
        trail = trail.slice(0, existingIdx + 1);
      }
    } else {
      trail = [q.id];
      activeStepIndex = 0;
    }
    fromPopstate = false;
  });

  // Scroll the desktop horizontal trail track to frame the active column and right pane.
  $effect(() => {
    const c = catalog;
    const v = view;
    const count = trail.length;
    const active = activeStepIndex;
    if (c === null) return;
    void v;
    void count;
    void active;

    const scrollTrack = (): void => {
      if (crumbsEl !== undefined && v.view === 'question') {
        crumbsEl.scrollLeft = crumbsEl.scrollWidth;
      }
      if (trailTrackEl !== undefined && v.view === 'question' && innerWidth >= 900) {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const behavior: ScrollBehavior = !hasSettledOnce || reduced ? 'instant' : 'smooth';
        if (active === count - 1) {
          trailTrackEl.scrollTo({ left: trailTrackEl.scrollWidth, behavior });
        } else {
          // Reveal an earlier column cleanly beside its stacked ancestor spines.
          const targetLeft = Math.max(0, active * 680);
          trailTrackEl.scrollTo({ left: targetLeft, behavior });
        }
      }
    };

    requestAnimationFrame(() => {
      scrollTrack();
      hasSettledOnce = true;
      markReady();
    });
  });

  const activeQuestion = $derived(
    catalog !== null && view.view === 'question' ? questionOf(catalog, view.id) : undefined,
  );
  const isUnknownQuestion = $derived(
    catalog !== null && view.view === 'question' && activeQuestion === undefined,
  );
  const activeEvidence = $derived(view.view === 'question' ? view.at : null);

  const openFromIndex = (id: string): void => {
    trail = [id];
    activeStepIndex = 0;
    go({ view: 'question', id, at: null });
  };

  const openStarterChain = (ids: string[]): void => {
    if (ids.length === 0) return;
    trail = [...ids];
    activeStepIndex = ids.length - 1;
    go({ view: 'question', id: ids[ids.length - 1]!, at: null });
  };

  const followQuestion = (targetId: string, fromStep: number): void => {
    const existing = trail.indexOf(targetId);
    if (existing >= 0) {
      activeStepIndex = existing;
      go({ view: 'question', id: targetId, at: null });
      return;
    }
    const nextTrail = [...trail.slice(0, fromStep + 1), targetId];
    trail = nextTrail;
    activeStepIndex = nextTrail.length - 1;
    go({ view: 'question', id: targetId, at: null });
  };

  const focusStep = (index: number): void => {
    const qid = trail[index];
    if (qid === undefined) return;
    activeStepIndex = index;
    go({ view: 'question', id: qid, at: null });
  };

  const closeStepFrom = (index: number): void => {
    if (index <= 0) {
      returnToList();
      return;
    }
    const nextTrail = trail.slice(0, index);
    const fallback = nextTrail[nextTrail.length - 1]!;
    trail = nextTrail;
    activeStepIndex = nextTrail.length - 1;
    go({ view: 'question', id: fallback, at: null });
  };

  const openEvidence = (stepIndex: number, passageId: string, n: number): void => {
    const qid = trail[stepIndex];
    if (qid === undefined) return;
    const changingQuestion = activeStepIndex !== stepIndex || (view.view === 'question' && view.id !== qid);
    activeStepIndex = stepIndex;
    // Replacing within the same question keeps browser Back returning straight to the previous step or list.
    go({ view: 'question', id: qid, at: { passage: passageId, n } }, !changingQuestion);
  };

  const closeEvidence = (): void => {
    if (view.view !== 'question' || view.at === null) return;
    const prevKey = `${view.at.passage}:${view.at.n}`;
    go({ view: 'question', id: view.id, at: null }, true);
    queueMicrotask(() => {
      const btn = document.querySelector<HTMLElement>(`[data-stmt-key="${CSS.escape(prevKey)}"]`);
      btn?.focus();
    });
  };

  const returnToList = (): void => {
    trail = [];
    activeStepIndex = 0;
    if (lastFindQuery.trim().length > 0) {
      filterText = lastFindQuery;
      go({ view: 'find', query: lastFindQuery });
    } else {
      filterText = '';
      go({ view: 'start' });
    }
  };

  const goAllQuestions = (): void => {
    trail = [];
    activeStepIndex = 0;
    lastFindQuery = '';
    filterText = '';
    go({ view: 'start' });
  };

  const stepBack = (): void => {
    if (view.view !== 'question') {
      goAllQuestions();
      return;
    }
    if (view.at !== null) {
      closeEvidence();
      return;
    }
    if (activeStepIndex > 0) {
      closeStepFrom(activeStepIndex);
      return;
    }
    returnToList();
  };

  const onFilterInput = (e: Event): void => {
    const val = (e.currentTarget as HTMLInputElement).value;
    filterText = val;
    const trimmed = val.trim();
    lastFindQuery = trimmed;
    if (trimmed.length === 0) {
      go({ view: 'start' }, true);
    } else {
      go({ view: 'find', query: trimmed }, true);
    }
  };

  const clearFilter = (): void => {
    filterText = '';
    lastFindQuery = '';
    go({ view: 'start' }, true);
    queueMicrotask(() => filterInputEl?.focus());
  };

  const jumpToPassage = (passageId: string): void => {
    jumpSeq += 1;
    jumpRequest = { passageId, seq: jumpSeq };
  };

  const onWindowKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && view.view === 'question' && view.at !== null) {
      e.preventDefault();
      closeEvidence();
      return;
    }
    if (
      e.key === '/' &&
      view.view !== 'question' &&
      !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
    ) {
      e.preventDefault();
      filterInputEl?.focus();
    }
  };

  const backButtonLabel = $derived.by(() => {
    if (view.view !== 'question') return 'Back';
    if (view.at !== null) return 'Back to answer';
    if (activeStepIndex > 0) return `Back to step ${activeStepIndex}`;
    return lastFindQuery.trim().length > 0 ? 'Back to results' : 'Back to questions';
  });
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class="app-shell" class:in-trail={view.view === 'question'}>
  <header class="trail-bar">
    {#if view.view === 'question'}
      <div class="bar-left">
        <button type="button" class="back-btn" onclick={stepBack}>
          {backButtonLabel}
        </button>
      </div>

      <nav class="trail-crumbs" aria-label="Question trail" bind:this={crumbsEl}>
        <ol class="crumb-list">
          <li>
            <button type="button" class="crumb-btn" onclick={goAllQuestions}>
              All 75 questions
            </button>
          </li>

          {#if catalog !== null}
            {#each trail as qid, idx (qid)}
              {@const stepQ = questionOf(catalog, qid)}
              {#if stepQ !== undefined}
                <li class="crumb-sep" aria-hidden="true">/</li>
                <li>
                  <button
                    type="button"
                    class="crumb-btn"
                    class:crumb-active={idx === activeStepIndex && activeEvidence === null}
                    aria-current={idx === activeStepIndex && activeEvidence === null
                      ? 'page'
                      : undefined}
                    onclick={() => focusStep(idx)}
                  >
                    {#if trail.length > 1}
                      <span class="crumb-num">{idx + 1}.</span>
                    {/if}
                    <span class="crumb-text">{stepQ.text}</span>
                  </button>
                </li>
              {/if}
            {/each}
          {/if}

          {#if activeEvidence !== null}
            <li class="crumb-sep" aria-hidden="true">/</li>
            <li>
              <span class="crumb-current" aria-current="page">
                Evidence (sentence {activeEvidence.n})
              </span>
            </li>
          {/if}
        </ol>
      </nav>
    {:else}
      <div class="bar-brand">
        <button type="button" class="brand-btn" onclick={goAllQuestions}>
          Prepared questions
        </button>
      </div>

      <div class="filter-wrap">
        <label class="sr-only" for="question-filter">Filter the 75 prepared questions</label>
        <input
          id="question-filter"
          bind:this={filterInputEl}
          type="search"
          class="filter-input"
          value={filterText}
          oninput={onFilterInput}
          placeholder="Filter 75 prepared questions"
          autocomplete="off"
        />
        {#if filterText.trim().length > 0}
          <button type="button" class="filter-clear-btn" onclick={clearFilter}>Clear</button>
        {/if}
      </div>
    {/if}

    <p class="bar-disclaimer">Demonstration only. Not for clinical use.</p>
  </header>

  <main class="workspace">
    {#if loadError !== null}
      <section class="status-panel" aria-live="polite">
        <h1>Could not load prepared questions</h1>
        <p>{loadError}</p>
      </section>
    {:else if catalog === null}
      <section class="status-panel" aria-live="polite">
        <p>Loading the 75 prepared questions.</p>
      </section>
    {:else if view.view === 'start' || view.view === 'find'}
      <IndexDesk
        {catalog}
        query={view.view === 'find' ? view.query : ''}
        onOpenQuestion={openFromIndex}
        onOpenChain={openStarterChain}
        onClearQuery={clearFilter}
      />
    {:else if isUnknownQuestion}
      <section class="unknown-panel" aria-label="Unknown question">
        <h1>Question not found</h1>
        <p class="unknown-copy">
          No prepared question has the identifier <code>{view.id}</code>.
        </p>
        <button type="button" class="return-primary-btn" onclick={goAllQuestions}>
          Return to all 75 questions
        </button>
      </section>
    {:else if activeQuestion !== undefined}
      <div
        class="trail-track"
        class:mobile-evidence={activeEvidence !== null}
        class:multi-step={trail.length > 1}
        class:has-evidence={activeEvidence !== null}
        bind:this={trailTrackEl}
      >
        <button
          type="button"
          class="origin-spine"
          aria-label="Return to the 75 prepared questions index"
          onclick={returnToList}
        >
          <span class="origin-spine-count">{catalog.counts.questions}</span>
          <span class="origin-spine-text">Prepared questions</span>
        </button>

        {#each trail as qid, idx (qid)}
          {@const q = questionOf(catalog, qid)}
          {#if q !== undefined}
            <div
              class="answer-slot"
              class:is-active-slot={idx === activeStepIndex}
              class:mobile-hidden={idx !== activeStepIndex || activeEvidence !== null}
              style:--step-offset={`${44 + idx * 44}px`}
              style:--step-z={20 + idx * 10}
            >
              <AnswerColumn
                {catalog}
                question={q}
                stepIndex={idx}
                trailLength={trail.length}
                isActive={idx === activeStepIndex}
                trailIds={trail}
                selectedEvidence={idx === activeStepIndex ? activeEvidence : null}
                jumpRequest={idx === activeStepIndex ? jumpRequest : null}
                onFocusStep={() => focusStep(idx)}
                onCloseStep={() => closeStepFrom(idx)}
                onOpenEvidence={(pid, n) => openEvidence(idx, pid, n)}
                onFollow={(targetId) => followQuestion(targetId, idx)}
              />
            </div>
          {/if}
        {/each}

        {#if activeEvidence !== null}
          <div class="right-slot evidence-slot">
            <EvidenceColumn
              {catalog}
              question={activeQuestion}
              passageId={activeEvidence.passage}
              sentenceN={activeEvidence.n}
              onClose={closeEvidence}
            />
          </div>
        {:else}
          <div class="right-slot companion-slot">
            <TrailCompanion
              {catalog}
              question={activeQuestion}
              trailIds={trail}
              onFollow={(targetId) => followQuestion(targetId, activeStepIndex)}
              onJumpPassage={jumpToPassage}
            />
          </div>
        {/if}
      </div>
    {/if}
  </main>
</div>

<style>
  .app-shell {
    --rail-h: 3.35rem;
    display: flex;
    flex-direction: column;
    height: 100dvh;
    width: 100%;
    max-width: 100%;
    overflow: hidden;
    background: var(--surface);
    color: var(--text);
  }

  .trail-bar {
    flex: 0 0 auto;
    min-height: var(--rail-h);
    padding: 0.45rem 0.9rem;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }

  .bar-left,
  .bar-brand {
    flex: 0 0 auto;
  }

  .brand-btn {
    padding: 0.3rem 0.45rem;
    border: none;
    border-radius: 0.2rem;
    background: transparent;
    color: var(--text);
    font-family: var(--font-prose);
    font-size: 1.05rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .brand-btn:hover {
    color: var(--action);
  }

  .back-btn {
    min-height: 2.25rem;
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.25rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .back-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .filter-wrap {
    flex: 1 1 24rem;
    max-width: 34rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }

  .filter-input {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 2.25rem;
    padding: 0.35rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.25rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.9rem;
  }

  .filter-input::placeholder {
    color: var(--text-muted);
  }

  .filter-clear-btn {
    flex: 0 0 auto;
    min-height: 2.25rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 0.25rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.84375rem;
    font-weight: 600;
    cursor: pointer;
  }

  .filter-clear-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .trail-crumbs {
    flex: 1 1 auto;
    min-width: 0;
    overflow-x: auto;
  }

  .crumb-list {
    margin: 0;
    padding: 0.1rem 0;
    list-style: none;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
  }

  .crumb-sep {
    color: var(--text-muted);
    font-size: 0.84375rem;
    user-select: none;
  }

  .crumb-btn {
    max-width: 20rem;
    display: inline-flex;
    align-items: baseline;
    gap: 0.25rem;
    padding: 0.28rem 0.5rem;
    border: 1px solid transparent;
    border-radius: 0.2rem;
    background: transparent;
    color: var(--action);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .crumb-btn:hover {
    background: var(--surface-raised);
    border-color: color-mix(in srgb, var(--border) 60%, transparent);
  }

  .crumb-btn.crumb-active {
    background: var(--surface-raised);
    border-color: var(--border);
    color: var(--text);
  }

  .crumb-num {
    flex: 0 0 auto;
    color: var(--text-muted);
  }

  .crumb-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .crumb-current {
    padding: 0.28rem 0.5rem;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text);
  }

  .bar-disclaimer {
    flex: 0 0 auto;
    margin: 0 0 0 auto;
    font-size: 0.8125rem;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .workspace {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    width: 100%;
    overflow: hidden;
  }

  .trail-track {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    width: 100%;
    height: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    background: var(--surface);
  }

  .origin-spine {
    flex: 0 0 44px;
    width: 44px;
    height: 100%;
    position: sticky;
    left: 0;
    z-index: 10;
    border: none;
    background: var(--surface);
    color: var(--text);
    padding: 0.9rem 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.55rem;
    cursor: pointer;
  }

  .origin-spine:hover {
    background: var(--surface-sunken);
    color: var(--action);
  }

  .origin-spine-count {
    font-size: 0.78125rem;
    font-weight: 700;
    color: var(--action);
    line-height: 1;
  }

  .origin-spine-text {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 0.875rem;
    font-weight: 700;
    white-space: nowrap;
  }

  .answer-slot {
    flex: 0 0 clamp(540px, 57vw, 736px);
    height: 100%;
    display: flex;
    position: sticky;
    left: var(--step-offset, 44px);
    z-index: var(--step-z, 20);
  }

  .trail-track.has-evidence .answer-slot {
    flex: 0 0 clamp(500px, 53vw, 680px);
  }

  .trail-track.multi-step .answer-slot {
    flex: 0 0 clamp(540px, 56vw, 720px);
  }

  .answer-slot > :global(.answer-column) {
    width: 100%;
    height: 100%;
  }

  .right-slot {
    flex: 1 0 clamp(360px, 37vw, 556px);
    height: 100%;
    overflow-y: auto;
    position: relative;
    z-index: 90;
    background: var(--surface-sunken);
  }

  .right-slot > :global(*) {
    min-height: 100%;
  }

  .status-panel,
  .unknown-panel {
    max-width: 38rem;
    padding: 2.25rem 1.5rem;
  }

  .unknown-panel h1,
  .status-panel h1 {
    margin: 0 0 0.6rem;
    font-family: var(--font-prose);
    font-size: 1.5rem;
    font-weight: 600;
  }

  .unknown-copy {
    margin: 0 0 1.15rem;
    font-size: 0.95rem;
    color: var(--text-muted);
  }

  .unknown-copy code {
    font-family: var(--font-code);
    color: var(--text);
  }

  .return-primary-btn {
    min-height: 2.4rem;
    padding: 0.45rem 0.9rem;
    border: 1px solid var(--action);
    border-radius: 0.25rem;
    background: var(--action);
    color: var(--action-text);
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
  }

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

  button:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 1120px) {
    .bar-disclaimer {
      display: none;
    }
  }

  @media (max-width: 899px) {
    .app-shell {
      height: auto;
      min-height: 100dvh;
      overflow: visible;
    }

    .trail-bar {
      position: sticky;
      top: 0;
      z-index: 100;
      flex-wrap: wrap;
      gap: 0.45rem 0.6rem;
      padding: 0.55rem 0.85rem;
    }

    .bar-brand {
      width: 100%;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
    }

    .brand-btn {
      padding-left: 0;
    }

    .filter-wrap {
      flex: 1 1 100%;
      max-width: none;
    }

    .trail-crumbs {
      flex: 1 1 100%;
      border-top: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
      padding-top: 0.35rem;
    }

    .crumb-btn {
      max-width: 10.5rem;
      padding: 0.2rem 0.35rem;
      font-size: 0.8125rem;
    }

    .crumb-current {
      padding: 0.2rem 0.3rem;
      font-size: 0.8125rem;
    }

    .workspace {
      overflow: visible;
    }

    .trail-track {
      display: block;
      height: auto;
      overflow: visible;
    }

    .origin-spine {
      display: none;
    }

    .answer-slot {
      display: block;
      position: static;
      flex: none;
      width: 100%;
      height: auto;
    }

    .answer-slot.mobile-hidden {
      display: none;
    }

    .companion-slot {
      display: none;
    }

    .right-slot.evidence-slot {
      display: block;
      flex: none;
      width: 100%;
      height: auto;
      overflow: visible;
    }
  }
</style>
