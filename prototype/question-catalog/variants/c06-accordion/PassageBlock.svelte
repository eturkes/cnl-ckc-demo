<script lang="ts">
  import {
    gradeText,
    KIND_LABEL,
    type Passage,
    type Statement,
  } from '../../shared/data.js';
  import EvidenceFolio from './EvidenceFolio.svelte';
  import {
    partitionPassageStatements,
    statementDomId,
    strengthLabel,
  } from './helpers.js';

  interface Props {
    questionId: string;
    passage: Passage;
    selected: { passage: string; n: number } | null;
    onToggleEvidence: (passageId: string, n: number) => void;
    onCloseEvidence: () => void;
  }

  let { questionId, passage, selected, onToggleEvidence, onCloseEvidence }: Props = $props();

  const parts = $derived(partitionPassageStatements(passage));

  const sectionMentionsRec = $derived(
    passage.rec !== null &&
      new RegExp(`\\b(?:Rec|Recommendation)\\s+${String(passage.rec)}\\b`, 'i').test(passage.section)
  );

  const isSelected = (s: Statement): boolean =>
    selected !== null && selected.passage === passage.id && selected.n === s.n;
</script>

<section class="passage kind-{passage.kind}" aria-label="{KIND_LABEL[passage.kind]}: {passage.section}">
  <header class="passage-head">
    <div class="passage-head-main">
      <span class="kind-label">{KIND_LABEL[passage.kind]}</span>
      {#if passage.rec !== null && !sectionMentionsRec}
        <span class="rec-tag">Rec {passage.rec}</span>
      {/if}
      <span class="section-name">{passage.section}</span>
      <span class="page-ref">Page {passage.page}</span>
    </div>
    {#if passage.grade !== null}
      <p class="grade-line">{gradeText(passage.grade)}</p>
    {/if}
  </header>

  {#if parts.ruleGroups.length > 0}
    <div class="stmt-list">
      {#each parts.ruleGroups as group (group.conclusion)}
        {#if group.items.length === 1}
          {@const s = group.items[0]!}
          {@const open = isSelected(s)}
          <div
            class="stmt-unit"
            class:is-negative={s.negative}
            class:is-selected={open}
            id={statementDomId(questionId, passage.id, s.n)}
          >
            <button
              type="button"
              class="stmt-btn"
              aria-expanded={open}
              onclick={() => onToggleEvidence(passage.id, s.n)}
            >
              <span class="strength" class:strength-neg={s.negative}>
                {strengthLabel(s)}
              </span>
              <span class="stmt-body">
                {#if s.condition !== null}
                  <span class="cond-line">If {s.condition}:</span>
                {/if}
                <span class="concl-line">
                  {s.conclusion}{#if s.form === 'sentence'}<span class="kb-tag">KB sentence</span>{/if}
                </span>

                {#if !s.run.derived}
                  <span class="unproved-note">
                    Not derived in the recorded Prolog run.
                  </span>
                {/if}

                {#if s.run.example !== undefined}
                  <span class="calc-line">
                    Example calculation: with
                    <code class="calc-num">{s.run.example}</code> (example),
                    {#if s.run.computed !== undefined && s.run.computed.length > 0}
                      Prolog computed
                      <code class="calc-num">{s.run.computed.join(', ')}</code>
                    {/if}
                  </span>
                {/if}
              </span>
              <span class="ev-cue">{open ? 'Hide evidence' : 'Evidence'}</span>
            </button>

            {#if open}
              <EvidenceFolio {passage} statement={s} onClose={onCloseEvidence} />
            {/if}
          </div>
        {:else}
          {@const first = group.items[0]!}
          <div class="group-unit" class:is-negative={first.negative}>
            <div class="group-stem">
              <span class="strength" class:strength-neg={first.negative}>
                {strengthLabel(first)}
              </span>
              <div class="group-stem-text">
                <p class="group-concl">
                  {group.conclusion}
                  {#if first.form === 'sentence'}
                    <span class="kb-tag">KB sentence</span>
                  {/if}
                </p>
                <p class="group-lead">
                  Holds when any of these {group.items.length} conditions apply:
                </p>
              </div>
            </div>

            <ul class="cond-list">
              {#each group.items as item (item.n)}
                {@const open = isSelected(item)}
                <li
                  class="cond-item"
                  class:is-selected={open}
                  id={statementDomId(questionId, passage.id, item.n)}
                >
                  <button
                    type="button"
                    class="cond-btn"
                    aria-expanded={open}
                    onclick={() => onToggleEvidence(passage.id, item.n)}
                  >
                    <span class="cond-text">
                      {#if item.condition !== null}
                        If {item.condition}
                      {:else}
                        {item.text}
                      {/if}
                      {#if !item.run.derived}
                        <span class="unproved-note">
                          Not derived in the recorded Prolog run.
                        </span>
                      {/if}
                      {#if item.run.example !== undefined}
                        <span class="calc-line">
                          Example calculation: with
                          <code class="calc-num">{item.run.example}</code> (example),
                          {#if item.run.computed !== undefined && item.run.computed.length > 0}
                            Prolog computed
                            <code class="calc-num">{item.run.computed.join(', ')}</code>
                          {/if}
                        </span>
                      {/if}
                    </span>
                    <span class="ev-cue">{open ? 'Hide evidence' : 'Evidence'}</span>
                  </button>

                  {#if open}
                    <EvidenceFolio {passage} statement={item} onClose={onCloseEvidence} />
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      {/each}
    </div>
  {/if}

  {#if parts.examples.length > 0}
    <aside class="examples-box" aria-label="Examples named in this passage">
      <h4 class="examples-head">Examples named in this passage (not clinical advice)</h4>
      <ul class="examples-list">
        {#each parts.examples as ex (ex.n)}
          {@const open = isSelected(ex)}
          <li
            class="example-item"
            class:is-selected={open}
            id={statementDomId(questionId, passage.id, ex.n)}
          >
            <button
              type="button"
              class="example-btn"
              aria-expanded={open}
              onclick={() => onToggleEvidence(passage.id, ex.n)}
            >
              <span class="example-text">
                {#if ex.examples.length >= 2}
                  <strong>{ex.examples[0]}:</strong> {ex.examples.slice(1).join(', ')}
                {:else}
                  {ex.text}
                {/if}
                {#if ex.form === 'sentence'}
                  <span class="kb-tag">KB sentence</span>
                {/if}
              </span>
              <span class="ev-cue">{open ? 'Hide evidence' : 'Evidence'}</span>
            </button>
            {#if open}
              <EvidenceFolio {passage} statement={ex} onClose={onCloseEvidence} />
            {/if}
          </li>
        {/each}
      </ul>
    </aside>
  {/if}
</section>

<style>
  .passage {
    padding: 0.45rem 0 0.15rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 45%, transparent);
    min-width: 0;
  }

  .passage:first-child {
    border-top: 0;
    padding-top: 0.1rem;
  }

  .passage-head {
    padding: 0.34rem 0.65rem;
    margin-bottom: 0.25rem;
    background: var(--surface-sunken);
    border-left: 3px solid var(--border);
  }

  .kind-recommendation .passage-head {
    border-left-color: var(--action);
    background: color-mix(in srgb, var(--action) 7%, var(--surface-sunken));
  }

  .passage-head-main {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.85rem;
    font-size: 0.8438rem;
  }

  .kind-label {
    font-weight: 700;
    color: var(--text);
  }

  .kind-recommendation .kind-label {
    color: var(--action);
  }

  .rec-tag {
    font-weight: 600;
    color: var(--text);
  }

  .section-name {
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  .page-ref {
    color: var(--text-muted);
    margin-left: auto;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .grade-line {
    margin: 0.2rem 0 0;
    font-size: 0.8438rem;
    font-weight: 600;
    color: var(--text);
  }

  .stmt-list {
    display: flex;
    flex-direction: column;
  }

  .stmt-unit {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 28%, transparent);
    scroll-margin-top: 3.85rem;
  }

  .stmt-unit:last-child {
    border-bottom: 0;
  }

  .stmt-unit.is-negative {
    border-left: 3px solid var(--warn);
    padding-left: 0.5rem;
  }

  .stmt-btn {
    width: 100%;
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr) auto;
    gap: 0.15rem 0.7rem;
    align-items: baseline;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.3rem 0.3rem;
    cursor: pointer;
  }

  .stmt-btn:hover {
    background: var(--surface-sunken);
  }

  .stmt-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .is-selected > .stmt-btn,
  .is-selected > .cond-btn,
  .is-selected > .example-btn {
    background: var(--surface-sunken);
  }

  .strength {
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .strength-neg {
    color: var(--warn);
  }

  .stmt-body {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    max-width: 72ch;
    min-width: 0;
  }

  .cond-line {
    font-size: 0.8438rem;
    line-height: 1.36;
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  .concl-line {
    font-size: 0.9375rem;
    line-height: 1.38;
    color: var(--text);
    font-weight: 500;
    overflow-wrap: break-word;
  }

  .kb-tag {
    display: inline-block;
    margin-left: 0.45rem;
    padding: 0 0.32rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-muted);
    background: var(--surface-sunken);
    vertical-align: baseline;
    white-space: nowrap;
  }

  .unproved-note {
    display: block;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--warn);
  }

  .calc-line {
    display: inline-block;
    margin-top: 0.15rem;
    padding: 0.25rem 0.5rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
    font-size: 0.8125rem;
    color: var(--text);
    align-self: flex-start;
  }

  .calc-num {
    font-family: var(--font-code);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .ev-cue {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--action);
    white-space: nowrap;
    padding-left: 0.25rem;
  }

  .group-unit {
    padding: 0.55rem 0.35rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 28%, transparent);
  }

  .group-unit:last-child {
    border-bottom: 0;
  }

  .group-unit.is-negative {
    border-left: 3px solid var(--warn);
    padding-left: 0.65rem;
  }

  .group-stem {
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr);
    gap: 0.2rem 0.7rem;
    align-items: baseline;
  }

  .group-stem-text {
    max-width: 68ch;
    min-width: 0;
  }

  .group-concl {
    margin: 0;
    font-size: 0.9375rem;
    line-height: 1.48;
    font-weight: 600;
    color: var(--text);
    overflow-wrap: break-word;
  }

  .group-lead {
    margin: 0.2rem 0 0.35rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .cond-list {
    list-style: none;
    margin: 0 0 0 6.2rem;
    padding: 0;
    border-left: 2px solid color-mix(in srgb, var(--border) 45%, transparent);
  }

  .cond-item {
    border-top: 1px solid color-mix(in srgb, var(--border) 22%, transparent);
    scroll-margin-top: 3.85rem;
  }

  .cond-item:first-child {
    border-top: 0;
  }

  .cond-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.42rem 0.45rem 0.42rem 0.7rem;
    cursor: pointer;
  }

  .cond-btn:hover {
    background: var(--surface-sunken);
  }

  .cond-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .cond-text {
    font-size: 0.9063rem;
    line-height: 1.45;
    color: var(--text);
    max-width: 64ch;
    min-width: 0;
    overflow-wrap: break-word;
  }

  .examples-box {
    margin: 0.38rem 0 0.1rem;
    padding: 0.38rem 0.65rem;
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
  }

  .examples-head {
    margin: 0 0 0.18rem;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .examples-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .example-item {
    border-top: 1px solid color-mix(in srgb, var(--border) 25%, transparent);
    scroll-margin-top: 3.85rem;
  }

  .example-item:first-child {
    border-top: 0;
  }

  .example-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    text-align: left;
    background: transparent;
    color: var(--text);
    border: 0;
    padding: 0.22rem 0.2rem;
    cursor: pointer;
  }

  .example-btn:hover {
    background: var(--surface-raised);
  }

  .example-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .example-text {
    font-size: 0.875rem;
    line-height: 1.45;
    max-width: 66ch;
    min-width: 0;
    overflow-wrap: break-word;
  }

  @media (max-width: 48rem) {
    .stmt-unit,
    .cond-item,
    .example-item {
      scroll-margin-top: 0.75rem;
    }

    .page-ref {
      margin-left: 0;
    }

    .stmt-btn {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.25rem;
      padding: 0.55rem 0.2rem;
    }

    .group-stem {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.2rem;
    }

    .cond-list {
      margin-left: 0.35rem;
    }

    .cond-btn,
    .example-btn {
      flex-direction: column;
      gap: 0.2rem;
    }

    .ev-cue {
      padding-left: 0;
    }
  }
</style>
