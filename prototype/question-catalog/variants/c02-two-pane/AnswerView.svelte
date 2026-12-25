<script lang="ts">
  import {
    gradeText,
    hashOf,
    KIND_LABEL,
    pdfHref,
    recordedNote,
    type Catalog,
    type Question,
  } from '../../shared/data.js';
  import {
    formatCalculation,
    formatExamplePair,
    letterLabel,
    statementKey,
    strengthLabel,
    type AnswerModel,
  } from './model.js';

  interface Props {
    catalog: Catalog;
    question: Question;
    model: AnswerModel;
    selectedKey: string | null;
    hasEvidenceOpen: boolean;
    backLabel: string;
    onBack: () => void;
    onSelectStatement: (passageId: string, n: number) => void;
    onSelectQuestion: (id: string) => void;
  }

  let {
    catalog,
    question,
    model,
    selectedKey,
    hasEvidenceOpen,
    backLabel,
    onBack,
    onSelectStatement,
    onSelectQuestion,
  }: Props = $props();

  const uid = $props.id();
  let exclusionsOpen = $state(false);
  let ledgerRoot = $state<HTMLElement | undefined>(undefined);

  const topicTitle = $derived(
    catalog.topics.find((t) => t.id === question.topic)?.title ?? question.topic,
  );

  const previewExclusions = $derived(catalog.exclusions.slice(0, 3));
  const remainingExclusionsCount = $derived(
    Math.max(0, catalog.exclusions.length - previewExclusions.length),
  );

  const relatedQuestions = $derived(
    question.related
      .map((id) => catalog.questions.find((q) => q.id === id))
      .filter((q): q is Question => q !== undefined),
  );

  // Scroll the selected statement into view when opened via hash or navigation.
  $effect(() => {
    if (selectedKey === null || ledgerRoot === undefined) return;
    const escaped = CSS.escape(selectedKey);
    const activeEl = ledgerRoot.querySelector<HTMLElement>(`[data-stmt-key="${escaped}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  });

  const handleRowClick = (event: MouseEvent, passageId: string, n: number): void => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button, summary') !== null) return;
    if (window.getSelection()?.toString()) return;
    onSelectStatement(passageId, n);
  };

  const handleRelatedClick = (event: MouseEvent, id: string): void => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onSelectQuestion(id);
  };
</script>

<article
  class="answer-pane"
  class:narrow-ledger={hasEvidenceOpen}
  aria-labelledby="{uid}-title"
  bind:this={ledgerRoot}
>
  <header class="answer-header">
    <div class="answer-top-row">
      <button type="button" class="back-btn" onclick={onBack}>{backLabel}</button>
      <span class="topic-crumb">{topicTitle}</span>
    </div>

    <h1 id="{uid}-title">{question.text}</h1>

    <dl class="answer-stats" aria-label="Answer summary counts">
      <div class="stat-pill">
        <dt>Passages</dt>
        <dd>{question.counts.passages}</dd>
      </div>
      <div class="stat-pill">
        <dt>Statements</dt>
        <dd>{question.counts.statements}</dd>
      </div>
      <div class="stat-pill">
        <dt>Proved</dt>
        <dd>{question.counts.derived}</dd>
      </div>
      {#if question.recs.length > 0}
        <div class="stat-pill">
          <dt>{question.recs.length === 1 ? 'Recommendation' : 'Recommendations'}</dt>
          <dd>{question.recs.join(', ')}</dd>
        </div>
      {/if}
    </dl>

    {#if model.supersededCount > 0}
      <div class="superseded-alert" role="note">
        <span class="superseded-alert-text">
          {model.supersededCount}
          {model.supersededCount === 1 ? 'statement' : 'statements'} in this answer no longer
          {model.supersededCount === 1 ? 'applies' : 'apply'}.
        </span>
        <a class="superseded-jump" href="#superseded-section">Jump to superseded statements</a>
      </div>
    {/if}

    <div class="provenance-strip">
      <p class="recorded-note">
        {recordedNote(catalog)} Reference demo only; not for clinical care or decisions about a real
        patient.
      </p>
      {#if model.hasKbSentences}
        <p class="kb-sentence-note">
          Statements labelled KB sentence show the knowledge base's own sentence wording.
        </p>
      {/if}
    </div>

    <details class="exclusions-bar" bind:open={exclusionsOpen}>
      <summary class="exclusions-summary">
        <span class="exclusions-preview">
          <strong>Recommendations do not apply when:</strong>
          {previewExclusions.map((e) => e.condition).join('; ')}{#if remainingExclusionsCount > 0};
            and {remainingExclusionsCount} further listed conditions{/if}.
        </span>
        <span class="exclusions-action">
          {exclusionsOpen
            ? 'Hide conditions'
            : `Show all ${String(catalog.exclusions.length)} conditions`}
        </span>
      </summary>
      <div class="exclusions-body">
        <p class="exclusions-intro">
          The guideline states that its recommendations do not apply under each listed condition:
        </p>
        <ul class="exclusions-list">
          {#each catalog.exclusions as ex (ex.condition)}
            <li>
              <span class="exclusion-text">{ex.text}</span>
              <span class="exclusion-src">
                {ex.sources.map((s) => `${s.document}:${String(s.sentence)}`).join(', ')}
              </span>
            </li>
          {/each}
        </ul>
      </div>
    </details>
  </header>

  <div class="ledger-columns-head" aria-hidden="true">
    <span>No.</span>
    <span>Derived statement</span>
    <span>Facts and evidence</span>
  </div>

  <div class="passages-stack">
    {#each model.activePassages as { passage, groups, examples } (passage.id)}
      <section
        class="passage-band"
        class:kind-rec={passage.kind === 'recommendation'}
        class:kind-imp={passage.kind === 'implementation'}
        class:kind-sup={passage.kind === 'supporting'}
        aria-labelledby="{uid}-p-{passage.id}"
      >
        <header class="passage-header">
          <div class="passage-identity">
            <h2 id="{uid}-p-{passage.id}" class="passage-kind">{KIND_LABEL[passage.kind]}</h2>
            {#if passage.grade !== null}
              <p class="passage-grade">{gradeText(passage.grade)}</p>
            {/if}
          </div>
          <div class="passage-loc">
            <span class="passage-section">{passage.section}</span>
            <a
              class="page-link"
              href={pdfHref(passage)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Page {passage.page}
            </a>
          </div>
        </header>

        {#if groups.length > 0}
          <ol class="statement-list">
            {#each groups as group (group.number)}
              {#if group.items.length === 1}
                {@const stmt = group.items[0]!}
                {@const key = statementKey(passage.id, stmt.n)}
                {@const isSelected = selectedKey === key}
                {@const calc = formatCalculation(stmt)}
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <li
                  class="stmt-row"
                  class:selected={isSelected}
                  class:is-negative={stmt.negative}
                  data-stmt-key={key}
                  onclick={(e) => handleRowClick(e, passage.id, stmt.n)}
                >
                  <span class="stmt-num">{String(group.number).padStart(2, '0')}</span>

                  <div class="stmt-body">
                    {#if stmt.condition !== null}
                      <p class="stmt-cond">If {stmt.condition}:</p>
                    {/if}
                    <p class="stmt-concl">{stmt.conclusion}</p>
                  </div>

                  <div class="stmt-facts">
                    <div class="fact-primary-row">
                      <span class="fact-strength" class:warn-ink={stmt.negative}>
                        {strengthLabel(stmt)}
                      </span>
                      {#if stmt.role === 'exclusion'}
                        <span class="fact-badge warn-ink">Exclusion</span>
                      {/if}
                    </div>

                    {#if calc !== null}
                      <p class="fact-calc">{calc}</p>
                    {/if}

                    {#if stmt.run.threshold}
                      <p class="fact-detail">Threshold rule</p>
                    {/if}

                    {#if stmt.form === 'sentence'}
                      <p class="fact-detail">KB sentence</p>
                    {/if}

                    {#if stmt.run.derived}
                      <p class="fact-proof">
                        Proved, {stmt.run.clauses} clauses, {stmt.run.premises} premises
                      </p>
                    {:else}
                      <p class="fact-proof warn-ink">Not proved by this run</p>
                    {/if}

                    <button
                      type="button"
                      class="inspect-btn"
                      aria-pressed={isSelected}
                      aria-label="{isSelected ? 'Viewing' : 'Inspect'} evidence for statement {group.number}"
                      onclick={() => onSelectStatement(passage.id, stmt.n)}
                    >
                      {isSelected ? 'Viewing evidence' : 'Inspect evidence'}
                    </button>
                  </div>
                </li>
              {:else}
                {@const first = group.items[0]!}
                {@const allDerived = group.items.every((item) => item.run.derived)}
                {@const anyKbSentence = group.items.some((item) => item.form === 'sentence')}
                {@const anyThreshold = group.items.some((item) => item.run.threshold)}
                {@const groupHasSelected = group.items.some(
                  (item) => selectedKey === statementKey(passage.id, item.n),
                )}
                <li
                  class="stmt-row stmt-group-row"
                  class:group-active={groupHasSelected}
                  class:is-negative={first.negative}
                >
                  <span class="stmt-num">{String(group.number).padStart(2, '0')}</span>

                  <div class="stmt-body">
                    <p class="stmt-concl group-concl">{group.conclusion}</p>
                    <p class="group-cue">Stated under {group.items.length} conditions:</p>
                    <ol class="cond-list">
                      {#each group.items as item, idx (item.n)}
                        {@const itemKey = statementKey(passage.id, item.n)}
                        {@const itemSelected = selectedKey === itemKey}
                        {@const itemCalc = formatCalculation(item)}
                        {@const sub = letterLabel(idx)}
                        <!-- svelte-ignore a11y_click_events_have_key_events -->
                        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                        <li
                          class="cond-row"
                          class:selected={itemSelected}
                          data-stmt-key={itemKey}
                          onclick={(e) => handleRowClick(e, passage.id, item.n)}
                        >
                          <span class="cond-letter">{sub}.</span>
                          <div class="cond-copy">
                            <span class="cond-text">
                              {#if item.condition !== null}
                                If {item.condition}
                              {:else}
                                {item.text}
                              {/if}
                            </span>
                            {#if itemCalc !== null}
                              <span class="cond-extra">{itemCalc}</span>
                            {/if}
                            {#if item.run.derived}
                              <span class="cond-proof">
                                {item.run.clauses} clauses, {item.run.premises} premises
                              </span>
                            {:else}
                              <span class="cond-extra warn-ink">Not proved by this run</span>
                            {/if}
                          </div>
                          <button
                            type="button"
                            class="inspect-btn cond-btn"
                            aria-pressed={itemSelected}
                            aria-label="{itemSelected ? 'Viewing' : 'Inspect'} evidence for statement {group.number}{sub}"
                            onclick={() => onSelectStatement(passage.id, item.n)}
                          >
                            {itemSelected ? 'Viewing' : 'Evidence'}
                          </button>
                        </li>
                      {/each}
                    </ol>
                  </div>

                  <div class="stmt-facts">
                    <div class="fact-primary-row">
                      <span class="fact-strength" class:warn-ink={first.negative}>
                        {strengthLabel(first)}
                      </span>
                      {#if first.role === 'exclusion'}
                        <span class="fact-badge warn-ink">Exclusion</span>
                      {/if}
                    </div>
                    <p class="fact-detail">{group.items.length} conditions</p>
                    {#if anyThreshold}
                      <p class="fact-detail">Threshold rule</p>
                    {/if}
                    {#if anyKbSentence}
                      <p class="fact-detail">KB sentence</p>
                    {/if}
                    <p class="fact-proof" class:warn-ink={!allDerived}>
                      {allDerived ? 'All conditions proved' : 'Includes unproved condition'}
                    </p>
                  </div>
                </li>
              {/if}
            {/each}
          </ol>
        {/if}

        {#if examples.length > 0}
          <aside class="examples-box" aria-label="Examples named in this passage">
            <h3 class="examples-title">Examples named in this passage (not advice)</h3>
            <ul class="examples-list">
              {#each examples as ex (ex.n)}
                {@const exKey = statementKey(passage.id, ex.n)}
                {@const exSelected = selectedKey === exKey}
                {@const pair = formatExamplePair(ex)}
                <li class="example-row" class:selected={exSelected} data-stmt-key={exKey}>
                  <div class="example-copy">
                    {#if pair !== null}
                      <strong class="example-head">{pair.head}:</strong>
                      <span class="example-items">{pair.items.join(', ')}</span>
                    {:else}
                      <span class="example-items">{ex.text}</span>
                    {/if}
                  </div>
                  <button
                    type="button"
                    class="inspect-btn example-btn"
                    aria-pressed={exSelected}
                    onclick={() => onSelectStatement(passage.id, ex.n)}
                  >
                    {exSelected ? 'Viewing evidence' : 'Inspect evidence'}
                  </button>
                </li>
              {/each}
            </ul>
          </aside>
        {/if}
      </section>
    {/each}
  </div>

  {#if model.supersededPassages.length > 0}
    <section
      id="superseded-section"
      class="superseded-section"
      aria-labelledby="{uid}-sup-heading"
    >
      <header class="superseded-header">
        <h2 id="{uid}-sup-heading">No longer applies</h2>
        <p class="superseded-lead">
          These guideline statements were superseded by later law and are not proved by the recorded
          run.
        </p>
      </header>

      {#each model.supersededPassages as { passage, superseded, items } (passage.id)}
        <div class="superseded-block">
          <div class="superseded-meta">
            <p class="superseded-law">
              <strong>Superseded {superseded.date}:</strong>
              <a href={superseded.url} target="_blank" rel="noopener noreferrer">
                {superseded.law}
              </a>
            </p>
            <div class="passage-loc">
              <span class="superseded-kind">{KIND_LABEL[passage.kind]}</span>
              <span class="passage-section">{passage.section}</span>
              <a
                class="page-link"
                href={pdfHref(passage)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Page {passage.page}
              </a>
            </div>
          </div>

          <ol class="statement-list">
            {#each items as { number, statement } (statement.n)}
              {@const key = statementKey(passage.id, statement.n)}
              {@const isSelected = selectedKey === key}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <li
                class="stmt-row superseded-row"
                class:selected={isSelected}
                data-stmt-key={key}
                onclick={(e) => handleRowClick(e, passage.id, statement.n)}
              >
                <span class="stmt-num">S{number}</span>

                <div class="stmt-body">
                  <del class="superseded-del">
                    {#if statement.condition !== null}
                      <span class="stmt-cond-inline">If {statement.condition}: </span>
                    {/if}
                    <span>{statement.conclusion}</span>
                  </del>
                </div>

                <div class="stmt-facts">
                  <span class="fact-strength warn-ink">{strengthLabel(statement)}</span>
                  <p class="fact-detail warn-ink">Superseded {superseded.date}</p>
                  <p class="fact-proof warn-ink">
                    {statement.run.derived ? 'Proved' : 'Not proved by this run'}
                  </p>
                  <button
                    type="button"
                    class="inspect-btn"
                    aria-pressed={isSelected}
                    onclick={() => onSelectStatement(passage.id, statement.n)}
                  >
                    {isSelected ? 'Viewing evidence' : 'Inspect evidence'}
                  </button>
                </div>
              </li>
            {/each}
          </ol>
        </div>
      {/each}
    </section>
  {/if}

  {#if relatedQuestions.length > 0}
    <footer class="related-footer" aria-labelledby="{uid}-related-heading">
      <h2 id="{uid}-related-heading">Related prepared questions</h2>
      <ul class="related-list">
        {#each relatedQuestions as rel (rel.id)}
          <li>
            <a
              class="related-link"
              href={hashOf({ view: 'question', id: rel.id, at: null })}
              onclick={(e) => handleRelatedClick(e, rel.id)}
            >
              <span>{rel.text}</span>
              <span class="related-count">{rel.counts.statements} statements</span>
            </a>
          </li>
        {/each}
      </ul>
    </footer>
  {/if}
</article>

<style>
  .answer-pane {
    container-type: inline-size;
    max-width: 60rem;
    padding: 0.95rem 1.45rem 3.25rem;
  }

  .answer-pane.narrow-ledger {
    max-width: none;
    padding: 0.9rem 1.05rem 3.25rem;
  }

  .answer-header {
    padding-bottom: 0.72rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .answer-top-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.4rem;
  }

  .back-btn {
    padding: 0.24rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-sunken);
    color: var(--action);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }

  .back-btn:hover {
    background: var(--surface-raised);
    border-color: var(--action);
  }

  .topic-crumb {
    color: var(--text-muted);
    font-size: 0.825rem;
    font-weight: 600;
  }

  h1 {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 1.42rem;
    font-weight: 600;
    line-height: 1.24;
    max-width: 48ch;
    color: var(--text);
  }

  .answer-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 1rem;
    margin: 0.45rem 0 0;
    padding: 0;
  }

  .stat-pill {
    display: inline-flex;
    align-items: baseline;
    gap: 0.32rem;
    font-size: 0.8rem;
  }

  .stat-pill dt {
    color: var(--text-muted);
  }

  .stat-pill dd {
    margin: 0;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }

  .superseded-alert {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4rem 0.75rem;
    margin-top: 0.65rem;
    padding: 0.5rem 0.75rem;
    border-left: 3px solid var(--warn);
    background: var(--surface-sunken);
    font-size: 0.825rem;
  }

  .superseded-alert-text {
    color: var(--warn);
    font-weight: 700;
  }

  .superseded-jump {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
  }

  .provenance-strip {
    margin-top: 0.48rem;
    display: flex;
    flex-direction: column;
    gap: 0.18rem;
  }

  .recorded-note,
  .kb-sentence-note {
    margin: 0;
    max-width: 74ch;
    color: var(--text-muted);
    font-size: 0.79rem;
    line-height: 1.4;
  }

  .kb-sentence-note {
    color: var(--text);
    font-weight: 500;
  }

  .exclusions-bar {
    margin-top: 0.52rem;
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    background: var(--surface-sunken);
    font-size: 0.79rem;
  }

  .exclusions-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.3rem 0.75rem;
    padding: 0.42rem 0.68rem;
    cursor: pointer;
    list-style: none;
  }

  .exclusions-summary::-webkit-details-marker {
    display: none;
  }

  .exclusions-preview {
    flex: 1 1 20rem;
    line-height: 1.42;
    color: var(--text);
  }

  .exclusions-action {
    flex-shrink: 0;
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
  }

  .exclusions-body {
    padding: 0.55rem 0.75rem 0.7rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    background: var(--surface-raised);
  }

  .exclusions-intro {
    margin: 0 0 0.45rem;
    color: var(--text-muted);
    font-size: 0.79rem;
  }

  .exclusions-list {
    margin: 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.35rem;
  }

  .exclusions-list li {
    line-height: 1.4;
  }

  .exclusion-text {
    display: block;
    color: var(--text);
  }

  .exclusion-src {
    display: block;
    margin-top: 0.1rem;
    color: var(--text-muted);
    font-family: var(--font-code);
    font-size: 0.72rem;
    overflow-wrap: anywhere;
  }

  .ledger-columns-head {
    display: grid;
    grid-template-columns: 2.1rem minmax(0, 1fr) 13rem;
    gap: 0.75rem;
    padding: 0.45rem 0.5rem 0.32rem;
    border-bottom: 1px solid var(--border);
    color: var(--text-muted);
    font-size: 0.76rem;
    font-weight: 700;
  }

  .passages-stack {
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
    margin-top: 0.55rem;
  }

  .passage-band {
    border-top: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
  }

  .passage-header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.35rem 0.9rem;
    padding: 0.55rem 0.65rem;
    background: var(--surface-sunken);
  }

  .kind-rec .passage-header {
    border-left: 4px solid var(--action);
  }

  .kind-imp .passage-header {
    border-left: 4px solid var(--border);
  }

  .kind-sup .passage-header {
    background: transparent;
    padding-left: 0.5rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
  }

  .passage-identity {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.75rem;
  }

  .passage-kind {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--text);
  }

  .kind-rec .passage-kind {
    color: var(--action);
  }

  .kind-sup .passage-kind {
    color: var(--text-muted);
    font-weight: 650;
  }

  .passage-grade {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 650;
    color: var(--text);
  }

  .passage-loc {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.65rem;
    font-size: 0.78rem;
  }

  .passage-section {
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  .page-link {
    flex-shrink: 0;
    color: var(--action);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    text-decoration: underline;
  }

  .statement-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .stmt-row {
    display: grid;
    grid-template-columns: 2.1rem minmax(0, 1fr) 13rem;
    gap: 0.75rem;
    align-items: start;
    padding: 0.5rem 0.5rem;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 36%, transparent);
    cursor: pointer;
  }

  .stmt-row:hover {
    background: color-mix(in srgb, var(--surface-sunken) 55%, transparent);
  }

  .stmt-row.selected {
    border-left-color: var(--action);
    background: var(--surface-sunken);
  }

  .stmt-group-row {
    cursor: default;
  }

  .stmt-group-row:hover {
    background: transparent;
  }

  .stmt-group-row.group-active {
    border-left-color: color-mix(in srgb, var(--action) 55%, transparent);
  }

  .stmt-num {
    padding-top: 0.08rem;
    color: var(--text-muted);
    font-size: 0.8rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .stmt-row.selected .stmt-num {
    color: var(--action);
  }

  .stmt-body {
    min-width: 0;
    max-width: 68ch;
  }

  .stmt-cond {
    margin: 0 0 0.2rem;
    color: var(--text-muted);
    font-size: 0.84rem;
    line-height: 1.44;
    overflow-wrap: anywhere;
  }

  .stmt-concl {
    margin: 0;
    color: var(--text);
    font-size: 0.9125rem;
    font-weight: 500;
    line-height: 1.44;
    overflow-wrap: anywhere;
  }

  .group-concl {
    font-weight: 600;
  }

  .group-cue {
    margin: 0.32rem 0 0.3rem;
    color: var(--text-muted);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .cond-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 32%, transparent);
  }

  .cond-row {
    display: grid;
    grid-template-columns: 1.35rem minmax(0, 1fr) auto;
    gap: 0.45rem;
    align-items: start;
    padding: 0.36rem 0.35rem 0.36rem 0.4rem;
    border-left: 3px solid transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 24%, transparent);
    cursor: pointer;
  }

  .cond-row:hover {
    background: color-mix(in srgb, var(--surface-sunken) 65%, transparent);
  }

  .cond-row.selected {
    border-left-color: var(--action);
    background: var(--surface-sunken);
  }

  .cond-letter {
    color: var(--text-muted);
    font-size: 0.78rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .cond-row.selected .cond-letter {
    color: var(--action);
  }

  .cond-copy {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
  }

  .cond-text {
    color: var(--text);
    font-size: 0.83rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .cond-extra {
    color: var(--text);
    font-size: 0.76rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .cond-proof {
    color: var(--text-muted);
    font-size: 0.73rem;
    font-variant-numeric: tabular-nums;
  }

  .stmt-facts {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    padding-left: 0.65rem;
    border-left: 1px solid color-mix(in srgb, var(--border) 34%, transparent);
    font-size: 0.78rem;
    line-height: 1.35;
  }

  .fact-primary-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.5rem;
  }

  .fact-strength {
    color: var(--text);
    font-weight: 700;
    font-size: 0.8125rem;
  }

  .fact-badge {
    font-weight: 700;
    font-size: 0.76rem;
  }

  .warn-ink {
    color: var(--warn);
  }

  .fact-calc {
    margin: 0;
    color: var(--text);
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }

  .fact-detail {
    margin: 0;
    color: var(--text-muted);
    font-weight: 500;
  }

  .fact-proof {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  .fact-proof.warn-ink {
    color: var(--warn);
    font-weight: 650;
  }

  .inspect-btn {
    margin-top: 0.16rem;
    padding: 0.22rem 0.48rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface-raised);
    color: var(--action);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .inspect-btn:hover {
    border-color: var(--action);
  }

  .inspect-btn[aria-pressed='true'] {
    border-color: var(--action);
    background: var(--action);
    color: var(--action-text);
  }

  .cond-btn {
    margin-top: 0;
    padding: 0.16rem 0.42rem;
    font-size: 0.73rem;
  }

  .examples-box {
    margin: 0.35rem 0 0.25rem 2.35rem;
    padding: 0.55rem 0.75rem;
    background: var(--surface-sunken);
    border-left: 2px solid color-mix(in srgb, var(--border) 80%, transparent);
  }

  .examples-title {
    margin: 0 0 0.38rem;
    color: var(--text-muted);
    font-size: 0.79rem;
    font-weight: 700;
  }

  .examples-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.32rem;
  }

  .example-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.3rem 0.65rem;
    padding: 0.22rem 0.35rem;
    border-left: 3px solid transparent;
    font-size: 0.8125rem;
    line-height: 1.4;
  }

  .example-row.selected {
    border-left-color: var(--action);
    background: var(--surface-raised);
  }

  .example-copy {
    min-width: 0;
    flex: 1 1 14rem;
    overflow-wrap: anywhere;
  }

  .example-head {
    font-weight: 650;
    color: var(--text);
  }

  .example-items {
    color: var(--text-muted);
  }

  .example-btn {
    margin-top: 0;
    flex-shrink: 0;
  }

  .superseded-section {
    margin-top: 1.75rem;
    padding-top: 0.9rem;
    border-top: 2px solid var(--warn);
  }

  .superseded-header h2 {
    margin: 0;
    color: var(--warn);
    font-size: 1.02rem;
    font-weight: 700;
  }

  .superseded-lead {
    margin: 0.25rem 0 0;
    color: var(--text-muted);
    font-size: 0.825rem;
    max-width: 68ch;
  }

  .superseded-block {
    margin-top: 0.75rem;
    border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent);
  }

  .superseded-meta {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.55rem 0.7rem;
    background: var(--surface-sunken);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .superseded-law {
    margin: 0;
    font-size: 0.825rem;
    line-height: 1.4;
    color: var(--warn);
  }

  .superseded-law a {
    color: var(--action);
    font-weight: 600;
    text-decoration: underline;
    overflow-wrap: anywhere;
  }

  .superseded-kind {
    color: var(--text);
    font-weight: 650;
  }

  .superseded-row {
    background: color-mix(in srgb, var(--surface-sunken) 35%, transparent);
  }

  .superseded-del {
    color: var(--text-muted);
    font-size: 0.89rem;
    line-height: 1.45;
    text-decoration: line-through;
    overflow-wrap: anywhere;
  }

  .stmt-cond-inline {
    font-weight: 400;
  }

  .related-footer {
    margin-top: 1.75rem;
    padding-top: 1rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  }

  .related-footer h2 {
    margin: 0 0 0.5rem;
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--text);
  }

  .related-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.35rem;
  }

  .related-link {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 0.75rem;
    padding: 0.42rem 0.55rem;
    border: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    background: var(--surface-sunken);
    color: var(--action);
    font-size: 0.85rem;
    font-weight: 600;
    text-decoration: none;
  }

  .related-link:hover {
    border-color: var(--action);
    text-decoration: underline;
  }

  .related-count {
    color: var(--text-muted);
    font-size: 0.76rem;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  a:focus-visible,
  button:focus-visible,
  summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  /* Compact 3-column desktop fit when center pane is ~600-720px */
  @container (max-width: 44rem) {
    .ledger-columns-head,
    .stmt-row {
      grid-template-columns: 1.85rem minmax(0, 1fr) 11.75rem;
      gap: 0.55rem;
    }

    .examples-box {
      margin-left: 0;
    }
  }

  /* Phone and narrow container stacking (clean at 375px and 320px) */
  @container (max-width: 34rem) {
    .ledger-columns-head {
      display: none;
    }

    .stmt-row {
      grid-template-columns: 1.65rem minmax(0, 1fr);
      gap: 0.4rem 0.45rem;
      padding: 0.58rem 0.25rem;
    }

    .stmt-facts {
      grid-column: 2;
      padding-left: 0;
      padding-top: 0.38rem;
      border-left: 0;
      border-top: 1px solid color-mix(in srgb, var(--border) 30%, transparent);
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-start;
      gap: 0.28rem 0.6rem;
    }

    .stmt-group-row .stmt-facts {
      grid-row: 1;
      padding-top: 0;
      padding-bottom: 0.32rem;
      border-top: 0;
      border-bottom: 1px solid color-mix(in srgb, var(--border) 28%, transparent);
    }

    .stmt-group-row .stmt-body {
      grid-column: 2;
      grid-row: 2;
    }

    .inspect-btn {
      margin-top: 0;
    }

    .cond-row {
      grid-template-columns: 1.2rem minmax(0, 1fr);
      gap: 0.25rem 0.4rem;
    }

    .cond-btn {
      grid-column: 2;
      justify-self: start;
      margin-left: 0;
    }

    .examples-box {
      margin-left: 0;
    }
  }

  @media (max-width: 59.99rem) {
    .answer-pane,
    .answer-pane.narrow-ledger {
      padding: 0.78rem 0.85rem 2.5rem;
    }

    .topic-crumb {
      display: none;
    }

    h1 {
      font-size: 1.24rem;
    }
  }
</style>
