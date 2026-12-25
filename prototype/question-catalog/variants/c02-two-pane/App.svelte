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
  } from '../../shared/data.js';
  import AnswerView from './AnswerView.svelte';
  import EvidencePane from './EvidencePane.svelte';
  import { buildAnswerModel, statementKey } from './model.js';
  import StartView from './StartView.svelte';
  import TopicTree from './TopicTree.svelte';

  let catalog = $state.raw<Catalog | null>(null);
  let loadError = $state<string | null>(null);
  let view = $state.raw<HashState>(readHash());

  let query = $state(view.view === 'find' ? view.query : '');
  let scope = $state<'all' | 'core'>('all');
  let drawerOpen = $state(false);
  let lastListView = $state<HashState>(
    view.view === 'find' ? view : { view: 'start' },
  );

  let theme = $state<'light' | 'dark'>(
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  let topicsBtnEl = $state<HTMLButtonElement | undefined>(undefined);
  let drawerEl = $state<HTMLElement | undefined>(undefined);
  let evidencePaneRef = $state<{ focusClose: () => void } | undefined>(undefined);
  let mainEl = $state<HTMLElement | undefined>(undefined);

  $effect(() => {
    const onHash = (): void => {
      const next = readHash();
      view = next;
      if (next.view === 'find') {
        query = next.query;
        lastListView = next;
      } else if (next.view === 'start') {
        query = '';
        lastListView = { view: 'start' };
      }
    };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog()
      .then((data) => {
        catalog = data;
      })
      .catch((err: unknown) => {
        loadError = err instanceof Error ? err.message : 'Unable to load catalog data.';
      });
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (catalog === null && loadError === null) return;
    void view;
    void tick().then(markReady);
  });

  const activeQuestion = $derived.by(() => {
    if (catalog === null || view.view !== 'question') return null;
    return catalog.questions.find((q) => q.id === view.id) ?? null;
  });

  const unknownQuestionId = $derived(
    catalog !== null && view.view === 'question' && activeQuestion === null ? view.id : null,
  );

  // If the active question is not in the current filter results, clear the stale filter
  // so the left topic tree always highlights the active question.
  $effect(() => {
    if (catalog === null || activeQuestion === null) return;
    const trimmed = query.trim();
    if (trimmed.length === 0) return;
    const matches = search(catalog, trimmed);
    if (!matches.some((m) => m.question.id === activeQuestion.id)) {
      query = '';
    }
  });

  const answerModel = $derived.by(() => {
    if (catalog === null || activeQuestion === null) return null;
    return buildAnswerModel(catalog, activeQuestion);
  });

  const selectedKey = $derived.by(() => {
    if (view.view !== 'question' || view.at === null) return null;
    return statementKey(view.at.passage, view.at.n);
  });

  const hasEvidence = $derived(
    activeQuestion !== null && view.view === 'question' && view.at !== null,
  );

  const evidenceEntry = $derived.by(() => {
    if (answerModel === null || selectedKey === null) return null;
    return answerModel.lookup.get(selectedKey) ?? null;
  });

  const activeTopicTitle = $derived.by(() => {
    if (catalog === null || activeQuestion === null) return null;
    return catalog.topics.find((t) => t.id === activeQuestion.topic)?.title ?? null;
  });

  const backLabel = $derived(
    lastListView.view === 'find' && lastListView.query.trim().length > 0
      ? 'Back to search results'
      : 'Return to question list',
  );

  const handleQueryChange = (next: string): void => {
    query = next;
    if (next.trim().length === 0) {
      lastListView = { view: 'start' };
      go({ view: 'start' }, true);
    } else {
      const target: HashState = { view: 'find', query: next };
      lastListView = target;
      go(target, true);
    }
  };

  const handleSelectQuestion = (id: string): void => {
    drawerOpen = false;
    go({ view: 'question', id, at: null }, false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGoHome = (): void => {
    drawerOpen = false;
    query = '';
    lastListView = { view: 'start' };
    go({ view: 'start' }, false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBackToList = (): void => {
    drawerOpen = false;
    go(lastListView, false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectStatement = (passage: string, n: number): void => {
    if (view.view !== 'question') return;
    go({ view: 'question', id: view.id, at: { passage, n } }, false);
    void tick().then(() => {
      evidencePaneRef?.focusClose();
    });
  };

  const handleCloseEvidence = (): void => {
    if (view.view !== 'question') return;
    const prevKey = selectedKey;
    go({ view: 'question', id: view.id, at: null }, false);
    if (prevKey !== null) {
      void tick().then(() => {
        const escaped = CSS.escape(prevKey);
        const trigger = mainEl?.querySelector<HTMLButtonElement>(
          `[data-stmt-key="${escaped}"] button.inspect-btn`,
        );
        trigger?.focus();
      });
    }
  };

  const handleToggleTheme = (): void => {
    theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
  };

  const handleOpenDrawer = (): void => {
    drawerOpen = true;
    void tick().then(() => {
      drawerEl?.querySelector<HTMLButtonElement>('button.close-drawer-btn')?.focus();
    });
  };

  const handleCloseDrawer = (): void => {
    drawerOpen = false;
    void tick().then(() => {
      topicsBtnEl?.focus();
    });
  };

  const handleWindowKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    if (drawerOpen) {
      event.preventDefault();
      handleCloseDrawer();
    } else if (hasEvidence) {
      event.preventDefault();
      handleCloseEvidence();
    }
  };
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="skip-links">
  <a href="#main-workspace">Skip to main content</a>
  {#if hasEvidence}
    <a href="#evidence-column">Skip to evidence</a>
  {/if}
</div>

{#if loadError !== null}
  <main id="main-workspace" class="status-screen">
    <h1>Unable to load prepared questions</h1>
    <p>{loadError}</p>
  </main>
{:else if catalog === null}
  <main id="main-workspace" class="status-screen">
    <p>Loading prepared questions.</p>
  </main>
{:else}
  <header class="mobile-bar">
    <button
      type="button"
      class="topics-toggle-btn"
      aria-expanded={drawerOpen}
      aria-controls="mobile-topic-drawer"
      bind:this={topicsBtnEl}
      onclick={() => (drawerOpen ? handleCloseDrawer() : handleOpenDrawer())}
    >
      {drawerOpen ? 'Close topics' : 'Topics'}
    </button>
    <a
      class="mobile-title"
      href="#start"
      onclick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        handleGoHome();
      }}
    >
      {activeTopicTitle ?? 'CDC 2022 opioid reference'}
    </a>
  </header>

  {#if drawerOpen}
    <div
      class="drawer-backdrop"
      role="presentation"
      onclick={handleCloseDrawer}
    ></div>
    <div
      id="mobile-topic-drawer"
      class="mobile-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Guideline topic tree"
      bind:this={drawerEl}
    >
      <TopicTree
        {catalog}
        activeQuestionId={activeQuestion?.id ?? null}
        {query}
        {scope}
        {theme}
        isDrawer={true}
        onQueryChange={handleQueryChange}
        onScopeChange={(s) => (scope = s)}
        onSelectQuestion={handleSelectQuestion}
        onGoHome={handleGoHome}
        onToggleTheme={handleToggleTheme}
        onCloseDrawer={handleCloseDrawer}
      />
    </div>
  {/if}

  <div class="workbench" class:has-evidence={hasEvidence}>
    <aside class="left-pane" aria-label="Guideline topic tree">
      <TopicTree
        {catalog}
        activeQuestionId={activeQuestion?.id ?? null}
        {query}
        {scope}
        {theme}
        onQueryChange={handleQueryChange}
        onScopeChange={(s) => (scope = s)}
        onSelectQuestion={handleSelectQuestion}
        onGoHome={handleGoHome}
        onToggleTheme={handleToggleTheme}
      />
    </aside>

    <main id="main-workspace" class="center-pane" bind:this={mainEl}>
      {#if unknownQuestionId !== null}
        <section class="unknown-box" aria-labelledby="unknown-heading">
          <h1 id="unknown-heading">Prepared question not found</h1>
          <p>No prepared question matches "{unknownQuestionId}".</p>
          <p>
            Select a question from the topic tree or return to the starting list of
            {catalog.counts.questions} prepared questions.
          </p>
          <div class="unknown-actions">
            <button type="button" class="primary-btn" onclick={handleGoHome}>
              Return to question list
            </button>
            <button
              type="button"
              class="secondary-btn mobile-only"
              onclick={handleOpenDrawer}
            >
              Open topic tree
            </button>
          </div>
        </section>
      {:else if activeQuestion !== null && answerModel !== null}
        <AnswerView
          {catalog}
          question={activeQuestion}
          model={answerModel}
          {selectedKey}
          hasEvidenceOpen={hasEvidence}
          {backLabel}
          onBack={handleBackToList}
          onSelectStatement={handleSelectStatement}
          onSelectQuestion={handleSelectQuestion}
        />
      {:else}
        <StartView
          {catalog}
          mode={view.view === 'find' ? 'find' : 'start'}
          {query}
          onQueryChange={handleQueryChange}
          onSelectQuestion={handleSelectQuestion}
          onOpenDrawer={handleOpenDrawer}
        />
      {/if}
    </main>

    {#if hasEvidence}
      <div
        class="evidence-backdrop"
        role="presentation"
        onclick={handleCloseEvidence}
      ></div>
      <div id="evidence-column" class="right-pane">
        <EvidencePane
          {catalog}
          entry={evidenceEntry}
          missingRef={selectedKey}
          onClose={handleCloseEvidence}
          bind:this={evidencePaneRef}
        />
      </div>
    {/if}
  </div>
{/if}

<style>
  .skip-links {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 100;
    display: flex;
    gap: 0.4rem;
    padding: 0.35rem;
    pointer-events: none;
  }

  .skip-links a {
    position: absolute;
    left: -9999px;
    padding: 0.4rem 0.65rem;
    background: var(--action);
    color: var(--action-text);
    font-size: 0.85rem;
    font-weight: 700;
    text-decoration: none;
    pointer-events: auto;
  }

  .skip-links a:focus {
    position: static;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .status-screen {
    padding: 2rem;
    max-width: 44rem;
  }

  .mobile-bar {
    display: none;
  }

  .drawer-backdrop,
  .mobile-drawer,
  .evidence-backdrop {
    display: none;
  }

  .workbench {
    display: grid;
    grid-template-columns: 16.5rem minmax(0, 1fr);
    min-height: 100vh;
    background: var(--surface-raised);
  }

  .workbench.has-evidence {
    grid-template-columns: 14.5rem minmax(0, 1fr) 23.5rem;
  }

  .left-pane {
    position: sticky;
    top: 0;
    height: 100vh;
    overflow: hidden;
    border-right: 1px solid var(--border);
    background: var(--surface-sunken);
  }

  .center-pane {
    min-width: 0;
    background: var(--surface-raised);
  }

  .right-pane {
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    border-left: 1px solid var(--border);
    background: var(--surface-raised);
  }

  .unknown-box {
    max-width: 40rem;
    padding: 2rem 1.75rem;
  }

  .unknown-box h1 {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1.4rem;
    font-weight: 600;
  }

  .unknown-box p {
    margin: 0.6rem 0 0;
    color: var(--text-muted);
    font-size: 0.92rem;
    line-height: 1.5;
  }

  .unknown-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 1.1rem;
  }

  .primary-btn,
  .secondary-btn {
    padding: 0.42rem 0.78rem;
    border-radius: 0.2rem;
    font-size: 0.84rem;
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

  /* Medium desktop (960px - 1099px): keep 2 panes and dock Evidence as a right overlay sheet */
  @media (max-width: 68.74rem) and (min-width: 60rem) {
    .workbench.has-evidence {
      grid-template-columns: 15.5rem minmax(0, 1fr);
    }

    .evidence-backdrop {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 30;
      background: color-mix(in srgb, var(--text) 35%, transparent);
    }

    .right-pane {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 35;
      width: min(25rem, 88vw);
      height: auto;
      border-left: 1px solid var(--border);
    }
  }

  /* Phone and tablet (< 960px): slide-over topic drawer + full-width answer + sheet evidence */
  @media (max-width: 59.99rem) {
    .mobile-bar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.5rem 0.8rem;
      background: var(--surface-sunken);
      border-bottom: 1px solid var(--border);
    }

    .topics-toggle-btn {
      flex-shrink: 0;
      padding: 0.32rem 0.62rem;
      border: 1px solid var(--border);
      border-radius: 0.2rem;
      background: var(--surface-raised);
      color: var(--text);
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
    }

    .topics-toggle-btn[aria-expanded='true'] {
      border-color: var(--action);
      background: var(--action);
      color: var(--action-text);
    }

    .mobile-title {
      min-width: 0;
      color: var(--text);
      font-size: 0.88rem;
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .drawer-backdrop {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 40;
      background: color-mix(in srgb, var(--text) 45%, transparent);
    }

    .mobile-drawer {
      display: block;
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      z-index: 45;
      width: min(19.5rem, 88vw);
      overflow: hidden;
      border-right: 1px solid var(--border);
      background: var(--surface-sunken);
    }

    .workbench,
    .workbench.has-evidence {
      display: block;
      min-height: calc(100vh - 3rem);
    }

    .left-pane {
      display: none;
    }

    .evidence-backdrop {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 30;
      background: color-mix(in srgb, var(--text) 45%, transparent);
    }

    .right-pane {
      position: fixed;
      inset: 0;
      z-index: 35;
      width: auto;
      height: auto;
      border-left: 0;
    }

    .unknown-box {
      padding: 1.25rem 0.9rem;
    }

    .mobile-only {
      display: inline-flex;
    }
  }

  button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      scroll-behavior: auto !important;
      transition-duration: 0.001ms !important;
      animation-duration: 0.001ms !important;
    }
  }
</style>
