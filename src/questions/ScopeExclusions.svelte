<script lang="ts">
  // The guideline's scope exclusions under one answer (`.agent/contracts/n3.md` S1, `n4.md` X5):
  // the prepared answers and the chat render the same line from the same read. Loading shows
  // nothing; an unavailable read says so, because an absent line would read as "no exclusions".

  import { messages } from '../i18n/locale.svelte.js';

  import type { RecordRead, ScopeCondition } from './records.js';
  import { conditionSpan } from './scope.js';

  interface Props {
    scope: RecordRead<readonly ScopeCondition[]>;
  }

  let { scope }: Props = $props();

  const t = $derived(messages.current);
  const conditions = $derived(
    scope.kind === 'ready'
      ? scope.value.map((condition) => ({ ...condition, span: conditionSpan(condition.text) }))
      : [],
  );
  const scopeLine = $derived(
    t.TEXT.scopeLine(
      conditions.slice(0, 2).map(({ span }) => span),
      Math.max(0, conditions.length - 2),
    ),
  );
</script>

{#if scope.kind === 'ready'}
  <div class="scope" data-scope-exclusions>
    <details>
      <summary>{scopeLine}</summary>
      <p class="scope-note">{t.TEXT.scopeNote()}</p>
      <ul class="scope-conditions">
        {#each conditions as condition (condition.id)}
          <li>
            {#if condition.span !== null}
              <span class="condition">{condition.span}</span>
            {:else}
              <q class="condition">{condition.text}</q>
            {/if}
            <span class="condition-sources">{t.TEXT.scopeSources(condition.sources)}</span>
          </li>
        {/each}
      </ul>
    </details>
  </div>
{:else if scope.kind === 'unavailable'}
  <p class="records-unavailable">{t.TEXT.scopeUnavailable()}</p>
{/if}

<style>
  .scope {
    max-width: 52rem;
    margin: 0.75rem 0 0;
  }

  .scope summary {
    cursor: pointer;
  }

  .scope-conditions {
    margin: 0.5rem 0 0;
    padding-inline-start: 1.1rem;
  }

  .condition-sources,
  .scope-note {
    color: var(--text-muted);
    font-size: 0.8rem;
  }

  .records-unavailable {
    max-width: 52rem;
    margin: 0.75rem 0 0;
    color: var(--warn);
    font-size: 0.8rem;
  }

  summary:focus-visible {
    border-radius: 0.15rem;
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
