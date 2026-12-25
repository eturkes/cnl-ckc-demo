<script lang="ts">
  import type { Statement } from '../../shared/data.js';
  let { s }: { s: Statement } = $props();
</script>

{#if s.superseded}
  <p class="warn">
    Superseded {s.superseded.date} by the <a href={s.superseded.url}>{s.superseded.law}</a>.
  </p>
{/if}
{#if !s.run.derived}<p class="warn">The Prolog run did not prove this statement.</p>{/if}
{#if s.run.example !== undefined}
  <p>
    <strong>Example calculation</strong> Amount: {s.run.example}. Result: {s.run.computed?.join(
      ', ',
    )}.
  </p>
{/if}

<style>
  p {
    margin-top: 0.4rem;
    font-size: 0.98rem;
    line-height: 1.45;
    max-width: 70ch;
  }
  strong {
    color: var(--text);
    font-weight: 650;
    margin-right: 0.35rem;
  }
</style>
