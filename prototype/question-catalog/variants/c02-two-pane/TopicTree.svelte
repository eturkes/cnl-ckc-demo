<script lang="ts">
  import { hashOf, search, type Catalog, type Question } from '../../shared/data.js';

  interface Props {
    catalog: Catalog;
    activeQuestionId: string | null;
    query: string;
    scope: 'all' | 'core';
    theme: 'light' | 'dark';
    isDrawer?: boolean;
    onQueryChange: (q: string) => void;
    onScopeChange: (s: 'all' | 'core') => void;
    onSelectQuestion: (id: string) => void;
    onGoHome: () => void;
    onToggleTheme: () => void;
    onCloseDrawer?: () => void;
  }

  let {
    catalog,
    activeQuestionId,
    query,
    scope,
    theme,
    isDrawer = false,
    onQueryChange,
    onScopeChange,
    onSelectQuestion,
    onGoHome,
    onToggleTheme,
    onCloseDrawer,
  }: Props = $props();

  const uid = $props.id();
  const filterId = `${uid}-filter`;

  const questionById = $derived(new Map(catalog.questions.map((q) => [q.id, q])));

  // Keep manually toggled topic states; seed first topic open on #start.
  let expanded = $state<Record<string, boolean>>({});
  let navEl = $state<HTMLElement | undefined>(undefined);

  const activeTopicId = $derived.by(() => {
    if (activeQuestionId === null) return null;
    return questionById.get(activeQuestionId)?.topic ?? null;
  });

  // Ensure active question's topic is expanded and first topic is open when starting.
  $effect(() => {
    if (activeTopicId !== null) {
      if (expanded[activeTopicId] !== true) {
        expanded = { ...expanded, [activeTopicId]: true };
      }
    } else if (Object.keys(expanded).length === 0 && catalog.topics.length > 0) {
      expanded = { [catalog.topics[0]!.id]: true };
    }
  });

  $effect(() => {
    if (activeQuestionId === null || navEl === undefined) return;
    const activeLink = navEl.querySelector<HTMLElement>('[aria-current="page"]');
    activeLink?.scrollIntoView({ block: 'nearest' });
  });

  const trimmedQuery = $derived(query.trim());
  const isFiltering = $derived(trimmedQuery.length > 0);

  const searchMatches = $derived.by(() => {
    if (!isFiltering) return [];
    return search(catalog, trimmedQuery);
  });

  const matchById = $derived(new Map(searchMatches.map((m) => [m.question.id, m])));

  const visibleTopics = $derived.by(() => {
    if (isFiltering) {
      return catalog.topics
        .map((topic) => {
          const items = topic.questions
            .map((id) => matchById.get(id))
            .filter((m): m is NonNullable<typeof m> => m !== undefined);
          return { topic, questions: items.map((m) => m.question), matches: items };
        })
        .filter((group) => group.questions.length > 0);
    }

    return catalog.topics
      .map((topic) => {
        const questions = topic.questions
          .map((id) => questionById.get(id))
          .filter((q): q is Question => q !== undefined)
          .filter((q) => (scope === 'core' ? q.core : true));
        return { topic, questions, matches: [] };
      })
      .filter((group) => group.questions.length > 0);
  });

  const allExpanded = $derived(
    visibleTopics.length > 0 && visibleTopics.every(({ topic }) => expanded[topic.id] === true),
  );

  const toggleTopic = (id: string): void => {
    expanded = { ...expanded, [id]: !(expanded[id] === true) };
  };

  const toggleAllTopics = (): void => {
    const nextState = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const { topic } of visibleTopics) next[topic.id] = nextState;
    expanded = next;
  };

  const handleLinkClick = (event: MouseEvent, id: string): void => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onSelectQuestion(id);
  };
</script>

<div class="tree-shell" class:is-drawer={isDrawer}>
  <header class="tree-header">
    <div class="tree-title-row">
      <a
        class="home-link"
        href="#start"
        onclick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onGoHome();
        }}
      >
        CDC 2022 opioid reference
      </a>
      {#if isDrawer && onCloseDrawer}
        <button type="button" class="close-drawer-btn" onclick={onCloseDrawer}>
          Close topics
        </button>
      {/if}
    </div>
    <p class="tree-subtitle">
      {catalog.counts.questions} prepared questions across {catalog.counts.topics} topics
    </p>
  </header>

  <div class="filter-box">
    <label class="filter-label" for={filterId}>Filter prepared questions</label>
    <div class="filter-input-row">
      <input
        id={filterId}
        class="filter-input"
        type="search"
        value={query}
        placeholder="Search 75 questions"
        autocomplete="off"
        oninput={(e) => onQueryChange(e.currentTarget.value)}
      />
      {#if isFiltering}
        <button type="button" class="clear-btn" onclick={() => onQueryChange('')}>
          Clear filter
        </button>
      {/if}
    </div>
    <p class="filter-hint">
      {#if isFiltering}
        {searchMatches.length} of {catalog.counts.questions} prepared questions match.
      {:else}
        Filters prepared questions only; free-text chat is separate.
      {/if}
    </p>
  </div>

  {#if !isFiltering}
    <div class="tree-controls">
      <div class="scope-group" role="group" aria-label="Question set">
        <button
          type="button"
          class="scope-btn"
          aria-pressed={scope === 'all'}
          onclick={() => onScopeChange('all')}
        >
          All {catalog.counts.questions}
        </button>
        <button
          type="button"
          class="scope-btn"
          aria-pressed={scope === 'core'}
          onclick={() => onScopeChange('core')}
        >
          Core {catalog.counts.core}
        </button>
      </div>
      <button type="button" class="expand-btn" onclick={toggleAllTopics}>
        {allExpanded ? 'Collapse all' : 'Expand all'}
      </button>
    </div>
  {/if}

  <nav class="tree-nav" aria-label="Guideline topics" bind:this={navEl}>
    {#if visibleTopics.length === 0}
      <div class="tree-empty">
        <p>No prepared questions match "{trimmedQuery}".</p>
        <button type="button" class="empty-clear-btn" onclick={() => onQueryChange('')}>
          Clear filter
        </button>
      </div>
    {:else}
      <ul class="topic-list">
        {#each visibleTopics as { topic, questions } (topic.id)}
          {@const isOpen = isFiltering || expanded[topic.id] === true}
          {@const hasActive = activeTopicId === topic.id}
          <li class="topic-item" class:has-active={hasActive}>
            <button
              type="button"
              class="topic-btn"
              aria-expanded={isOpen}
              onclick={() => toggleTopic(topic.id)}
            >
              <span class="chevron" class:open={isOpen} aria-hidden="true"></span>
              <span class="topic-name">{topic.title}</span>
              <span class="topic-count">{questions.length}</span>
            </button>
            {#if isOpen}
              <ul class="question-list">
                {#each questions as q (q.id)}
                  {@const isActive = activeQuestionId === q.id}
                  {@const match = matchById.get(q.id)}
                  <li class="question-item">
                    <a
                      class="question-link"
                      class:active={isActive}
                      class:core={q.core && scope === 'all' && !isFiltering}
                      href={hashOf({ view: 'question', id: q.id, at: null })}
                      aria-current={isActive ? 'page' : undefined}
                      onclick={(e) => handleLinkClick(e, q.id)}
                    >
                      <span class="question-text">{q.text}</span>
                      <span class="question-meta">
                        {#if match}
                          {#if match.inTitle && match.hits > 0}
                            Title and {match.hits} statements
                          {:else if match.inTitle}
                            Title match
                          {:else}
                            {match.hits} {match.hits === 1 ? 'statement' : 'statements'}
                          {/if}
                        {:else}
                          {q.counts.statements} statements{#if q.core && scope === 'all'}, core{/if}
                        {/if}
                      </span>
                    </a>
                  </li>
                {/each}
              </ul>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </nav>

  <footer class="tree-footer">
    <p class="demo-tag">Reference demo only; not for clinical care.</p>
    <button type="button" class="theme-btn" onclick={onToggleTheme}>
      {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    </button>
  </footer>
</div>

<style>
  .tree-shell {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    background: var(--surface-sunken);
    color: var(--text);
  }

  .tree-header {
    flex-shrink: 0;
    padding: 0.78rem 0.85rem 0.58rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .tree-title-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .home-link {
    color: var(--text);
    font-weight: 700;
    font-size: 0.9375rem;
    line-height: 1.25;
    text-decoration: none;
  }

  .home-link:hover {
    color: var(--action);
    text-decoration: underline;
  }

  .close-drawer-btn {
    flex-shrink: 0;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }

  .tree-subtitle {
    margin: 0.2rem 0 0;
    color: var(--text-muted);
    font-size: 0.78rem;
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }

  .filter-box {
    flex-shrink: 0;
    padding: 0.58rem 0.85rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .filter-label {
    display: block;
    margin-bottom: 0.3rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text);
  }

  .filter-input-row {
    display: flex;
    gap: 0.35rem;
    align-items: stretch;
  }

  .filter-input {
    min-width: 0;
    flex: 1 1 auto;
    padding: 0.38rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.8125rem;
    line-height: 1.3;
  }

  .filter-input::placeholder {
    color: var(--text-muted);
  }

  .clear-btn {
    flex-shrink: 0;
    padding: 0.32rem 0.45rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--action);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
  }

  .filter-hint {
    margin: 0.3rem 0 0;
    color: var(--text-muted);
    font-size: 0.75rem;
    line-height: 1.35;
  }

  .tree-controls {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.45rem 0.85rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .scope-group {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    overflow: hidden;
  }

  .scope-btn {
    padding: 0.24rem 0.5rem;
    border: 0;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.76rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .scope-btn + .scope-btn {
    border-left: 1px solid var(--border);
  }

  .scope-btn[aria-pressed='true'] {
    background: var(--action);
    color: var(--action-text);
  }

  .expand-btn {
    padding: 0.22rem 0.35rem;
    border: 0;
    background: transparent;
    color: var(--action);
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
  }

  .expand-btn:hover {
    text-decoration: underline;
  }

  .tree-nav {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 0.25rem 0;
  }

  .tree-empty {
    padding: 0.9rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .tree-empty p {
    margin: 0 0 0.6rem;
  }

  .empty-clear-btn {
    padding: 0.32rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--action);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }

  .topic-list,
  .question-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .topic-item {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 28%, transparent);
  }

  .topic-btn {
    display: grid;
    grid-template-columns: 0.72rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.42rem;
    width: 100%;
    padding: 0.4rem 0.85rem;
    border: 0;
    background: transparent;
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 650;
    line-height: 1.28;
    text-align: left;
    cursor: pointer;
  }

  .topic-btn:hover {
    background: color-mix(in srgb, var(--action) 7%, transparent);
  }

  .topic-item.has-active > .topic-btn {
    color: var(--action);
  }

  .chevron {
    display: inline-block;
    width: 0.42rem;
    height: 0.42rem;
    border-right: 1.75px solid currentColor;
    border-bottom: 1.75px solid currentColor;
    transform: rotate(-45deg);
    transform-origin: center;
  }

  .chevron.open {
    transform: rotate(45deg) translate(-1px, -1px);
  }

  .topic-name {
    overflow-wrap: anywhere;
  }

  .topic-count {
    color: var(--text-muted);
    font-size: 0.76rem;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .question-list {
    padding: 0.1rem 0 0.35rem;
  }

  .question-link {
    display: block;
    padding: 0.32rem 0.85rem 0.32rem 1.72rem;
    border-left: 3px solid transparent;
    color: var(--text);
    font-size: 0.79rem;
    line-height: 1.32;
    text-decoration: none;
  }

  .question-link:hover {
    background: color-mix(in srgb, var(--surface-raised) 72%, transparent);
  }

  .question-link.core .question-text {
    font-weight: 600;
  }

  .question-link.active {
    border-left-color: var(--action);
    background: var(--surface-raised);
    color: var(--action);
  }

  .question-link.active .question-text {
    font-weight: 700;
  }

  .question-text {
    display: block;
    overflow-wrap: anywhere;
  }

  .question-meta {
    display: block;
    margin-top: 0.12rem;
    color: var(--text-muted);
    font-size: 0.74rem;
    font-variant-numeric: tabular-nums;
  }

  .tree-footer {
    flex-shrink: 0;
    padding: 0.58rem 0.85rem 0.72rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.35rem;
  }

  .demo-tag {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.75rem;
    line-height: 1.35;
  }

  .theme-btn {
    padding: 0.26rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
  }

  a:focus-visible,
  button:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
