<script lang="ts">
  import { tick } from 'svelte';
  import {
    KIND_LABEL,
    byConclusion,
    go,
    gradeText,
    hashOf,
    loadCatalog,
    markReady,
    readHash,
    recordedNote,
    search,
    shown,
    type Catalog,
    type HashState,
    type Passage,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import EvidencePanel from './EvidencePanel.svelte';
  import {
    GLOBAL_FACTS,
    GLOBAL_GROUPS,
    countGlobalFacts,
    extractAnswerFacts,
    highlightCondition,
    matchedFactsForStatement,
    passagePlace,
    scoreQuestions,
    strengthLabel,
    type Fact,
  } from './facts.js';

  const initialHash = readHash();

  let catalog = $state.raw<Catalog | null>(null);
  let loadError = $state<string | null>(null);
  let view = $state.raw<HashState>(initialHash);
  let lastListView = $state<HashState>(
    initialHash.view === 'start' || initialHash.view === 'find' ? initialHash : { view: 'start' },
  );

  let tickedGlobalIds = $state<string[]>([]);
  let tickedLocalIds = $state<string[]>([]);
  let showAllQuestions = $state(false);
  let showNonMatching = $state(false);
  let mobileFactsOpen = $state(false);
  let mobileAnswerFactsOpen = $state(false);
  let expandedGroups = $state<Record<string, boolean>>({});

  let evidencePanel = $state<{ focusClose: () => void } | null>(null);
  let lastEvidenceTrigger = $state<HTMLButtonElement | null>(null);

  let filterText = $state(initialHash.view === 'find' ? initialHash.query : '');

  $effect(() => {
    const onHash = () => {
      const next = readHash();
      if (next.view === 'start' || next.view === 'find') {
        lastListView = next;
        filterText = next.view === 'find' ? next.query : '';
      }
      if (view.view === 'question' && next.view === 'question' && view.id !== next.id) {
        tickedLocalIds = [];
        expandedGroups = {};
        mobileAnswerFactsOpen = false;
      } else if (next.view !== 'question') {
        tickedLocalIds = [];
        expandedGroups = {};
        mobileAnswerFactsOpen = false;
      }
      view = next;
    };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onHash);
    void loadCatalog()
      .then((data) => {
        catalog = data;
      })
      .catch((err: unknown) => {
        loadError = err instanceof Error ? err.message : 'Unable to load the question catalog.';
      });
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('popstate', onHash);
    };
  });

  $effect(() => {
    if (catalog === null && loadError === null) return;
    void view;
    queueMicrotask(markReady);
  });

  const topicTitles = $derived(
    catalog === null ? new Map<string, string>() : new Map(catalog.topics.map((t) => [t.id, t.title])),
  );

  const globalCounts = $derived(
    catalog === null ? new Map<string, number>() : countGlobalFacts(catalog),
  );

  const tickedGlobalSet = $derived(new Set(tickedGlobalIds));
  const activeGlobalFacts = $derived(GLOBAL_FACTS.filter((f) => tickedGlobalSet.has(f.id)));

  // Finder view calculations
  const searchResults = $derived.by(() => {
    if (catalog === null || view.view !== 'find') return null;
    const q = view.query.trim();
    if (!q) return null;
    return search(catalog, q);
  });

  const searchMap = $derived(
    searchResults === null ? null : new Map(searchResults.map((r) => [r.question.id, r])),
  );

  const finderScored = $derived.by(() => {
    if (catalog === null) return [];
    const base =
      searchResults !== null ? searchResults.map((r) => r.question) : catalog.questions;
    if (activeGlobalFacts.length === 0) {
      return base.map((question) => ({
        question,
        matchedStatements: 0,
        matchedFacts: [] as Fact[],
      }));
    }
    return scoreQuestions(catalog, activeGlobalFacts, base);
  });

  const matchedFinderRows = $derived(
    activeGlobalFacts.length > 0
      ? finderScored.filter((r) => r.matchedStatements > 0)
      : finderScored,
  );

  const unmatchedFinderRows = $derived(
    activeGlobalFacts.length > 0 ? finderScored.filter((r) => r.matchedStatements === 0) : [],
  );

  const maxFinderMatches = $derived(
    matchedFinderRows.reduce((max, r) => Math.max(max, r.matchedStatements), 1),
  );

  const groupedTopics = $derived.by(() => {
    if (catalog === null) return [];
    const byId = new Map(catalog.questions.map((q) => [q.id, q]));
    return catalog.topics
      .map((topic) => {
        const items = topic.questions
          .map((id) => byId.get(id))
          .filter((q): q is Question => q !== undefined && (showAllQuestions || q.core));
        return { topic, items };
      })
      .filter((g) => g.items.length > 0);
  });

  // Answer view calculations
  const currentQuestion = $derived.by(() => {
    if (catalog === null || view.view !== 'question') return null;
    return catalog.questions.find((q) => q.id === view.id) ?? null;
  });

  const answerFactOptions = $derived.by(() => {
    if (catalog === null || currentQuestion === null) return [];
    return extractAnswerFacts(currentQuestion, catalog, tickedGlobalSet);
  });

  const tickedLocalSet = $derived(new Set(tickedLocalIds));

  const activeAnswerFacts = $derived.by(() => {
    const out: Fact[] = [...activeGlobalFacts];
    for (const opt of answerFactOptions) {
      if (opt.fact.local && tickedLocalSet.has(opt.fact.id)) {
        out.push(opt.fact);
      }
    }
    return out;
  });

  interface PassageBundle {
    passage: Passage;
    rules: Statement[];
    groups: { conclusion: string; items: Statement[] }[];
    examples: Statement[];
    superseded: Statement[];
  }

  const answerPassages = $derived.by((): PassageBundle[] => {
    if (catalog === null || currentQuestion === null) return [];
    const out: PassageBundle[] = [];
    for (const pid of currentQuestion.passages) {
      const passage = catalog.passages[pid];
      if (!passage) continue;
      const visible = shown(passage);
      const superseded = visible.filter((s) => s.superseded !== null);
      const examples = visible.filter((s) => s.superseded === null && s.role === 'example');
      const rules = visible.filter((s) => s.superseded === null && s.role !== 'example');
      out.push({
        passage,
        rules,
        groups: byConclusion(rules),
        examples,
        superseded,
      });
    }
    return out;
  });

  const hasKbSentences = $derived(
    answerPassages.some((b) => b.rules.some((s) => s.form === 'sentence')),
  );

  const supersededEntries = $derived(
    answerPassages.flatMap((b) =>
      b.superseded.map((statement) => ({ passage: b.passage, statement })),
    ),
  );

  interface LiftedEntry {
    passage: Passage;
    statement: Statement;
    matchedFacts: Fact[];
  }

  const liftedEntries = $derived.by((): LiftedEntry[] => {
    if (activeAnswerFacts.length === 0) return [];
    const items: LiftedEntry[] = [];
    for (const b of answerPassages) {
      for (const statement of b.rules) {
        const hits = matchedFactsForStatement(statement, activeAnswerFacts);
        if (hits.length > 0) {
          items.push({ passage: b.passage, statement, matchedFacts: hits });
        }
      }
    }
    return items.sort((a, b) => b.matchedFacts.length - a.matchedFacts.length);
  });

  interface LiftedGroup {
    key: string;
    passage: Passage;
    conclusion: string;
    items: LiftedEntry[];
    maxFactCount: number;
  }

  const liftedGroups = $derived.by((): LiftedGroup[] => {
    if (liftedEntries.length === 0) return [];
    const map = new Map<string, LiftedGroup>();
    for (const entry of liftedEntries) {
      const key = `${entry.passage.id}::${entry.statement.conclusion}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(entry);
        existing.maxFactCount = Math.max(existing.maxFactCount, entry.matchedFacts.length);
      } else {
        map.set(key, {
          key,
          passage: entry.passage,
          conclusion: entry.statement.conclusion,
          items: [entry],
          maxFactCount: entry.matchedFacts.length,
        });
      }
    }
    return [...map.values()].sort(
      (a, b) => b.maxFactCount - a.maxFactCount || b.items.length - a.items.length,
    );
  });

  const liftedKeySet = $derived(
    new Set(liftedEntries.map((e) => `${e.passage.id}:${String(e.statement.n)}`)),
  );

  const selectedEvidence = $derived.by(() => {
    if (
      catalog === null ||
      view.view !== 'question' ||
      view.at === null ||
      currentQuestion === null
    ) {
      return null;
    }
    const { passage: pid, n } = view.at;
    if (!currentQuestion.passages.includes(pid)) return 'missing' as const;
    const passage = catalog.passages[pid];
    if (!passage) return 'missing' as const;
    const statement = shown(passage).find((s) => s.n === n);
    if (!statement) return 'missing' as const;
    return { passage, statement };
  });

  const relatedQuestions = $derived.by(() => {
    if (catalog === null || currentQuestion === null) return [];
    const byId = new Map(catalog.questions.map((q) => [q.id, q]));
    return currentQuestion.related
      .map((id) => byId.get(id))
      .filter((q): q is Question => q !== undefined);
  });

  /** Shortens the first 3 exclusion conditions cleanly to their verbatim condition phrases. */
  const exclusionPreview = $derived.by(() => {
    if (catalog === null) return '';
    return catalog.exclusions
      .slice(0, 3)
      .map((ex) =>
        ex.condition
          .replace(/^a patient has an age and the age includes /u, 'age ')
          .replace(/^a patient (?:has|receives) /u, ''),
      )
      .join('; ');
  });

  // Actions
  function toggleGlobalFact(id: string): void {
    if (tickedGlobalIds.includes(id)) {
      tickedGlobalIds = tickedGlobalIds.filter((x) => x !== id);
    } else {
      tickedGlobalIds = [...tickedGlobalIds, id];
    }
    showNonMatching = false;
  }

  function toggleAnswerFact(fact: Fact): void {
    if (fact.local) {
      if (tickedLocalIds.includes(fact.id)) {
        tickedLocalIds = tickedLocalIds.filter((x) => x !== fact.id);
      } else {
        tickedLocalIds = [...tickedLocalIds, fact.id];
      }
    } else {
      toggleGlobalFact(fact.id);
    }
  }

  function clearAllFacts(): void {
    tickedGlobalIds = [];
    tickedLocalIds = [];
    showNonMatching = false;
  }

  function onFilterInput(e: Event): void {
    const val = (e.currentTarget as HTMLInputElement).value;
    filterText = val;
    if (val.trim().length === 0) {
      go({ view: 'start' }, true);
    } else {
      go({ view: 'find', query: val }, true);
    }
  }

  function clearFilter(): void {
    filterText = '';
    go({ view: 'start' }, true);
  }

  function openQuestion(e: MouseEvent, id: string): void {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (view.view === 'start' || view.view === 'find') {
      lastListView = view;
    }
    tickedLocalIds = [];
    expandedGroups = {};
    mobileAnswerFactsOpen = false;
    go({ view: 'question', id, at: null });
    window.scrollTo(0, 0);
  }

  function goBackToList(): void {
    go(lastListView);
    window.scrollTo(0, 0);
  }

  async function openEvidence(
    passageId: string,
    n: number,
    trigger: HTMLButtonElement | null,
  ): Promise<void> {
    if (currentQuestion === null) return;
    lastEvidenceTrigger = trigger;
    const isSame =
      view.view === 'question' &&
      view.at !== null &&
      view.at.passage === passageId &&
      view.at.n === n;
    if (isSame) {
      closeEvidence();
      return;
    }
    go({ view: 'question', id: currentQuestion.id, at: { passage: passageId, n } });
    await tick();
    evidencePanel?.focusClose();
  }

  function closeEvidence(): void {
    if (currentQuestion === null) return;
    go({ view: 'question', id: currentQuestion.id, at: null }, true);
    const target = lastEvidenceTrigger;
    lastEvidenceTrigger = null;
    if (target) {
      queueMicrotask(() => target.focus());
    }
  }

  function onWindowKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && view.view === 'question' && view.at !== null) {
      e.preventDefault();
      closeEvidence();
    }
  }

  function isSelectedStatement(pid: string, n: number): boolean {
    return (
      view.view === 'question' &&
      view.at !== null &&
      view.at.passage === pid &&
      view.at.n === n
    );
  }

  function groupKey(pid: string, index: number, prefix = ''): string {
    return `${prefix}${pid}::${String(index)}`;
  }

  function isGroupExpanded(pid: string, index: number, items: Statement[], prefix = ''): boolean {
    const k = groupKey(pid, index, prefix);
    if (expandedGroups[k]) return true;
    if (
      view.view === 'question' &&
      view.at !== null &&
      view.at.passage === pid &&
      items.slice(4).some((s) => s.n === view.at?.n)
    ) {
      return true;
    }
    return false;
  }

  function toggleGroup(pid: string, index: number, prefix = ''): void {
    const k = groupKey(pid, index, prefix);
    expandedGroups = { ...expandedGroups, [k]: !expandedGroups[k] };
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class="shell">
  {#if loadError !== null}
    <main class="state-box" aria-live="polite">
      <h1>Unable to load prepared questions</h1>
      <p>{loadError}</p>
    </main>
  {:else if catalog === null}
    <main class="state-box" aria-live="polite">
      <p>Loading prepared questions and condition facts.</p>
    </main>
  {:else if view.view === 'start' || view.view === 'find'}
    <header class="page-head">
      <h1 class="page-title">Prepared questions by situation facts</h1>
      <p class="page-lead">
        Tick facts taken from statement conditions to reorder questions by how many statements name
        them. This page matches words only and gives no advice on any real patient.
      </p>
    </header>

    <main class="finder-layout">
      <!-- Situation facts sheet: the one bold element -->
      <section class="facts-rail" aria-labelledby="facts-heading">
        <div class="facts-mobile-bar">
          <button
            type="button"
            class="mobile-facts-toggle"
            aria-expanded={mobileFactsOpen}
            aria-controls="facts-sheet-body"
            onclick={() => (mobileFactsOpen = !mobileFactsOpen)}
          >
            {mobileFactsOpen
              ? 'Hide situation facts'
              : activeGlobalFacts.length > 0
                ? `Situation facts (${activeGlobalFacts.length} ticked)`
                : `Tick situation facts (${GLOBAL_FACTS.length})`}
          </button>
          {#if activeGlobalFacts.length > 0}
            <button type="button" class="text-btn" onclick={clearAllFacts}>Clear ticks</button>
          {/if}
        </div>

        {#if !mobileFactsOpen && activeGlobalFacts.length === 0}
          <p class="mobile-facts-hint">
            Examples: acute pain, aged 65 or older, takes benzodiazepines, opioid taper.
          </p>
        {/if}

        {#if !mobileFactsOpen && activeGlobalFacts.length > 0}
          <div class="mobile-active-facts">
            {#each activeGlobalFacts as f (f.id)}
              <button
                type="button"
                class="active-fact-btn"
                onclick={() => toggleGlobalFact(f.id)}
              >
                Remove {f.label}
              </button>
            {/each}
          </div>
        {/if}

        <div id="facts-sheet-body" class="facts-body" class:facts-body-open={mobileFactsOpen}>
          <div class="facts-head">
            <div>
              <h2 id="facts-heading" class="facts-title">Situation facts</h2>
              <p class="facts-sub">Counts show matching active statement conditions.</p>
            </div>
            {#if activeGlobalFacts.length > 0}
              <button type="button" class="text-btn" onclick={clearAllFacts}>
                Clear {activeGlobalFacts.length}
              </button>
            {/if}
          </div>

          {#each GLOBAL_GROUPS as groupName (groupName)}
            <fieldset class="fact-group">
              <legend class="fact-group-title">{groupName}</legend>
              <div class="fact-grid">
                {#each GLOBAL_FACTS.filter((f) => f.group === groupName) as fact (fact.id)}
                  {@const checked = tickedGlobalSet.has(fact.id)}
                  {@const count = globalCounts.get(fact.id) ?? 0}
                  <label class="fact-cell" class:fact-cell-checked={checked}>
                    <input
                      type="checkbox"
                      class="fact-check"
                      {checked}
                      onchange={() => toggleGlobalFact(fact.id)}
                    />
                    <span class="fact-name">{fact.label}</span>
                    <span class="fact-count" aria-label="{count} statements">{count}</span>
                  </label>
                {/each}
              </div>
            </fieldset>
          {/each}
        </div>
      </section>

      <!-- Prepared questions ledger -->
      <section class="questions-ledger" aria-labelledby="questions-heading">
        <div class="ledger-controls">
          <div class="search-block">
            <label for="q-filter" class="search-label">
              Filter the {catalog.counts.questions} prepared questions
            </label>
            <div class="search-row">
              <input
                id="q-filter"
                type="search"
                class="search-input"
                value={filterText}
                oninput={onFilterInput}
                placeholder="e.g. naloxone, taper, methadone"
                aria-describedby="q-filter-help"
              />
              {#if filterText.trim().length > 0}
                <button type="button" class="secondary-btn" onclick={clearFilter}>
                  Clear filter
                </button>
              {/if}
            </div>
            <p id="q-filter-help" class="search-help">
              Filters only these {catalog.counts.questions} prepared questions and their statements,
              not free-text clinical questions.
            </p>
          </div>

          {#if activeGlobalFacts.length > 0}
            <div class="active-band" role="status" aria-live="polite">
              <div class="active-band-text">
                <strong>
                  {matchedFinderRows.length} of {searchResults !== null
                    ? searchResults.length
                    : catalog.counts.questions}
                  prepared {matchedFinderRows.length === 1 ? 'question names' : 'questions name'}
                  your ticked facts.
                </strong>
                <span>
                  Ticked: {activeGlobalFacts.map((f) => f.label).join(', ')}. Word match only; no
                  advice on any real patient.
                </span>
              </div>
              <button type="button" class="band-clear-btn" onclick={clearAllFacts}>
                Clear ticks
              </button>
            </div>
          {:else if searchResults !== null}
            <div class="results-bar" role="status" aria-live="polite">
              <h2 id="questions-heading" class="ledger-heading">
                {searchResults.length} prepared {searchResults.length === 1
                  ? 'question matches'
                  : 'questions match'}
                "{view.view === 'find' ? view.query.trim() : ''}"
              </h2>
            </div>
          {:else}
            <div class="list-mode-bar">
              <h2 id="questions-heading" class="ledger-heading">
                {showAllQuestions
                  ? `All ${catalog.counts.questions} prepared questions`
                  : `Starting list (${catalog.counts.core} core questions)`}
              </h2>
              <div class="mode-buttons" role="group" aria-label="Question list size">
                <button
                  type="button"
                  class="mode-btn"
                  aria-pressed={!showAllQuestions}
                  onclick={() => (showAllQuestions = false)}
                >
                  Starting list ({catalog.counts.core})
                </button>
                <button
                  type="button"
                  class="mode-btn"
                  aria-pressed={showAllQuestions}
                  onclick={() => (showAllQuestions = true)}
                >
                  All questions ({catalog.counts.questions})
                </button>
              </div>
            </div>
          {/if}
        </div>

        {#if activeGlobalFacts.length > 0 || searchResults !== null}
          {#if activeGlobalFacts.length > 0}
            <h2 id="questions-heading" class="sr-only">
              Prepared questions ordered by matching statement conditions
            </h2>
          {/if}

          {#if matchedFinderRows.length === 0}
            <div class="empty-block">
              <p>
                No prepared question matches
                {#if searchResults !== null && activeGlobalFacts.length > 0}
                  both "{view.view === 'find' ? view.query.trim() : ''}" and your ticked facts.
                {:else if searchResults !== null}
                  "{view.view === 'find' ? view.query.trim() : ''}".
                {:else}
                  your ticked facts.
                {/if}
              </p>
              <div class="empty-actions">
                {#if searchResults !== null}
                  <button type="button" class="secondary-btn" onclick={clearFilter}>
                    Clear filter
                  </button>
                {/if}
                {#if activeGlobalFacts.length > 0}
                  <button type="button" class="secondary-btn" onclick={clearAllFacts}>
                    Clear ticked facts
                  </button>
                {/if}
              </div>
            </div>
          {:else}
            <ol class="ranked-list">
              {#each matchedFinderRows as row (row.question.id)}
                {@const sHit = searchMap?.get(row.question.id)}
                {@const barPct =
                  activeGlobalFacts.length > 0
                    ? Math.max(6, Math.round((row.matchedStatements / maxFinderMatches) * 100))
                    : 0}
                <li class="q-row">
                  <div class="q-row-main">
                    <span class="q-topic">{topicTitles.get(row.question.topic) ?? ''}</span>
                    <a
                      href={hashOf({ view: 'question', id: row.question.id, at: null })}
                      class="q-link"
                      onclick={(e) => openQuestion(e, row.question.id)}
                    >
                      {row.question.text}
                    </a>
                    {#if row.matchedFacts.length > 0}
                      <p class="q-match-names">
                        Condition words matched: {row.matchedFacts.map((f) => f.label).join(', ')}
                      </p>
                    {/if}
                    {#if sHit !== undefined}
                      <p class="q-search-note">
                        {#if sHit.inTitle && sHit.hits > 0}
                          Matches question title and {sHit.hits} {sHit.hits === 1
                            ? 'statement'
                            : 'statements'}
                        {:else if sHit.inTitle}
                          Matches question title
                        {:else}
                          Matches {sHit.hits} {sHit.hits === 1 ? 'statement' : 'statements'}
                        {/if}
                      </p>
                    {/if}
                  </div>
                  <div class="q-row-meter">
                    {#if activeGlobalFacts.length > 0}
                      <div class="meter-label">
                        <strong>{row.matchedStatements}</strong>
                        <span>
                          matching {row.matchedStatements === 1 ? 'statement' : 'statements'}
                        </span>
                      </div>
                      <div class="meter-track" aria-hidden="true">
                        <div class="meter-fill" style:width="{barPct}%"></div>
                      </div>
                      <span class="meter-total">{row.question.counts.statements} total</span>
                    {:else}
                      <span class="q-count-only">
                        {row.question.counts.statements} statements
                      </span>
                    {/if}
                  </div>
                </li>
              {/each}
            </ol>
          {/if}

          {#if unmatchedFinderRows.length > 0}
            <div class="unmatched-wrap">
              <button
                type="button"
                class="secondary-btn"
                aria-expanded={showNonMatching}
                onclick={() => (showNonMatching = !showNonMatching)}
              >
                {showNonMatching
                  ? `Hide ${unmatchedFinderRows.length} questions without those condition words`
                  : `Show ${unmatchedFinderRows.length} remaining questions without those condition words`}
              </button>
              {#if showNonMatching}
                <ul class="topic-q-list unmatched-list">
                  {#each unmatchedFinderRows as row (row.question.id)}
                    <li class="q-simple-row">
                      <div>
                        <span class="q-topic">{topicTitles.get(row.question.topic) ?? ''}</span>
                        <a
                          href={hashOf({ view: 'question', id: row.question.id, at: null })}
                          class="q-link"
                          onclick={(e) => openQuestion(e, row.question.id)}
                        >
                          {row.question.text}
                        </a>
                      </div>
                      <span class="q-count-only">{row.question.counts.statements} statements</span>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          {/if}
        {:else}
          <div class="topic-groups">
            {#each groupedTopics as group (group.topic.id)}
              <section class="topic-section" aria-labelledby="topic-{group.topic.id}">
                <h3 id="topic-{group.topic.id}" class="topic-heading">{group.topic.title}</h3>
                <ul class="topic-q-list">
                  {#each group.items as q (q.id)}
                    <li class="q-simple-row">
                      <a
                        href={hashOf({ view: 'question', id: q.id, at: null })}
                        class="q-link"
                        onclick={(e) => openQuestion(e, q.id)}
                      >
                        {q.text}
                      </a>
                      <span class="q-count-only">{q.counts.statements} statements</span>
                    </li>
                  {/each}
                </ul>
              </section>
            {/each}
          </div>
        {/if}
      </section>
    </main>
  {:else if currentQuestion === null}
    <main class="state-box">
      <h1>Prepared question not found</h1>
      <p>No prepared question matches the identifier "{view.id}".</p>
      <p>
        <button type="button" class="primary-btn" onclick={() => go({ view: 'start' })}>
          Return to prepared questions
        </button>
      </p>
    </main>
  {:else}
    <!-- Answer view -->
    <header class="answer-top">
      <div class="answer-nav">
        <div class="answer-nav-left">
          <button type="button" class="back-btn" onclick={goBackToList}>
            Back to prepared questions
          </button>
          <span class="answer-topic">{topicTitles.get(currentQuestion.topic) ?? ''}</span>
        </div>
        <p class="honesty-note">Word matching only. Gives no advice on any real patient.</p>
      </div>

      <h1 class="answer-title">{currentQuestion.text}</h1>

      <p class="answer-meta">
        {currentQuestion.counts.statements} statements from {currentQuestion.counts.passages}
        guideline {currentQuestion.counts.passages === 1 ? 'passage' : 'passages'}.
        {recordedNote(catalog)}
      </p>

      <details class="exclusions-box">
        <summary class="exclusions-summary">
          Recommendations do not apply under listed conditions, including {exclusionPreview}.
          Show all {catalog.exclusions.length} exclusions
        </summary>
        <ul class="exclusions-list">
          {#each catalog.exclusions as ex (ex.text)}
            <li>
              <span>{ex.text}</span>
              <span class="excl-src">
                (Source: {ex.sources.map((s) => s.document).join(', ')})
              </span>
            </li>
          {/each}
        </ul>
      </details>
    </header>

    <!-- Compact top facts strip ONLY when Evidence is open (desktop) or collapsible bar on phone -->
    {#if answerFactOptions.length > 0 && selectedEvidence !== null}
      <section class="answer-facts-strip" aria-labelledby="answer-facts-heading-ev">
        <div class="strip-head">
          <button
            type="button"
            class="mobile-facts-toggle strip-mobile-toggle"
            aria-expanded={mobileAnswerFactsOpen}
            aria-controls="answer-facts-ev-grid"
            onclick={() => (mobileAnswerFactsOpen = !mobileAnswerFactsOpen)}
          >
            {mobileAnswerFactsOpen
              ? 'Hide condition facts'
              : `Condition facts in this answer (${activeAnswerFacts.length} ticked)`}
          </button>
          <h2 id="answer-facts-heading-ev" class="strip-title">Condition facts in this answer</h2>
          {#if activeAnswerFacts.length > 0}
            <button type="button" class="text-btn" onclick={clearAllFacts}>
              Clear {activeAnswerFacts.length}
            </button>
          {/if}
        </div>
        <div
          id="answer-facts-ev-grid"
          class="strip-grid"
          class:strip-grid-open={mobileAnswerFactsOpen}
        >
          {#each answerFactOptions as opt (opt.fact.id)}
            {@const checked = opt.fact.local
              ? tickedLocalSet.has(opt.fact.id)
              : tickedGlobalSet.has(opt.fact.id)}
            <label class="fact-cell strip-fact-cell" class:fact-cell-checked={checked}>
              <input
                type="checkbox"
                class="fact-check"
                {checked}
                onchange={() => toggleAnswerFact(opt.fact)}
              />
              <span class="fact-name">{opt.fact.label}</span>
              <span class="fact-count" aria-label="{opt.count} statements">{opt.count}</span>
            </label>
          {/each}
        </div>
      </section>
    {/if}

    <main
      class="answer-workspace"
      class:answer-with-evidence={selectedEvidence !== null}
      class:answer-with-rail={selectedEvidence === null && answerFactOptions.length > 0}
    >
      <!-- Left rail on desktop when Evidence is closed (unifies Finder and Answer spatial model) -->
      {#if selectedEvidence === null && answerFactOptions.length > 0}
        <aside class="answer-facts-rail" aria-labelledby="answer-facts-heading">
          <div class="facts-mobile-bar">
            <button
              type="button"
              class="mobile-facts-toggle"
              aria-expanded={mobileAnswerFactsOpen}
              aria-controls="answer-facts-rail-body"
              onclick={() => (mobileAnswerFactsOpen = !mobileAnswerFactsOpen)}
            >
              {mobileAnswerFactsOpen
                ? 'Hide condition facts'
                : activeAnswerFacts.length > 0
                  ? `Condition facts (${activeAnswerFacts.length} ticked)`
                  : `Tick condition facts (${answerFactOptions.length})`}
            </button>
            {#if activeAnswerFacts.length > 0}
              <button type="button" class="text-btn" onclick={clearAllFacts}>Clear ticks</button>
            {/if}
          </div>

          {#if !mobileAnswerFactsOpen && activeAnswerFacts.length > 0}
            <div class="mobile-active-facts">
              {#each activeAnswerFacts as f (f.id)}
                <button
                  type="button"
                  class="active-fact-btn"
                  onclick={() => toggleAnswerFact(f)}
                >
                  Remove {f.label}
                </button>
              {/each}
            </div>
          {/if}

          <div
            id="answer-facts-rail-body"
            class="facts-body"
            class:facts-body-open={mobileAnswerFactsOpen}
          >
            <div class="facts-head">
              <div>
                <h2 id="answer-facts-heading" class="facts-title">Condition facts in this answer</h2>
                <p class="facts-sub">
                  Tick facts to lift matching statements to the top. Word match only.
                </p>
              </div>
              {#if activeAnswerFacts.length > 0}
                <button type="button" class="text-btn" onclick={clearAllFacts}>
                  Clear {activeAnswerFacts.length}
                </button>
              {/if}
            </div>

            <div class="rail-fact-list">
              {#each answerFactOptions as opt (opt.fact.id)}
                {@const checked = opt.fact.local
                  ? tickedLocalSet.has(opt.fact.id)
                  : tickedGlobalSet.has(opt.fact.id)}
                <label class="fact-cell" class:fact-cell-checked={checked}>
                  <input
                    type="checkbox"
                    class="fact-check"
                    {checked}
                    onchange={() => toggleAnswerFact(opt.fact)}
                  />
                  <span class="fact-name">{opt.fact.label}</span>
                  <span class="fact-count" aria-label="{opt.count} statements">{opt.count}</span>
                </label>
              {/each}
            </div>
          </div>

          {#if hasKbSentences}
            <p class="rail-kb-note">
              Statements marked "Knowledge-base sentence" show the knowledge base's own controlled
              sentence directly.
            </p>
          {/if}
        </aside>
      {/if}

      {#if selectedEvidence === 'missing'}
        <aside class="evidence-slot" aria-live="polite">
          <div class="missing-ev">
            <p>
              No statement in this answer matches "{view.at?.passage}:{String(view.at?.n)}".
            </p>
            <button type="button" class="secondary-btn" onclick={closeEvidence}>
              Dismiss notice
            </button>
          </div>
        </aside>
      {:else if selectedEvidence !== null}
        <div class="evidence-slot">
          <EvidencePanel
            bind:this={evidencePanel}
            passage={selectedEvidence.passage}
            statement={selectedEvidence.statement}
            onClose={closeEvidence}
          />
        </div>
      {/if}

      <div class="answer-column">
        {#if hasKbSentences && (selectedEvidence !== null || answerFactOptions.length === 0)}
          <p class="kb-sentence-legend">
            Statements marked "Knowledge-base sentence" show the knowledge base's own controlled
            sentence directly.
          </p>
        {/if}

        <!-- Superseded statements clearly separated at top so federal-law repeals are never buried -->
        {#if supersededEntries.length > 0}
          <section
            id="superseded-section"
            class="superseded-section"
            aria-labelledby="superseded-heading"
          >
            <h2 id="superseded-heading" class="superseded-title">
              No longer applies (superseded by law)
            </h2>
            <p class="superseded-note">
              Later federal law replaced these statements from the 2022 guideline. They are excluded
              from active guidance and lifted matches.
            </p>
            <ul class="superseded-list">
              {#each supersededEntries as item (`sup-${item.passage.id}:${String(item.statement.n)}`)}
                {@const s = item.statement}
                {@const p = item.passage}
                {@const open = isSelectedStatement(p.id, s.n)}
                <li class="superseded-item" class:row-open={open}>
                  <div class="stmt-top">
                    <div class="stmt-badges">
                      <span class="kind-chip">{KIND_LABEL[p.kind]}</span>
                      <span class="loc-text">{passagePlace(p)}</span>
                    </div>
                    <button
                      type="button"
                      class="ev-btn"
                      aria-pressed={open}
                      onclick={(e) => void openEvidence(p.id, s.n, e.currentTarget)}
                    >
                      {open ? 'Evidence open' : 'Evidence'}
                    </button>
                  </div>

                  <p class="superseded-body">
                    <s class="struck">{s.text}</s>
                  </p>

                  {#if s.superseded !== null}
                    <p class="superseded-law">
                      <strong>Superseded {s.superseded.date}</strong> by
                      <a href={s.superseded.url} target="_blank" rel="noopener noreferrer">
                        {s.superseded.law}
                      </a>.
                    </p>
                  {/if}

                  {#if !s.run.derived}
                    <p class="unproved-line">
                      The recorded Prolog run did not prove this statement.
                    </p>
                  {/if}
                </li>
              {/each}
            </ul>
          </section>
        {/if}

        <!-- Lifted matching statements when facts are ticked -->
        {#if activeAnswerFacts.length > 0}
          <section class="lifted-section" aria-labelledby="lifted-heading">
            <header class="lifted-head">
              <h2 id="lifted-heading" class="lifted-title">
                Matching statements ({liftedEntries.length})
              </h2>
              <p class="lifted-sub">
                Conditions containing: {activeAnswerFacts.map((f) => f.label).join(', ')}. Word
                match only; no clinical advice.
              </p>
            </header>

            {#if liftedEntries.length === 0}
              <p class="lifted-empty">
                No active statement condition in this answer contains those words. All passages of
                the answer follow below.
              </p>
            {:else}
              <div class="stmt-ledger">
                {#each liftedGroups as lg, lgIdx (lg.key)}
                  {@const p = lg.passage}
                  {#if lg.items.length === 1}
                    {@const entry = lg.items[0]!}
                    {@const s = entry.statement}
                    {@const meta = strengthLabel(s)}
                    {@const open = isSelectedStatement(p.id, s.n)}
                    <div
                      class="stmt-row"
                      class:row-warn={meta.warn}
                      class:row-open={open}
                    >
                      <div class="stmt-top">
                        <div class="stmt-badges">
                          <span class="kind-chip">{KIND_LABEL[p.kind]}</span>
                          <span class="loc-text">{passagePlace(p)}</span>
                          <span class="strength-chip" class:strength-warn={meta.warn}>
                            {meta.label}
                          </span>
                          {#if s.form === 'sentence'}
                            <span class="kb-chip">Knowledge-base sentence</span>
                          {/if}
                        </div>
                        <button
                          type="button"
                          class="ev-btn"
                          aria-pressed={open}
                          onclick={(e) => void openEvidence(p.id, s.n, e.currentTarget)}
                        >
                          {open ? 'Evidence open' : 'Evidence'}
                        </button>
                      </div>

                      <p class="matched-tag">
                        Matches: {entry.matchedFacts.map((f) => f.label).join(', ')}
                      </p>

                      {#if s.condition !== null}
                        <p class="stmt-cond">
                          If
                          {#each highlightCondition(s.condition, activeAnswerFacts) as part, idx (idx)}
                            {#if part.hit}
                              <mark class="cond-hit">{part.text}</mark>
                            {:else}
                              {part.text}
                            {/if}
                          {/each}
                        </p>
                      {/if}

                      <p class="stmt-concl">{s.conclusion}</p>

                      {#if s.run.example !== undefined && s.run.computed !== undefined}
                        <p class="calc-line">
                          Calculated with example input
                          <code>{s.run.example}</code> (example): engine returned
                          <code>{s.run.computed.join(', ')}</code>.
                        </p>
                      {/if}

                      {#if !s.run.derived}
                        <p class="unproved-line">
                          The recorded Prolog run did not prove this statement.
                        </p>
                      {/if}
                    </div>
                  {:else}
                    {@const firstMeta = strengthLabel(lg.items[0]!.statement)}
                    {@const expanded = isGroupExpanded(
                      p.id,
                      lgIdx,
                      lg.items.map((x) => x.statement),
                      'lift-',
                    )}
                    {@const shownItems = expanded ? lg.items : lg.items.slice(0, 4)}
                    <div class="stmt-row group-row" class:row-warn={firstMeta.warn}>
                      <div class="stmt-badges">
                        <span class="kind-chip">{KIND_LABEL[p.kind]}</span>
                        <span class="loc-text">{passagePlace(p)}</span>
                        <span class="strength-chip" class:strength-warn={firstMeta.warn}>
                          {firstMeta.label}
                        </span>
                        <span class="group-count">
                          {lg.items.length} matching conditions
                        </span>
                        {#if lg.items.every((x) => x.statement.form === 'sentence')}
                          <span class="kb-chip">Knowledge-base sentence</span>
                        {/if}
                      </div>
                      <p class="stmt-concl group-concl">{lg.conclusion}</p>

                      <ul class="cond-list">
                        {#each shownItems as entry (entry.statement.n)}
                          {@const s = entry.statement}
                          {@const open = isSelectedStatement(p.id, s.n)}
                          <li class="cond-row cond-row-hit" class:row-open={open}>
                            <div class="cond-row-body">
                              <p class="matched-tag">
                                Matches: {entry.matchedFacts.map((f) => f.label).join(', ')}
                              </p>
                              {#if s.condition !== null}
                                <p class="stmt-cond">
                                  If
                                  {#each highlightCondition(s.condition, activeAnswerFacts) as part, idx (idx)}
                                    {#if part.hit}
                                      <mark class="cond-hit">{part.text}</mark>
                                    {:else}
                                      {part.text}
                                    {/if}
                                  {/each}
                                </p>
                              {/if}
                              {#if s.run.example !== undefined && s.run.computed !== undefined}
                                <p class="calc-line">
                                  Calculated with example input
                                  <code>{s.run.example}</code> (example): engine returned
                                  <code>{s.run.computed.join(', ')}</code>.
                                </p>
                              {/if}
                              {#if !s.run.derived}
                                <p class="unproved-line">
                                  The recorded Prolog run did not prove this statement.
                                </p>
                              {/if}
                            </div>
                            <button
                              type="button"
                              class="ev-btn"
                              aria-pressed={open}
                              onclick={(e) => void openEvidence(p.id, s.n, e.currentTarget)}
                            >
                              {open ? 'Evidence open' : 'Evidence'}
                            </button>
                          </li>
                        {/each}
                      </ul>

                      {#if lg.items.length > 4}
                        <div class="group-more">
                          <button
                            type="button"
                            class="text-btn"
                            aria-expanded={expanded}
                            onclick={() => toggleGroup(p.id, lgIdx, 'lift-')}
                          >
                            {expanded
                              ? 'Show fewer matching conditions'
                              : `Show ${lg.items.length - 4} more matching conditions`}
                          </button>
                        </div>
                      {/if}
                    </div>
                  {/if}
                {/each}
              </div>
            {/if}
          </section>
        {/if}

        {#if activeAnswerFacts.length > 0 || supersededEntries.length > 0}
          <h2 class="all-passages-heading">
            {supersededEntries.length > 0 && activeAnswerFacts.length === 0
              ? 'Active passages in this answer'
              : 'All active passages in this answer'}
          </h2>
        {/if}

        <!-- Active passages in answer order -->
        {#each answerPassages as bundle (bundle.passage.id)}
          {#if bundle.rules.length > 0 || bundle.examples.length > 0}
            {@const p = bundle.passage}
            <article class="passage-block" aria-labelledby="p-{p.id}">
              <header class="passage-head">
                <div class="passage-kind-row">
                  <h2 id="p-{p.id}" class="passage-kind">{KIND_LABEL[p.kind]}</h2>
                  <span class="passage-loc">{passagePlace(p)}</span>
                </div>
                {#if p.grade !== null}
                  <p class="passage-grade">{gradeText(p.grade)}</p>
                {/if}
                <p class="passage-section">{p.section}</p>
              </header>

              {#if bundle.groups.length > 0}
                <div class="stmt-ledger">
                  {#each bundle.groups as group, gIdx (groupKey(p.id, gIdx))}
                    {#if group.items.length === 1}
                      {@const s = group.items[0]!}
                      {@const meta = strengthLabel(s)}
                      {@const open = isSelectedStatement(p.id, s.n)}
                      {@const isHit = liftedKeySet.has(`${p.id}:${String(s.n)}`)}
                      <div
                        class="stmt-row"
                        class:row-warn={meta.warn}
                        class:row-matched={isHit}
                        class:row-open={open}
                      >
                        <div class="stmt-top">
                          <div class="stmt-badges">
                            <span class="strength-chip" class:strength-warn={meta.warn}>
                              {meta.label}
                            </span>
                            {#if s.form === 'sentence'}
                              <span class="kb-chip">Knowledge-base sentence</span>
                            {/if}
                            {#if isHit}
                              <span class="hit-chip">Matches ticked facts</span>
                            {/if}
                          </div>
                          <button
                            type="button"
                            class="ev-btn"
                            aria-pressed={open}
                            onclick={(e) => void openEvidence(p.id, s.n, e.currentTarget)}
                          >
                            {open ? 'Evidence open' : 'Evidence'}
                          </button>
                        </div>

                        {#if s.condition !== null}
                          <p class="stmt-cond">
                            If
                            {#each highlightCondition(s.condition, activeAnswerFacts) as part, idx (idx)}
                              {#if part.hit}
                                <mark class="cond-hit">{part.text}</mark>
                              {:else}
                                {part.text}
                              {/if}
                            {/each}
                          </p>
                        {/if}

                        <p class="stmt-concl">{s.conclusion}</p>

                        {#if s.run.example !== undefined && s.run.computed !== undefined}
                          <p class="calc-line">
                            Calculated with example input
                            <code>{s.run.example}</code> (example): engine returned
                            <code>{s.run.computed.join(', ')}</code>.
                          </p>
                        {/if}

                        {#if !s.run.derived}
                          <p class="unproved-line">
                            The recorded Prolog run did not prove this statement.
                          </p>
                        {/if}
                      </div>
                    {:else}
                      {@const firstMeta = strengthLabel(group.items[0]!)}
                      {@const expanded = isGroupExpanded(p.id, gIdx, group.items)}
                      {@const shownItems = expanded ? group.items : group.items.slice(0, 4)}
                      <div class="stmt-row group-row" class:row-warn={firstMeta.warn}>
                        <div class="stmt-badges">
                          <span class="strength-chip" class:strength-warn={firstMeta.warn}>
                            {firstMeta.label}
                          </span>
                          <span class="group-count">
                            Applies under {group.items.length} conditions
                          </span>
                          {#if group.items.every((s) => s.form === 'sentence')}
                            <span class="kb-chip">Knowledge-base sentence</span>
                          {/if}
                        </div>
                        <p class="stmt-concl group-concl">{group.conclusion}</p>

                        <ul class="cond-list">
                          {#each shownItems as s (s.n)}
                            {@const open = isSelectedStatement(p.id, s.n)}
                            {@const isHit = liftedKeySet.has(`${p.id}:${String(s.n)}`)}
                            <li
                              class="cond-row"
                              class:row-open={open}
                              class:cond-row-hit={isHit}
                            >
                              <div class="cond-row-body">
                                {#if s.condition !== null}
                                  <p class="stmt-cond">
                                    If
                                    {#each highlightCondition(s.condition, activeAnswerFacts) as part, idx (idx)}
                                      {#if part.hit}
                                        <mark class="cond-hit">{part.text}</mark>
                                      {:else}
                                        {part.text}
                                      {/if}
                                    {/each}
                                  </p>
                                {:else}
                                  <p class="stmt-cond">Holds without a further condition.</p>
                                {/if}
                                {#if s.form === 'sentence' && !group.items.every((x) => x.form === 'sentence')}
                                  <span class="kb-chip">Knowledge-base sentence</span>
                                {/if}
                                {#if s.run.example !== undefined && s.run.computed !== undefined}
                                  <p class="calc-line">
                                    Calculated with example input
                                    <code>{s.run.example}</code> (example): engine returned
                                    <code>{s.run.computed.join(', ')}</code>.
                                  </p>
                                {/if}
                                {#if !s.run.derived}
                                  <p class="unproved-line">
                                    The recorded Prolog run did not prove this statement.
                                  </p>
                                {/if}
                              </div>
                              <button
                                type="button"
                                class="ev-btn"
                                aria-pressed={open}
                                onclick={(e) => void openEvidence(p.id, s.n, e.currentTarget)}
                              >
                                {open ? 'Evidence open' : 'Evidence'}
                              </button>
                            </li>
                          {/each}
                        </ul>

                        {#if group.items.length > 4}
                          <div class="group-more">
                            <button
                              type="button"
                              class="text-btn"
                              aria-expanded={expanded}
                              onclick={() => toggleGroup(p.id, gIdx)}
                            >
                              {expanded
                                ? 'Show fewer conditions'
                                : `Show ${group.items.length - 4} more conditions`}
                            </button>
                          </div>
                        {/if}
                      </div>
                    {/if}
                  {/each}
                </div>
              {/if}

              {#if bundle.examples.length > 0}
                <aside class="examples-aside" aria-label="Examples named in this passage">
                  <h3 class="examples-title">Examples named in this passage (not advice)</h3>
                  <ul class="examples-list">
                    {#each bundle.examples as ex (ex.n)}
                      {@const open = isSelectedStatement(p.id, ex.n)}
                      <li class="example-row" class:row-open={open}>
                        <span class="example-text">
                          <strong>{ex.examples[0]}</strong>: {ex.examples.slice(1).join(', ')}
                        </span>
                        <button
                          type="button"
                          class="ev-btn"
                          aria-pressed={open}
                          onclick={(e) => void openEvidence(p.id, ex.n, e.currentTarget)}
                        >
                          {open ? 'Evidence open' : 'Evidence'}
                        </button>
                      </li>
                    {/each}
                  </ul>
                </aside>
              {/if}
            </article>
          {/if}
        {/each}

        {#if relatedQuestions.length > 0}
          <nav class="related-nav" aria-labelledby="related-heading">
            <h2 id="related-heading" class="related-title">Related prepared questions</h2>
            <ul class="related-list">
              {#each relatedQuestions as rq (rq.id)}
                <li>
                  <a
                    href={hashOf({ view: 'question', id: rq.id, at: null })}
                    class="q-link"
                    onclick={(e) => openQuestion(e, rq.id)}
                  >
                    {rq.text}
                  </a>
                </li>
              {/each}
            </ul>
          </nav>
        {/if}
      </div>
    </main>
  {/if}
</div>

<style>
  .shell {
    max-width: 78rem;
    margin: 0 auto;
    padding: 0.95rem 1.25rem 2.5rem;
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

  .state-box {
    max-width: 42rem;
    padding: 1.5rem;
    background: var(--surface-raised);
    border: 1px solid var(--border);
  }

  .state-box h1 {
    margin: 0 0 0.5rem;
    font-family: var(--font-prose);
    font-size: 1.5rem;
  }

  /* Page header (finder) */
  .page-head {
    margin-bottom: 0.85rem;
    padding-bottom: 0.7rem;
    border-bottom: 1px solid var(--border);
  }

  .page-title {
    margin: 0;
    font-family: var(--font-prose);
    font-size: clamp(1.35rem, 2.2vw, 1.85rem);
    line-height: 1.2;
    font-weight: 600;
    max-width: 48ch;
  }

  .page-lead {
    margin: 0.35rem 0 0;
    max-width: 72ch;
    color: var(--text-muted);
    font-size: 0.90625rem;
  }

  /* Finder 2-column workbench */
  .finder-layout {
    display: grid;
    grid-template-columns: minmax(21.5rem, 26rem) minmax(0, 1fr);
    gap: 1.15rem;
    align-items: start;
  }

  /* Situation facts rail — the one bold element */
  .facts-rail,
  .answer-facts-rail {
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    border-top: 3px solid var(--action);
    padding: 0.75rem 0.85rem;
    min-width: 0;
  }

  .facts-mobile-bar,
  .mobile-active-facts,
  .mobile-facts-hint {
    display: none;
  }

  .facts-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .facts-title {
    margin: 0;
    font-size: 1rem;
    line-height: 1.25;
    font-weight: 700;
  }

  .facts-sub {
    margin: 0.12rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
    line-height: 1.35;
  }

  .fact-group {
    border: 0;
    margin: 0.5rem 0 0;
    padding: 0.45rem 0 0;
    border-top: 1px solid var(--border);
    min-width: 0;
  }

  .fact-group:first-of-type {
    margin-top: 0;
    padding-top: 0.4rem;
  }

  .fact-group-title {
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text);
    padding: 0 0 0.28rem;
    float: left;
    width: 100%;
  }

  .fact-grid {
    clear: both;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.28rem;
  }

  .rail-fact-list {
    display: grid;
    gap: 0.35rem;
    margin-top: 0.5rem;
  }

  .rail-kb-note {
    margin: 0.75rem 0 0;
    padding-top: 0.65rem;
    border-top: 1px solid var(--border);
    font-size: 0.8125rem;
    color: var(--text-muted);
    line-height: 1.4;
  }

  .fact-cell {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.36rem;
    padding: 0.26rem 0.42rem;
    background: var(--surface-raised);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 0.8125rem;
    line-height: 1.22;
    cursor: pointer;
    min-width: 0;
  }

  .fact-cell:hover {
    border-color: var(--action);
  }

  .fact-cell:has(:focus-visible) {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .fact-cell-checked {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }

  .fact-check {
    margin: 0;
    width: 0.9rem;
    height: 0.9rem;
    accent-color: var(--action);
    flex-shrink: 0;
  }

  .fact-cell-checked .fact-check {
    accent-color: var(--action-text);
  }

  .fact-name {
    min-width: 0;
    overflow-wrap: break-word;
    font-weight: 500;
  }

  .fact-count {
    font-variant-numeric: tabular-nums;
    font-size: 0.78125rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .fact-cell-checked .fact-count {
    color: var(--action-text);
  }

  /* Questions ledger */
  .questions-ledger {
    background: var(--surface-raised);
    border: 1px solid var(--border);
    padding: 1rem 1.2rem;
    min-width: 0;
  }

  .search-block {
    margin-bottom: 0.9rem;
  }

  .search-label {
    display: block;
    font-size: 0.9375rem;
    font-weight: 700;
    margin-bottom: 0.3rem;
  }

  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .search-input {
    flex: 1 1 13rem;
    min-width: 0;
    padding: 0.45rem 0.65rem;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    font-size: 0.9375rem;
  }

  .search-input:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .search-help {
    margin: 0.28rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .active-band {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.7rem 0.85rem;
    margin-bottom: 0.85rem;
    background: var(--action);
    color: var(--action-text);
  }

  .active-band-text {
    flex: 1 1 20rem;
    display: grid;
    gap: 0.15rem;
    font-size: 0.875rem;
    min-width: 0;
  }

  .band-clear-btn {
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.32rem 0.68rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .band-clear-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .list-mode-bar,
  .results-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
    padding-bottom: 0.65rem;
    border-bottom: 1px solid var(--border);
  }

  .ledger-heading {
    margin: 0;
    font-size: 1rem;
    line-height: 1.3;
    font-weight: 700;
  }

  .mode-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .mode-btn {
    background: var(--surface-sunken);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.28rem 0.6rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  .mode-btn[aria-pressed='true'] {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }

  .mode-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  /* Ranked & topic question lists */
  .ranked-list,
  .topic-q-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .q-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 11.5rem);
    gap: 0.8rem;
    align-items: start;
    padding: 0.72rem 0;
    border-bottom: 1px solid var(--border);
  }

  .q-row:last-child {
    border-bottom: none;
  }

  .q-row-main {
    min-width: 0;
  }

  .q-topic {
    display: block;
    font-size: 0.8125rem;
    color: var(--text-muted);
    margin-bottom: 0.1rem;
  }

  .q-link {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.16em;
    font-size: 0.95rem;
    line-height: 1.4;
    overflow-wrap: break-word;
  }

  .q-link:hover {
    text-decoration-thickness: 2px;
  }

  .q-link:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .q-match-names,
  .q-search-note {
    margin: 0.22rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .q-row-meter {
    display: grid;
    gap: 0.22rem;
    text-align: right;
    justify-items: end;
    font-variant-numeric: tabular-nums;
  }

  .meter-label {
    font-size: 0.8125rem;
    color: var(--text);
  }

  .meter-track {
    width: 100%;
    height: 0.42rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
  }

  .meter-fill {
    height: 100%;
    background: var(--action);
  }

  .meter-total,
  .q-count-only {
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .topic-section {
    padding: 0.72rem 0;
    border-bottom: 1px solid var(--border);
  }

  .topic-section:last-child {
    border-bottom: none;
  }

  .topic-heading {
    margin: 0 0 0.35rem;
    font-size: 0.90625rem;
    font-weight: 700;
    color: var(--text);
  }

  .q-simple-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.28rem 0;
  }

  .q-simple-row + .q-simple-row {
    border-top: 1px solid var(--surface-sunken);
  }

  .unmatched-wrap {
    margin-top: 0.9rem;
    padding-top: 0.8rem;
    border-top: 1px solid var(--border);
  }

  .unmatched-list {
    margin-top: 0.6rem;
  }

  .empty-block {
    padding: 1.1rem 0;
  }

  .empty-block p {
    margin: 0 0 0.7rem;
  }

  .empty-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  /* Shared buttons */
  .primary-btn,
  .secondary-btn,
  .back-btn,
  .ev-btn {
    padding: 0.36rem 0.72rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid var(--border);
  }

  .primary-btn {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }

  .secondary-btn,
  .back-btn {
    background: var(--surface-raised);
    color: var(--text);
  }

  .back-btn:hover,
  .secondary-btn:hover,
  .ev-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .ev-btn {
    background: var(--surface-sunken);
    color: var(--text);
    padding: 0.2rem 0.55rem;
    font-size: 0.78125rem;
    flex-shrink: 0;
  }

  .ev-btn[aria-pressed='true'] {
    background: var(--action);
    border-color: var(--action);
    color: var(--action-text);
  }

  .text-btn {
    background: transparent;
    border: none;
    padding: 0.15rem 0.2rem;
    color: var(--action);
    font-size: 0.8125rem;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.16em;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .primary-btn:focus-visible,
  .secondary-btn:focus-visible,
  .back-btn:focus-visible,
  .ev-btn:focus-visible,
  .text-btn:focus-visible,
  .mobile-facts-toggle:focus-visible,
  .active-fact-btn:focus-visible,
  .exclusions-summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  /* Answer header (compact so statements and evidence appear high in the viewport) */
  .answer-top {
    margin-bottom: 0.85rem;
  }

  .answer-nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem 0.85rem;
    margin-bottom: 0.6rem;
  }

  .answer-nav-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }

  .answer-topic {
    font-size: 0.84375rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .honesty-note {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .answer-title {
    margin: 0;
    font-family: var(--font-prose);
    font-size: clamp(1.3rem, 2.1vw, 1.7rem);
    line-height: 1.22;
    font-weight: 600;
    max-width: 58ch;
  }

  .answer-meta {
    margin: 0.35rem 0 0;
    max-width: 78ch;
    font-size: 0.84375rem;
    color: var(--text-muted);
    line-height: 1.42;
  }

  .exclusions-box {
    margin-top: 0.5rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    padding: 0.42rem 0.7rem;
    font-size: 0.8125rem;
  }

  .exclusions-summary {
    cursor: pointer;
    color: var(--text);
    line-height: 1.4;
  }

  .exclusions-list {
    margin: 0.5rem 0 0.15rem;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.32rem;
  }

  .excl-src {
    color: var(--text-muted);
  }

  /* Compact strip above split when Evidence is open */
  .answer-facts-strip {
    margin-bottom: 0.85rem;
    padding: 0.5rem 0.75rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    border-top: 3px solid var(--action);
  }

  .strip-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.4rem;
  }

  .strip-mobile-toggle {
    display: none;
  }

  .strip-title {
    margin: 0;
    font-size: 0.84375rem;
    font-weight: 700;
  }

  .strip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .strip-fact-cell {
    flex: 0 1 auto;
    max-width: 100%;
  }

  /* Answer workspace: unified left-rail when closed, right-evidence split when open */
  .answer-workspace {
    display: grid;
    grid-template-columns: minmax(0, 52rem);
    gap: 1.15rem;
    align-items: start;
  }

  .answer-workspace.answer-with-rail {
    grid-template-columns: minmax(17.5rem, 20.5rem) minmax(0, 1fr);
  }

  .answer-workspace.answer-with-rail .answer-facts-rail {
    grid-column: 1;
    grid-row: 1;
    position: sticky;
    top: 0.9rem;
  }

  .answer-workspace.answer-with-rail .answer-column {
    grid-column: 2;
    grid-row: 1;
  }

  .answer-workspace.answer-with-evidence {
    grid-template-columns: minmax(0, 1fr) minmax(24rem, 29.5rem);
  }

  .answer-workspace.answer-with-evidence .answer-column {
    grid-column: 1;
    grid-row: 1;
  }

  .answer-column {
    min-width: 0;
  }

  .evidence-slot {
    min-width: 0;
    grid-column: 2;
    grid-row: 1;
    position: sticky;
    top: 0.9rem;
    max-height: calc(100vh - 1.8rem);
    overflow-y: auto;
  }

  .missing-ev {
    padding: 0.9rem;
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-left: 4px solid var(--warn);
  }

  .kb-sentence-legend {
    margin: 0 0 0.7rem;
    padding: 0.42rem 0.68rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  /* Lifted matching statements */
  .lifted-section {
    margin-bottom: 1rem;
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-left: 4px solid var(--action);
    padding: 0.85rem 1rem;
  }

  .lifted-head {
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--border);
  }

  .lifted-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
  }

  .lifted-sub {
    margin: 0.15rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .lifted-empty {
    margin: 0.55rem 0 0;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .all-passages-heading {
    margin: 0.25rem 0 0.6rem;
    font-size: 1rem;
    font-weight: 700;
  }

  /* Passages & ruled ledger rows (zero box-in-box nesting) */
  .passage-block {
    margin-bottom: 1rem;
    background: var(--surface-raised);
    border: 1px solid var(--border);
    padding: 0.85rem 1rem 0.6rem;
    min-width: 0;
  }

  .passage-head {
    padding-bottom: 0.55rem;
    border-bottom: 2px solid var(--border);
  }

  .passage-kind-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .passage-kind {
    margin: 0;
    font-size: 0.96875rem;
    font-weight: 700;
  }

  .passage-loc {
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .passage-grade {
    margin: 0.2rem 0 0;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--action);
  }

  .passage-section {
    margin: 0.12rem 0 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .stmt-ledger {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .stmt-row {
    padding: 0.65rem 0.25rem 0.65rem 0.5rem;
    border-top: 1px solid var(--border);
    border-left: 3px solid transparent;
    min-width: 0;
  }

  .stmt-row:first-child {
    border-top: none;
  }

  .row-warn {
    border-left-color: var(--warn);
    padding-left: 0.7rem;
  }

  .row-matched {
    border-left-color: var(--action);
    padding-left: 0.7rem;
  }

  .row-open {
    background: var(--surface-sunken);
    border-left-color: var(--action);
    padding-left: 0.7rem;
    padding-right: 0.55rem;
  }

  .stmt-top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 0.25rem;
  }

  .stmt-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
  }

  .strength-chip,
  .kind-chip,
  .kb-chip,
  .hit-chip {
    display: inline-block;
    padding: 0.04rem 0.38rem;
    font-size: 0.78125rem;
    font-weight: 600;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
  }

  .strength-warn {
    border-color: var(--warn);
    color: var(--warn);
  }

  .hit-chip {
    border-color: var(--action);
    color: var(--action);
  }

  .loc-text,
  .group-count {
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .matched-tag {
    margin: 0 0 0.22rem;
    font-size: 0.8125rem;
    color: var(--action);
    font-weight: 600;
  }

  .stmt-cond {
    margin: 0 0 0.18rem;
    font-size: 0.84375rem;
    color: var(--text-muted);
    line-height: 1.44;
    max-width: 66ch;
    overflow-wrap: break-word;
  }

  .cond-hit {
    background: var(--surface-sunken);
    color: var(--text);
    font-weight: 700;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.14em;
    padding: 0 0.1rem;
  }

  .stmt-concl {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.48;
    color: var(--text);
    max-width: 66ch;
    overflow-wrap: break-word;
  }

  .group-concl {
    margin-top: 0.28rem;
    font-weight: 600;
  }

  .cond-list {
    list-style: none;
    margin: 0.45rem 0 0;
    padding: 0 0 0 0.65rem;
    border-left: 2px solid var(--border);
  }

  .cond-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.6rem;
    padding: 0.36rem 0.35rem;
    border-top: 1px solid var(--surface-sunken);
  }

  .cond-row:first-child {
    border-top: none;
  }

  .cond-row-hit {
    border-left: 3px solid var(--action);
    padding-left: 0.5rem;
  }

  .cond-row-body {
    min-width: 0;
    flex: 1 1 auto;
  }

  .cond-row-body .stmt-cond {
    margin: 0;
    color: var(--text);
  }

  .group-more {
    margin-top: 0.35rem;
  }

  .calc-line {
    margin: 0.3rem 0 0;
    font-size: 0.8125rem;
    color: var(--text);
  }

  .calc-line code {
    font-family: var(--font-code);
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    padding: 0.03rem 0.26rem;
    font-size: 0.8125rem;
  }

  .unproved-line {
    margin: 0.3rem 0 0;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--warn);
  }

  /* Examples aside (never advice) */
  .examples-aside {
    margin: 0.55rem 0 0.35rem;
    padding: 0.6rem 0.75rem;
    background: var(--surface-sunken);
    border-top: 1px solid var(--border);
  }

  .examples-title {
    margin: 0 0 0.35rem;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .examples-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .example-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.6rem;
    padding: 0.28rem 0.35rem;
    border-top: 1px solid var(--border);
    font-size: 0.8125rem;
  }

  .example-row:first-child {
    border-top: none;
  }

  .example-text {
    min-width: 0;
    overflow-wrap: break-word;
  }

  /* Superseded section (clearly separated above active guidance) */
  .superseded-section {
    margin-bottom: 1rem;
    padding: 0.85rem 1rem;
    background: var(--surface-sunken);
    border: 1px solid var(--border);
    border-left: 4px solid var(--warn);
  }

  .superseded-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--warn);
  }

  .superseded-note {
    margin: 0.2rem 0 0.6rem;
    font-size: 0.84375rem;
    color: var(--text-muted);
    max-width: 66ch;
  }

  .superseded-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .superseded-item {
    padding: 0.55rem 0.5rem;
    border-top: 1px solid var(--border);
    background: var(--surface-raised);
  }

  .superseded-item:first-child {
    border-top: 1px solid var(--border);
  }

  .superseded-body {
    margin: 0.25rem 0;
    font-size: 0.90625rem;
    line-height: 1.45;
  }

  .struck {
    text-decoration: line-through;
    color: var(--text-muted);
  }

  .superseded-law {
    margin: 0.25rem 0 0;
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }

  .superseded-law a {
    color: var(--action);
    font-weight: 600;
  }

  .superseded-law a:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  /* Related questions */
  .related-nav {
    margin-top: 1.25rem;
    padding-top: 0.85rem;
    border-top: 1px solid var(--border);
  }

  .related-title {
    margin: 0 0 0.45rem;
    font-size: 0.96875rem;
    font-weight: 700;
  }

  .related-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
  }

  /* Tablet / narrow desktop breakpoints */
  @media (max-width: 63.9375rem) {
    .answer-workspace.answer-with-rail,
    .answer-workspace.answer-with-evidence {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.85rem;
    }

    .answer-workspace.answer-with-rail .answer-facts-rail {
      grid-column: 1;
      grid-row: 1;
      position: static;
    }

    .answer-workspace.answer-with-rail .answer-column,
    .answer-workspace.answer-with-evidence .answer-column {
      grid-column: 1;
      grid-row: 2;
    }

    .evidence-slot {
      grid-column: 1;
      grid-row: 1;
      position: static;
      max-height: none;
      overflow: visible;
    }

    .answer-facts-rail .facts-mobile-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }

    .answer-facts-rail .mobile-active-facts {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.45rem;
    }

    .answer-facts-rail .facts-body {
      display: none;
      margin-top: 0.6rem;
    }

    .answer-facts-rail .facts-body.facts-body-open {
      display: block;
    }

    .rail-kb-note {
      margin-top: 0.55rem;
      padding-top: 0.5rem;
    }

    .strip-title {
      display: none;
    }

    .strip-mobile-toggle {
      display: inline-block;
    }

    .strip-head {
      margin-bottom: 0;
    }

    .strip-grid {
      display: none;
      margin-top: 0.5rem;
    }

    .strip-grid.strip-grid-open {
      display: flex;
    }
  }

  @media (max-width: 53.9375rem) {
    .finder-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.85rem;
    }

    .facts-mobile-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }

    .mobile-facts-hint {
      display: block;
      margin: 0.4rem 0 0;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }

    .mobile-active-facts {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.45rem;
    }

    .facts-body {
      display: none;
      margin-top: 0.65rem;
    }

    .facts-body.facts-body-open {
      display: block;
    }
  }

  .mobile-facts-toggle {
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.38rem 0.68rem;
    font-size: 0.84375rem;
    font-weight: 700;
    cursor: pointer;
  }

  .active-fact-btn {
    background: var(--action);
    color: var(--action-text);
    border: 1px solid var(--action);
    padding: 0.22rem 0.5rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
  }

  /* Phone layout (320px–480px) */
  @media (max-width: 34rem) {
    .shell {
      padding: 0.75rem 0.7rem 2rem;
    }

    .questions-ledger,
    .passage-block,
    .lifted-section,
    .superseded-section,
    .facts-rail,
    .answer-facts-rail {
      padding: 0.7rem 0.7rem;
    }

    .fact-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .q-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.4rem;
    }

    .q-row-meter {
      justify-items: start;
      text-align: left;
    }

    .q-simple-row {
      flex-direction: column;
      gap: 0.12rem;
    }

    .cond-row,
    .example-row {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.35rem;
    }
  }
</style>
