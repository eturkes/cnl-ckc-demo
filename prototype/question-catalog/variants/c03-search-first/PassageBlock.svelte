<script lang="ts">
  import {
    KIND_LABEL,
    gradeText,
    pdfHref,
    shown,
    type Passage,
  } from '../../shared/data.js';
  import EvidencePanel from './EvidencePanel.svelte';
  import { formatCalculation, plural, splitPassageStatements, strengthLabel } from './helpers.js';

  interface Props {
    passage: Passage;
    expanded: boolean;
    selectedN: number | null;
    inlineEvidence: boolean;
    onToggle: () => void;
    onSelectStatement: (n: number) => void;
    onCloseEvidence: () => void;
  }

  let {
    passage,
    expanded,
    selectedN,
    inlineEvidence,
    onToggle,
    onSelectStatement,
    onCloseEvidence,
  }: Props = $props();

  const totalShown = $derived(shown(passage).length);
  const parts = $derived(splitPassageStatements(passage));
  const trayId = $derived(`tray-${passage.id}`);
  const firstSuperseded = $derived(parts.supersededItems[0]?.superseded ?? null);

  const toggleLabel = $derived.by(() => {
    const noun = parts.allSuperseded
      ? plural(totalShown, 'superseded statement', 'superseded statements')
      : plural(totalShown, 'derived statement', 'derived statements');
    return expanded ? `Hide ${noun}` : `Unfold ${noun}`;
  });

  const traySummary = $derived.by(() => {
    const notes: string[] = [];
    if (parts.activeGroups.length > 0 && parts.activeGroups.length < totalShown - parts.exampleItems.length - parts.supersededItems.length) {
      notes.push(`grouped into ${plural(parts.activeGroups.length, 'conclusion', 'conclusions')}`);
    }
    if (parts.computedCount > 0) {
      notes.push(plural(parts.computedCount, 'example calculation', 'example calculations'));
    }
    if (parts.exampleItems.length > 0) {
      notes.push(plural(parts.exampleItems.length, 'example list', 'example lists'));
    }
    if (parts.unprovenCount > 0) {
      notes.push(`${String(parts.unprovenCount)} not proven in this run`);
    }
    return notes.join(', ');
  });

  const stmtDomId = (n: number): string => `stmt-${passage.id}-${String(n)}`;
</script>

<article
  class="passage"
  id={`passage-${passage.id}`}
  data-kind={passage.kind}
  data-superseded={parts.allSuperseded ? 'true' : undefined}
>
  <header class="passage-head">
    <div class="passage-identity">
      <span class="kind-label" data-kind={passage.kind}>{KIND_LABEL[passage.kind]}</span>
      {#if passage.grade}
        <span class="grade-label">{gradeText(passage.grade)}</span>
      {/if}
    </div>
    <div class="passage-provenance">
      <span class="section-label">{passage.section}</span>
      <span class="provenance-links">
        {#if passage.source.length > 900}
          <a class="jump-derived-link" href={`#unfold-${passage.id}`}>
            {plural(totalShown, 'derived statement', 'derived statements')}{#if parts.computedCount > 0}{' '}({plural(parts.computedCount, 'example calculation', 'example calculations')}){/if}
          </a>
        {/if}
        <a class="page-link" href={pdfHref(passage)} target="_blank" rel="noopener">
          Page {passage.page} (PDF)
        </a>
      </span>
    </div>
  </header>

  {#if parts.allSuperseded && firstSuperseded}
    <div class="superseded-banner" role="note">
      <h2 class="superseded-heading">No longer applies</h2>
      <p class="superseded-law">
        Superseded {firstSuperseded.date} by
        <a href={firstSuperseded.url} target="_blank" rel="noopener">{firstSuperseded.law}</a>
      </p>
    </div>
  {/if}

  <div class="prose-wrap">
    {#if parts.allSuperseded}
      <p class="prose-caption">Original 2022 CDC wording (superseded):</p>
    {/if}
    <blockquote class="cdc-prose" class:is-superseded-prose={parts.allSuperseded}>
      {passage.source}
    </blockquote>
  </div>

  <div class="unfold-bar" id={`unfold-${passage.id}`}>
    <button
      type="button"
      class="unfold-btn"
      aria-expanded={expanded}
      aria-controls={trayId}
      onclick={onToggle}
    >
      <span class="unfold-chevron" aria-hidden="true">{expanded ? '−' : '+'}</span>
      <span class="unfold-text">{toggleLabel}</span>
    </button>
    {#if traySummary}
      <span class="unfold-summary">{traySummary}</span>
    {/if}
  </div>

  {#if expanded}
    <div class="statements-tray" id={trayId}>
      {#if parts.activeGroups.length > 0}
        <div class="conclusion-list">
          {#each parts.activeGroups as group (group.conclusion)}
            {@const lead = group.items[0]!}
            {@const singleDirect = group.items.length === 1 && lead.condition === null}
            {#if singleDirect}
              {@const calc = formatCalculation(lead)}
              {@const active = selectedN === lead.n}
              <div class="stmt-entry" id={stmtDomId(lead.n)}>
                <button
                  type="button"
                  class="stmt-btn stmt-direct"
                  class:is-selected={active}
                  aria-pressed={active}
                  onclick={() => onSelectStatement(lead.n)}
                >
                  <span class="stmt-meta-row">
                    <span class="strength-pill" class:is-warn={lead.negative}>
                      {strengthLabel(lead)}
                    </span>
                    {#if lead.form === 'sentence'}
                      <span class="meta-tag">KB sentence</span>
                    {/if}
                    {#if !lead.run.derived}
                      <span class="meta-tag is-warn">Not proven in this run</span>
                    {/if}
                    <span class="evidence-cue">
                      {active ? 'Showing evidence' : 'Evidence'}
                    </span>
                  </span>
                  <span class="conclusion-text">{lead.conclusion}</span>
                  {#if calc}
                    <span class="calc-readout">{calc}</span>
                  {/if}
                </button>
                {#if active && inlineEvidence}
                  <EvidencePanel
                    {passage}
                    statement={lead}
                    inline={true}
                    onClose={onCloseEvidence}
                  />
                {/if}
              </div>
            {:else}
              <div class="conclusion-group">
                <div class="conclusion-head">
                  <span class="strength-pill" class:is-warn={lead.negative}>
                    {strengthLabel(lead)}
                  </span>
                  <p class="conclusion-text">{group.conclusion}</p>
                </div>
                <ul class="condition-list">
                  {#each group.items as item (item.n)}
                    {@const calc = formatCalculation(item)}
                    {@const active = selectedN === item.n}
                    <li class="condition-item" id={stmtDomId(item.n)}>
                      <button
                        type="button"
                        class="stmt-btn stmt-condition"
                        class:is-selected={active}
                        aria-pressed={active}
                        onclick={() => onSelectStatement(item.n)}
                      >
                        <span class="cond-line">
                          <span class="cond-body">
                            {#if item.condition !== null}
                              <span class="cond-if">If</span> {item.condition}
                            {:else}
                              <span class="cond-if">Applies directly</span>
                            {/if}
                          </span>
                          <span class="evidence-cue">
                            {active ? 'Showing evidence' : 'Evidence'}
                          </span>
                        </span>
                        {#if item.form === 'sentence' || !item.run.derived || calc}
                          <span class="cond-extra">
                            {#if item.form === 'sentence'}
                              <span class="meta-tag">KB sentence</span>
                            {/if}
                            {#if !item.run.derived}
                              <span class="meta-tag is-warn">Not proven in this run</span>
                            {/if}
                            {#if calc}
                              <span class="calc-readout">{calc}</span>
                            {/if}
                          </span>
                        {/if}
                      </button>
                      {#if active && inlineEvidence}
                        <EvidencePanel
                          {passage}
                          statement={item}
                          inline={true}
                          onClose={onCloseEvidence}
                        />
                      {/if}
                    </li>
                  {/each}
                </ul>
              </div>
            {/if}
          {/each}
        </div>
      {/if}

      {#if parts.exampleItems.length > 0}
        <aside class="examples-box" aria-label="Examples named in this passage">
          <h3 class="examples-title">Examples named in this passage (reference list, not advice)</h3>
          <ul class="examples-list">
            {#each parts.exampleItems as ex (ex.n)}
              {@const active = selectedN === ex.n}
              <li id={stmtDomId(ex.n)}>
                <button
                  type="button"
                  class="stmt-btn example-btn"
                  class:is-selected={active}
                  aria-pressed={active}
                  onclick={() => onSelectStatement(ex.n)}
                >
                  <span class="example-body">
                    {#if ex.examples.length >= 2}
                      <strong class="example-term">{ex.examples[0]}:</strong>
                      <span> {ex.examples.slice(1).join(', ')}</span>
                    {:else}
                      <span>{ex.text}</span>
                    {/if}
                  </span>
                  <span class="evidence-cue">
                    {active ? 'Showing evidence' : 'Evidence'}
                  </span>
                </button>
                {#if active && inlineEvidence}
                  <EvidencePanel
                    {passage}
                    statement={ex}
                    inline={true}
                    onClose={onCloseEvidence}
                  />
                {/if}
              </li>
            {/each}
          </ul>
        </aside>
      {/if}

      {#if parts.supersededItems.length > 0}
        <section class="superseded-section" aria-label="Statements that no longer apply">
          {#if !parts.allSuperseded && firstSuperseded}
            <h3 class="superseded-heading">No longer applies</h3>
            <p class="superseded-law">
              Superseded {firstSuperseded.date} by
              <a href={firstSuperseded.url} target="_blank" rel="noopener">
                {firstSuperseded.law}
              </a>
            </p>
          {/if}
          <ul class="superseded-list">
            {#each parts.supersededItems as item (item.n)}
              {@const active = selectedN === item.n}
              <li id={stmtDomId(item.n)}>
                <button
                  type="button"
                  class="stmt-btn superseded-btn"
                  class:is-selected={active}
                  aria-pressed={active}
                  onclick={() => onSelectStatement(item.n)}
                >
                  <span class="stmt-meta-row">
                    <span class="strength-pill is-warn">{strengthLabel(item)}</span>
                    {#if item.superseded}
                      <span class="meta-tag is-warn">Superseded {item.superseded.date}</span>
                    {/if}
                    {#if !item.run.derived}
                      <span class="meta-tag is-warn">
                        This recorded run did not prove this statement
                      </span>
                    {/if}
                    <span class="evidence-cue">
                      {active ? 'Showing evidence' : 'Evidence'}
                    </span>
                  </span>
                  <span class="superseded-text"><s>{item.text}</s></span>
                </button>
                {#if active && inlineEvidence}
                  <EvidencePanel
                    {passage}
                    statement={item}
                    inline={true}
                    onClose={onCloseEvidence}
                  />
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    </div>
  {/if}
</article>

<style>
  .passage {
    background: var(--surface-raised);
    border: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
    border-left: 3px solid var(--border);
    padding: 0.9rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    min-width: 0;
  }

  .passage[data-kind='recommendation'] {
    border-left: 4px solid var(--action);
    border-color: color-mix(in srgb, var(--border) 65%, transparent);
    border-left-color: var(--action);
  }

  .passage[data-kind='implementation'] {
    border-left: 3px solid var(--border);
  }

  .passage[data-kind='supporting'] {
    background: var(--surface-sunken);
    border-left: 2px solid var(--border);
  }

  .passage[data-superseded='true'] {
    border-left: 4px solid var(--warn);
    background: var(--surface-sunken);
  }

  .passage-head {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .passage-identity {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 0.75rem;
    row-gap: 0.2rem;
  }

  .kind-label {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text);
  }

  .kind-label[data-kind='recommendation'] {
    color: var(--action);
  }

  .grade-label {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text);
    background: var(--surface-sunken);
    border: 1px solid color-mix(in srgb, var(--border) 65%, transparent);
    padding: 0.08rem 0.45rem;
  }

  .passage-provenance {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    column-gap: 1rem;
    row-gap: 0.2rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .section-label {
    overflow-wrap: break-word;
  }

  .provenance-links {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.85rem;
  }

  .jump-derived-link {
    color: var(--action);
    font-weight: 600;
    text-underline-offset: 2px;
  }

  .page-link {
    color: var(--action);
    font-weight: 600;
    text-underline-offset: 2px;
    white-space: nowrap;
  }

  .page-link:focus-visible,
  .jump-derived-link:focus-visible,
  .superseded-law a:focus-visible,
  .unfold-btn:focus-visible,
  .stmt-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .superseded-banner {
    background: var(--surface-raised);
    border: 1px solid var(--warn);
    border-left: 3px solid var(--warn);
    padding: 0.6rem 0.75rem;
  }

  .superseded-heading {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--warn);
  }

  .superseded-law {
    margin: 0.2rem 0 0;
    font-size: 0.8125rem;
    line-height: 1.45;
  }

  .superseded-law a {
    color: var(--action);
    text-underline-offset: 2px;
    overflow-wrap: anywhere;
  }

  .prose-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .prose-caption {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .cdc-prose {
    margin: 0;
    font-family: var(--font-prose);
    font-size: 0.98rem;
    line-height: 1.56;
    max-width: 70ch;
    color: var(--text);
    overflow-wrap: break-word;
  }

  .cdc-prose.is-superseded-prose {
    color: var(--text-muted);
  }

  .unfold-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.85rem;
    padding-top: 0.65rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .unfold-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    padding: 0.38rem 0.75rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    line-height: 1.3;
    transition: background-color 110ms ease, border-color 110ms ease;
  }

  .passage[data-kind='supporting'] .unfold-btn {
    background: var(--surface-raised);
  }

  .unfold-btn:hover {
    border-color: var(--action);
    color: var(--action);
  }

  .unfold-chevron {
    font-family: var(--font-code);
    font-weight: 700;
    width: 0.9rem;
    text-align: center;
  }

  .unfold-summary {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .statements-tray {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    padding-top: 0.4rem;
  }

  .conclusion-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .conclusion-group {
    background: var(--surface);
    border-left: 2px solid color-mix(in srgb, var(--border) 65%, transparent);
    padding: 0.6rem 0.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .passage[data-kind='supporting'] .conclusion-group {
    background: var(--surface-raised);
  }

  .conclusion-head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
  }

  .conclusion-text {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.48;
    max-width: 68ch;
    color: var(--text);
    overflow-wrap: break-word;
  }

  .strength-pill {
    display: inline-block;
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.25;
    padding: 0.1rem 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-raised);
    color: var(--text);
  }

  .strength-pill.is-warn {
    border-color: var(--warn);
    color: var(--warn);
    background: var(--surface-raised);
  }

  .meta-tag {
    display: inline-block;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.25;
    padding: 0.08rem 0.4rem;
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    color: var(--text-muted);
    background: var(--surface-sunken);
  }

  .meta-tag.is-warn {
    border-color: var(--warn);
    color: var(--warn);
    background: var(--surface-raised);
  }

  .condition-list,
  .examples-list,
  .superseded-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .stmt-btn {
    width: 100%;
    text-align: left;
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
    padding: 0.55rem 0.7rem;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    transition: border-color 110ms ease, background-color 110ms ease;
  }

  .stmt-direct {
    background: var(--surface);
  }

  .passage[data-kind='supporting'] .stmt-direct {
    background: var(--surface-raised);
  }

  .stmt-btn:hover {
    border-color: var(--action);
  }

  .stmt-btn.is-selected {
    border-color: var(--action);
    border-left: 3px solid var(--action);
    background: var(--surface-raised);
  }

  .stmt-meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem 0.5rem;
    width: 100%;
  }

  .evidence-cue {
    margin-left: auto;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--action);
    white-space: nowrap;
  }

  .cond-line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
  }

  .cond-body {
    font-size: 0.875rem;
    line-height: 1.48;
    max-width: 66ch;
    overflow-wrap: break-word;
  }

  .cond-if {
    font-weight: 700;
    color: var(--text-muted);
  }

  .cond-extra {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem 0.5rem;
  }

  .calc-readout {
    display: inline-block;
    font-family: var(--font-code);
    font-size: 0.8125rem;
    background: var(--surface-sunken);
    border-left: 2px solid var(--action);
    padding: 0.15rem 0.45rem;
    color: var(--text);
  }

  .examples-box {
    background: var(--surface);
    border: 1px dashed var(--border);
    padding: 0.7rem 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .passage[data-kind='supporting'] .examples-box {
    background: var(--surface-raised);
  }

  .examples-title {
    margin: 0;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .example-btn {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .example-body {
    font-size: 0.875rem;
    line-height: 1.45;
    overflow-wrap: break-word;
  }

  .example-term {
    font-weight: 700;
  }

  .superseded-section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .superseded-btn {
    border-color: color-mix(in srgb, var(--warn) 65%, transparent);
    background: var(--surface-raised);
  }

  .superseded-text {
    font-size: 0.9rem;
    line-height: 1.48;
    color: var(--text-muted);
    overflow-wrap: break-word;
  }

  @media (max-width: 640px) {
    .passage {
      padding: 0.9rem 0.85rem;
    }

    .conclusion-group {
      padding: 0.65rem 0.65rem;
    }

    .cond-line,
    .example-btn {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.3rem;
    }

    .evidence-cue {
      margin-left: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .unfold-btn,
    .stmt-btn {
      transition: none;
    }
  }
</style>
