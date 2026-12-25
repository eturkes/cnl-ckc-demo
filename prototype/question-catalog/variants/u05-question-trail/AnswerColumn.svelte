<script lang="ts">
  import {
    KIND_LABEL,
    gradeText,
    pdfHref,
    recordedNote,
    type Catalog,
    type Question,
  } from '../../shared/data.js';
  import {
    answerSummaryLine,
    followUpsFor,
    formatComputed,
    hasKbSentenceForm,
    splitPassage,
    strengthInfo,
    supersededGroupsFor,
    topicOf,
    type PassageParts,
  } from './trail.js';

  interface Props {
    catalog: Catalog;
    question: Question;
    stepIndex: number;
    trailLength: number;
    isActive: boolean;
    trailIds: string[];
    selectedEvidence: { passage: string; n: number } | null;
    jumpRequest: { passageId: string; seq: number } | null;
    onFocusStep: () => void;
    onCloseStep: () => void;
    onOpenEvidence: (passageId: string, n: number) => void;
    onFollow: (targetId: string) => void;
  }

  let {
    catalog,
    question,
    stepIndex,
    trailLength,
    isActive,
    trailIds,
    selectedEvidence,
    jumpRequest,
    onFocusStep,
    onCloseStep,
    onOpenEvidence,
    onFollow,
  }: Props = $props();

  let scrollEl = $state<HTMLElement>();
  let expandAll = $state(false);
  let toggledPassages = $state<Record<string, boolean>>({});
  let expandedGroups = $state<Record<string, boolean>>({});

  let lastQuestionId = '';
  $effect(() => {
    if (question.id !== lastQuestionId) {
      lastQuestionId = question.id;
      expandAll = false;
      toggledPassages = {};
      expandedGroups = {};
    }
  });

  const topic = $derived(topicOf(catalog, question.topic));
  const summaryLine = $derived(answerSummaryLine(catalog, question));
  const hasKbForm = $derived(hasKbSentenceForm(catalog, question));
  const supersededGroups = $derived(supersededGroupsFor(catalog, question));
  const followUps = $derived(followUpsFor(catalog, question));

  const activePassages = $derived<PassageParts[]>(
    question.passages
      .map((pid) => catalog.passages[pid])
      .filter((p): p is NonNullable<typeof p> => p !== undefined)
      .map((p) => splitPassage(p))
      .filter((parts) => parts.conclusionGroups.length > 0 || parts.examples.length > 0),
  );

  const defaultOpenLimit = 3;
  const hasFoldable = $derived(activePassages.length > 6);

  const isPassageOpen = (parts: PassageParts, idx: number): boolean => {
    const pid = parts.passage.id;
    if (selectedEvidence !== null && selectedEvidence.passage === pid) return true;
    if (toggledPassages[pid] !== undefined) return toggledPassages[pid];
    if (expandAll || !hasFoldable) return true;
    return idx < defaultOpenLimit || parts.passage.kind === 'recommendation';
  };

  const togglePassage = (parts: PassageParts, idx: number): void => {
    const next = !isPassageOpen(parts, idx);
    toggledPassages = { ...toggledPassages, [parts.passage.id]: next };
  };

  const toggleExpandAll = (): void => {
    expandAll = !expandAll;
    toggledPassages = {};
  };

  const isGroupExpanded = (groupKey: string, items: { n: number }[], pid: string): boolean => {
    if (expandedGroups[groupKey]) return true;
    if (selectedEvidence !== null && selectedEvidence.passage === pid) {
      const hitIdx = items.findIndex((s) => s.n === selectedEvidence.n);
      if (hitIdx >= 5) return true;
    }
    return false;
  };

  const toggleGroup = (groupKey: string): void => {
    expandedGroups = { ...expandedGroups, [groupKey]: !expandedGroups[groupKey] };
  };

  const isStmtSelected = (pid: string, n: number): boolean =>
    isActive && selectedEvidence !== null && selectedEvidence.passage === pid && selectedEvidence.n === n;

  // Scroll the selected statement into view only if it lies outside the visible scroll window.
  $effect(() => {
    if (!isActive || selectedEvidence === null || scrollEl === undefined) return;
    const key = `${selectedEvidence.passage}:${selectedEvidence.n}`;
    queueMicrotask(() => {
      if (scrollEl === undefined) return;
      const target = scrollEl.querySelector<HTMLElement>(`[data-stmt-key="${CSS.escape(key)}"]`);
      if (target === null) return;
      const box = scrollEl.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      if (rect.top < box.top + 24 || rect.bottom > box.bottom - 24) {
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });
  });

  $effect(() => {
    if (!isActive || jumpRequest === null || scrollEl === undefined) return;
    const pid = jumpRequest.passageId;
    toggledPassages = { ...toggledPassages, [pid]: true };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    queueMicrotask(() => {
      const el = scrollEl?.querySelector<HTMLElement>(`[data-passage-id="${CSS.escape(pid)}"]`);
      el?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' });
    });
  });

  const ex0 = $derived(catalog.exclusions[0]?.condition ?? '');
  const ex1 = $derived(catalog.exclusions[1]?.condition ?? '');
  const exRest = $derived(Math.max(0, catalog.exclusions.length - 2));
</script>

<article
  class="answer-column"
  class:has-spine={trailLength > 1}
  class:is-active={isActive}
  aria-label={question.text}
>
  {#if trailLength > 1}
    <button
      type="button"
      class="column-spine"
      aria-label={`Step ${stepIndex + 1}: ${question.text}. Activate to focus this answer column.`}
      aria-current={isActive ? 'step' : undefined}
      onclick={onFocusStep}
    >
      <span class="spine-step">Step {stepIndex + 1}</span>
      <span class="spine-title">{question.text}</span>
    </button>
  {/if}

  <div class="column-scroll" bind:this={scrollEl}>
    <div class="column-inner">
      <header class="answer-head">
        <div class="head-meta-row">
          <span class="topic-label">{topic?.title ?? question.topic}</span>
          {#if trailLength > 1}
            <div class="step-controls">
              <span class="step-badge">Step {stepIndex + 1} of {trailLength}</span>
              <button type="button" class="inline-btn" onclick={onCloseStep}>Close step</button>
            </div>
          {/if}
        </div>

        {#if isActive}
          <h1 class="question-title">{question.text}</h1>
        {:else}
          <h2 class="question-title">{question.text}</h2>
        {/if}

        <p class="summary-line">{summaryLine}</p>

        {#if catalog.exclusions.length > 0}
          <details class="exclusions-box">
            <summary class="exclusions-summary">
              Recommendations do not apply when {ex0}, or when {ex1}
              {#if exRest > 0}
                ({exRest} more listed conditions).
              {/if}
            </summary>
            <div class="exclusions-body">
              <p class="exclusions-lead">
                The guideline states that its recommendations do not apply under these listed
                conditions:
              </p>
              <ul class="exclusions-list">
                {#each catalog.exclusions as ex, i (i)}
                  <li>
                    <span class="ex-text">{ex.text}</span>
                    <span class="ex-src">
                      {#each ex.sources as src, j (j)}
                        {#if j > 0}, {/if}<code>{src.document}</code> (sentence {src.sentence})
                      {/each}
                    </span>
                  </li>
                {/each}
              </ul>
            </div>
          </details>
        {/if}

        <p class="recorded-note">
          {recordedNote(catalog)} Demonstration only; does not advise on patient care.{#if hasKbForm}
            {' '}Statements labelled <strong>KB sentence</strong> show the knowledge base's own
            controlled-language sentence (hyphens removed).
          {/if}
        </p>
      </header>

      {#if supersededGroups.length > 0}
        <section class="superseded-section" aria-label="No longer applies, superseded by law">
          <div class="superseded-top">
            <h2 class="superseded-title">No longer applies (superseded by law)</h2>
            <p class="not-derived-note">
              Not derived in the recorded Prolog run (superseded statements are excluded).
            </p>
          </div>
          {#each supersededGroups as group (group.passage.id + group.date)}
            <div class="superseded-group" data-passage-id={group.passage.id}>
              <div class="passage-meta-line">
                <span class="kind-name">{KIND_LABEL[group.passage.kind]}</span>
                <span class="passage-section-name">{group.passage.section}</span>
                <a
                  class="page-link"
                  href={pdfHref(group.passage)}
                  target="_blank"
                  rel="noopener noreferrer"
                >Page {group.passage.page}</a>
              </div>
              <p class="superseded-statute">
                <strong>Superseded {group.date}</strong> by
                <a href={group.url} target="_blank" rel="noopener noreferrer">{group.law}</a>.
              </p>
              <div class="stmt-list">
                {#each group.statements as s (s.n)}
                  {@const selected = isStmtSelected(group.passage.id, s.n)}
                  <button
                    type="button"
                    class="stmt-row stmt-superseded"
                    class:selected
                    aria-pressed={selected}
                    data-stmt-key={`${group.passage.id}:${s.n}`}
                    onclick={() => onOpenEvidence(group.passage.id, s.n)}
                  >
                    <span class="stmt-top">
                      <span class="strength-tag is-warn">Superseded</span>
                      <span class="strength-tag is-warn">Not derived</span>
                      <span class="ev-cue">{selected ? 'Viewing evidence' : 'Evidence'}</span>
                    </span>
                    <span class="stmt-conclusion"><del>{s.text}</del></span>
                  </button>
                {/each}
              </div>
            </div>
          {/each}
        </section>
      {/if}

      {#if hasFoldable}
        <div class="fold-bar">
          <span class="fold-status">
            {expandAll
              ? `All ${activePassages.length} passages expanded`
              : `Showing first ${defaultOpenLimit} of ${activePassages.length} passages open`}
          </span>
          <button type="button" class="inline-btn" onclick={toggleExpandAll}>
            {expandAll ? 'Show first 3 passages' : `Expand all ${activePassages.length} passages`}
          </button>
        </div>
      {/if}

      <div class="passages-stack">
        {#each activePassages as parts, pIdx (parts.passage.id)}
          {@const p = parts.passage}
          {@const open = isPassageOpen(parts, pIdx)}
          {@const count = parts.conclusionGroups.reduce((n, g) => n + g.items.length, 0) + parts.examples.length}
          {@const canFoldThis = hasFoldable && pIdx >= defaultOpenLimit && p.kind !== 'recommendation'}

          <section
            class="passage-block"
            class:kind-rec={p.kind === 'recommendation'}
            class:kind-imp={p.kind === 'implementation'}
            class:kind-sup={p.kind === 'supporting'}
            class:is-folded={!open}
            data-passage-id={p.id}
            aria-label={`${KIND_LABEL[p.kind]}: ${p.section}`}
          >
            <div class="passage-header">
              <div class="passage-header-main">
                <div class="passage-kind-row">
                  <span class="kind-name" class:kind-rec-text={p.kind === 'recommendation'}>
                    {KIND_LABEL[p.kind]}
                  </span>
                  {#if p.grade !== null}
                    <span class="grade-label">{gradeText(p.grade)}</span>
                  {/if}
                </div>
                <div class="passage-loc-row">
                  <span class="passage-section-name">{p.section}</span>
                  <a
                    class="page-link"
                    href={pdfHref(p)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >Page {p.page}</a>
                </div>
              </div>

              {#if canFoldThis}
                <button
                  type="button"
                  class="inline-btn"
                  aria-expanded={open}
                  onclick={() => togglePassage(parts, pIdx)}
                >
                  {open ? 'Hide' : `Show ${count} ${count === 1 ? 'statement' : 'statements'}`}
                </button>
              {/if}
            </div>

            {#if open}
              <details class="source-inline">
                <summary class="source-inline-summary">Read CDC passage verbatim</summary>
                <blockquote class="source-inline-quote">{p.source}</blockquote>
              </details>

              {#if parts.conclusionGroups.length > 0}
                <div class="stmt-list">
                  {#each parts.conclusionGroups as group, gIdx (group.conclusion + gIdx)}
                    {@const first = group.items[0]!}
                    {@const sInfo = strengthInfo(first)}

                    {#if group.items.length === 1}
                      {@const s = first}
                      {@const selected = isStmtSelected(p.id, s.n)}
                      <button
                        type="button"
                        class="stmt-row"
                        class:selected
                        aria-pressed={selected}
                        data-stmt-key={`${p.id}:${s.n}`}
                        onclick={() => onOpenEvidence(p.id, s.n)}
                      >
                        <span class="stmt-top">
                          <span class="strength-tag" class:is-warn={sInfo.isNegative}>
                            {sInfo.label}
                          </span>
                          {#if s.form === 'sentence'}
                            <span class="meta-tag">KB sentence</span>
                          {/if}
                          {#if !s.run.derived}
                            <span class="strength-tag is-warn">Not derived</span>
                          {/if}
                          <span class="ev-cue">{selected ? 'Viewing evidence' : 'Evidence'}</span>
                        </span>

                        <span class="stmt-conclusion">{s.conclusion}</span>

                        {#if s.condition !== null}
                          <span class="stmt-condition">If {s.condition}.</span>
                        {/if}

                        {#if s.run.example !== undefined && s.run.computed !== undefined}
                          <span class="calc-inline">
                            Prolog example run: input <code>{s.run.example}</code> (example) gives
                            <code>{formatComputed(s.run.computed)}</code>
                          </span>
                        {/if}

                        {#if !s.run.derived}
                          <span class="not-derived-inline">
                            The recorded Prolog run did not prove this statement.
                          </span>
                        {/if}
                      </button>
                    {:else}
                      {@const gKey = `${p.id}::${gIdx}`}
                      {@const gOpen = isGroupExpanded(gKey, group.items, p.id)}
                      {@const shownItems = gOpen ? group.items : group.items.slice(0, 5)}
                      <div class="conclusion-group">
                        <div class="conclusion-head">
                          <span class="strength-tag" class:is-warn={sInfo.isNegative}>
                            {sInfo.label}
                          </span>
                          <p class="group-conclusion-text">{group.conclusion}</p>
                          <p class="group-count-label">
                            Applies under {group.items.length} conditions (select any condition for
                            evidence):
                          </p>
                        </div>

                        <div class="cond-list">
                          {#each shownItems as s (s.n)}
                            {@const selected = isStmtSelected(p.id, s.n)}
                            <button
                              type="button"
                              class="cond-row"
                              class:selected
                              aria-pressed={selected}
                              data-stmt-key={`${p.id}:${s.n}`}
                              onclick={() => onOpenEvidence(p.id, s.n)}
                            >
                              <span class="cond-text">
                                {#if s.condition !== null}
                                  If {s.condition}.
                                {:else}
                                  Applies without an added condition.
                                {/if}
                              </span>
                              <span class="cond-tail">
                                {#if s.form === 'sentence'}
                                  <span class="meta-tag">KB sentence</span>
                                {/if}
                                {#if !s.run.derived}
                                  <span class="strength-tag is-warn">Not derived</span>
                                {/if}
                                {#if s.run.example !== undefined && s.run.computed !== undefined}
                                  <span class="calc-pill">
                                    Input <code>{s.run.example}</code> (example) gives
                                    <code>{formatComputed(s.run.computed)}</code>
                                  </span>
                                {/if}
                                <span class="ev-cue">{selected ? 'Viewing' : 'Evidence'}</span>
                              </span>
                            </button>
                          {/each}
                        </div>

                        {#if group.items.length > 5}
                          <button
                            type="button"
                            class="inline-btn more-cond-btn"
                            onclick={() => toggleGroup(gKey)}
                          >
                            {gOpen
                              ? 'Show fewer conditions'
                              : `Show ${group.items.length - 5} more conditions`}
                          </button>
                        {/if}
                      </div>
                    {/if}
                  {/each}
                </div>
              {/if}

              {#if parts.examples.length > 0}
                <div class="examples-inset" role="region" aria-label="Examples named in this passage">
                  <div class="examples-head-row">
                    <h3 class="examples-heading">Examples named in this passage</h3>
                    <span class="examples-caption">Examples from guideline text, not advice</span>
                  </div>
                  <ul class="examples-list">
                    {#each parts.examples as ex (ex.n)}
                      {@const selected = isStmtSelected(p.id, ex.n)}
                      <li>
                        <button
                          type="button"
                          class="example-row"
                          class:selected
                          aria-pressed={selected}
                          data-stmt-key={`${p.id}:${ex.n}`}
                          onclick={() => onOpenEvidence(p.id, ex.n)}
                        >
                          <span class="example-body">
                            <strong>{ex.examples[0] ?? 'Example'}</strong>:
                            {ex.examples.slice(1).join(', ')}
                          </span>
                          <span class="ev-cue">{selected ? 'Viewing' : 'Evidence'}</span>
                        </button>
                      </li>
                    {/each}
                  </ul>
                </div>
              {/if}
            {/if}
          </section>
        {/each}
      </div>

      <footer class="answer-trail-footer" aria-label="Continue the trail from this answer">
        <h2 class="footer-heading">Continue the trail</h2>
        <p class="footer-help">
          Select a question below to open its answer in a new column to the right.
        </p>

        {#if followUps.linked.length > 0}
          <h3 class="footer-sub">Linked by shared guideline passages</h3>
          <ul class="footer-links">
            {#each followUps.linked as item (item.question.id)}
              {@const open = trailIds.includes(item.question.id)}
              <li>
                <button
                  type="button"
                  class="footer-link-btn"
                  class:already-open={open}
                  onclick={() => onFollow(item.question.id)}
                >
                  <span class="footer-link-text">{item.question.text}</span>
                  <span class="footer-link-meta">
                    {item.reason}{open ? ' (open in trail)' : ''}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}

        {#if followUps.inTopic.length > 0}
          <h3 class="footer-sub">
            {followUps.linked.length > 0
              ? `More questions in ${topic?.title ?? 'this topic'}`
              : `Questions in ${topic?.title ?? 'this topic'}`}
          </h3>
          <ul class="footer-links">
            {#each followUps.inTopic as peer (peer.id)}
              {@const open = trailIds.includes(peer.id)}
              <li>
                <button
                  type="button"
                  class="footer-link-btn"
                  class:already-open={open}
                  onclick={() => onFollow(peer.id)}
                >
                  <span class="footer-link-text">{peer.text}</span>
                  <span class="footer-link-meta">
                    {peer.counts.statements} statements{open ? ' (open in trail)' : ''}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </footer>
    </div>
  </div>
</article>

<style>
  .answer-column {
    display: flex;
    flex-direction: row;
    min-width: 0;
    background: var(--surface-raised);
    border-left: 1px solid var(--border);
  }

  .column-spine {
    flex: 0 0 44px;
    width: 44px;
    border: none;
    border-right: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    background: var(--surface);
    color: var(--text);
    padding: 0.85rem 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.65rem;
    cursor: pointer;
    overflow: hidden;
  }

  .answer-column.is-active .column-spine {
    background: var(--surface-sunken);
    border-right-color: var(--action);
  }

  .column-spine:hover {
    background: var(--surface-sunken);
    color: var(--action);
  }

  .column-spine:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .spine-step {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--action);
    flex: 0 0 auto;
  }

  .spine-title {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 0.84375rem;
    font-weight: 600;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-height: calc(100% - 4.5rem);
  }

  .column-scroll {
    flex: 1 1 auto;
    min-width: 0;
    overflow-y: auto;
    height: 100%;
  }

  .column-inner {
    max-width: 44rem;
    padding: 1.05rem 1.55rem 2.75rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .answer-head {
    display: flex;
    flex-direction: column;
    gap: 0.42rem;
    padding-bottom: 0.85rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  }

  .head-meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .topic-label {
    font-size: 0.84375rem;
    font-weight: 600;
    color: var(--action);
  }

  .step-controls {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .step-badge {
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .inline-btn {
    min-height: 2rem;
    padding: 0.22rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface);
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .inline-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .question-title {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1.44rem;
    font-weight: 600;
    line-height: 1.24;
    color: var(--text);
    max-width: 35ch;
  }

  .summary-line {
    margin: 0;
    font-size: 0.875rem;
    color: var(--text-muted);
    line-height: 1.45;
  }

  .exclusions-box {
    border-top: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    padding: 0.38rem 0;
  }

  .exclusions-summary {
    cursor: pointer;
    font-size: 0.84375rem;
    line-height: 1.42;
    color: var(--text);
    font-weight: 500;
  }

  .exclusions-body {
    margin-top: 0.55rem;
    padding-top: 0.45rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 32%, transparent);
  }

  .exclusions-lead {
    margin: 0 0 0.4rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .exclusions-list {
    margin: 0;
    padding-left: 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.8125rem;
  }

  .ex-text {
    display: block;
    color: var(--text);
  }

  .ex-src {
    display: block;
    font-size: 0.78125rem;
    color: var(--text-muted);
  }

  .recorded-note {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.48;
    color: var(--text-muted);
  }

  .superseded-section {
    border-left: 4px solid var(--warn);
    background: var(--surface);
    padding: 0.75rem 0.95rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .superseded-top {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .superseded-title {
    margin: 0;
    font-size: 0.96875rem;
    font-weight: 700;
    color: var(--warn);
  }

  .superseded-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .superseded-statute {
    margin: 0;
    font-size: 0.84375rem;
    line-height: 1.45;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .not-derived-note {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--warn);
    font-weight: 600;
  }

  .fold-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.25rem 0;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .fold-status {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .passages-stack {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .passage-block {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding-left: 0.9rem;
    border-left: 3px solid var(--border);
  }

  .passage-block.kind-rec {
    border-left: 4px solid var(--action);
  }

  .passage-block.kind-sup {
    border-left: 2px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .passage-block.is-folded {
    padding-bottom: 0.35rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
  }

  .passage-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .passage-header-main {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
  }

  .passage-kind-row,
  .passage-loc-row,
  .passage-meta-line {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.28rem 0.65rem;
  }

  .kind-name {
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--text);
  }

  .kind-rec-text {
    color: var(--action);
  }

  .grade-label {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text);
    padding: 0.05rem 0.42rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    border-radius: 0.15rem;
  }

  .passage-section-name {
    font-size: 0.84375rem;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .page-link {
    font-size: 0.84375rem;
    font-weight: 600;
    color: var(--action);
    text-underline-offset: 2px;
    white-space: nowrap;
  }

  .source-inline {
    margin: 0;
  }

  .source-inline-summary {
    cursor: pointer;
    font-size: 0.84375rem;
    font-weight: 600;
    color: var(--action);
  }

  .source-inline-quote {
    margin: 0.45rem 0 0;
    padding: 0.7rem 0.85rem;
    background: var(--surface);
    border-left: 2px solid var(--border);
    font-family: var(--font-prose);
    font-size: 0.92rem;
    line-height: 1.6;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .stmt-list {
    display: flex;
    flex-direction: column;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .stmt-row {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.6rem 0.6rem 0.62rem 0.7rem;
    border: none;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .stmt-row.stmt-superseded {
    padding: 0.48rem 0.55rem 0.5rem 0.6rem;
    background: var(--surface-raised);
  }

  .stmt-row:hover,
  .cond-row:hover,
  .example-row:hover {
    background: var(--surface);
    border-left-color: var(--action);
  }

  .stmt-row.selected,
  .cond-row.selected,
  .example-row.selected {
    border-left-color: var(--action);
    background: color-mix(in srgb, var(--action) 10%, var(--surface-raised));
  }

  .stmt-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
  }

  .strength-tag,
  .meta-tag {
    display: inline-block;
    padding: 0.04rem 0.38rem;
    border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
    border-radius: 0.15rem;
    font-size: 0.78125rem;
    font-weight: 600;
    color: var(--text);
    background: var(--surface);
  }

  .strength-tag.is-warn {
    border-color: var(--warn);
    color: var(--warn);
  }

  .meta-tag {
    color: var(--text-muted);
  }

  .ev-cue {
    margin-left: auto;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--action);
  }

  .stmt-conclusion {
    font-size: 0.9375rem;
    font-weight: 500;
    line-height: 1.48;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .stmt-condition {
    font-size: 0.865rem;
    line-height: 1.48;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .calc-inline {
    margin-top: 0.12rem;
    padding: 0.25rem 0.5rem;
    background: var(--surface-sunken);
    border-left: 2px solid var(--action);
    font-size: 0.84375rem;
    color: var(--text);
  }

  .calc-pill {
    font-size: 0.8rem;
    color: var(--text);
    padding: 0.05rem 0.38rem;
    background: var(--surface-sunken);
    border-radius: 0.15rem;
  }

  .not-derived-inline {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--warn);
  }

  .conclusion-group {
    padding: 0.65rem 0 0.5rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .conclusion-head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
    padding: 0 0.2rem;
  }

  .group-conclusion-text {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.48;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .group-count-label {
    margin: 0;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .cond-list {
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border-top: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .cond-row {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    padding: 0.5rem 0.65rem;
    border: none;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 35%, transparent);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .cond-text {
    font-size: 0.865rem;
    line-height: 1.46;
    color: var(--text);
    overflow-wrap: anywhere;
  }

  .cond-tail {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
  }

  .more-cond-btn {
    align-self: flex-start;
  }

  .examples-inset {
    padding: 0.65rem 0.8rem;
    background: var(--surface-sunken);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .examples-head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 0.75rem;
  }

  .examples-heading {
    margin: 0;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--text);
  }

  .examples-caption {
    font-size: 0.78125rem;
    color: var(--text-muted);
  }

  .examples-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .example-row {
    width: 100%;
    text-align: left;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.42rem 0.55rem;
    border: none;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 34%, transparent);
    background: transparent;
    color: var(--text);
    font-size: 0.865rem;
    line-height: 1.45;
    cursor: pointer;
  }

  .example-body {
    overflow-wrap: anywhere;
  }

  .answer-trail-footer {
    margin-top: 0.75rem;
    padding-top: 1.15rem;
    border-top: 2px solid color-mix(in srgb, var(--border) 55%, transparent);
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .footer-heading {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
  }

  .footer-help {
    margin: 0;
    font-size: 0.84375rem;
    color: var(--text-muted);
  }

  .footer-sub {
    margin: 0.35rem 0 0;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--text);
  }

  .footer-links {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .footer-links li {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .footer-link-btn {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
    padding: 0.58rem 0.75rem;
    border: none;
    border-left: 3px solid var(--action);
    background: var(--surface);
    color: var(--text);
    cursor: pointer;
  }

  .footer-link-btn.already-open {
    border-left-color: var(--border);
  }

  .footer-link-btn:hover {
    background: var(--surface-sunken);
  }

  .footer-link-text {
    font-size: 0.90625rem;
    font-weight: 600;
    line-height: 1.4;
    color: var(--text);
  }

  .footer-link-meta {
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  code {
    font-family: var(--font-code);
    font-size: 0.85em;
  }

  a {
    color: var(--action);
    text-underline-offset: 2px;
  }

  button:focus-visible,
  a:focus-visible,
  summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 899px) {
    .answer-column {
      position: static;
      border-left: none;
      width: 100%;
    }

    .column-spine {
      display: none;
    }

    .column-scroll {
      overflow-y: visible;
      height: auto;
    }

    .column-inner {
      padding: 0.85rem 0.85rem 2.25rem;
      gap: 0.85rem;
    }

    .question-title {
      font-size: 1.26rem;
    }

    .passage-block {
      padding-left: 0.65rem;
    }

    .superseded-section {
      padding: 0.65rem 0.75rem;
    }

    .example-row {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.2rem;
    }
  }
</style>
