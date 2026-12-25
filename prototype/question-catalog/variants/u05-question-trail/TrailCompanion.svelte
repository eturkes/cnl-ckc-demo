<script lang="ts">
  import { KIND_LABEL, type Catalog, type Question } from '../../shared/data.js';
  import { followUpsFor, topicOf } from './trail.js';

  interface Props {
    catalog: Catalog;
    question: Question;
    trailIds: string[];
    onFollow: (targetId: string) => void;
    onJumpPassage: (passageId: string) => void;
  }

  let { catalog, question, trailIds, onFollow, onJumpPassage }: Props = $props();

  const topic = $derived(topicOf(catalog, question.topic));
  const followUps = $derived(followUpsFor(catalog, question));
  const passages = $derived(
    question.passages
      .map((pid) => catalog.passages[pid])
      .filter((p): p is NonNullable<typeof p> => p !== undefined),
  );
</script>

<aside class="companion-column" aria-label="Continue the trail">
  <div class="companion-head">
    <h2 class="companion-title">Continue the trail</h2>
    <p class="companion-help">
      Choose a question below to open it in a new column to the right. Select any statement on the
      left to inspect its guideline passage and Prolog run here.
    </p>
  </div>

  <div class="companion-body">
    {#if followUps.linked.length > 0}
      <section class="group" aria-label="Linked by shared passages">
        <h3 class="group-heading">Linked by shared guideline passages</h3>
        <ul class="trail-links">
          {#each followUps.linked as item (item.question.id)}
            {@const open = trailIds.includes(item.question.id)}
            <li>
              <button
                type="button"
                class="trail-link-btn"
                class:already-open={open}
                onclick={() => onFollow(item.question.id)}
              >
                <span class="link-text">{item.question.text}</span>
                <span class="link-meta">
                  {item.reason}{open ? ' (open in trail)' : ''}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if followUps.inTopic.length > 0}
      <section class="group" aria-label="More questions in this topic">
        <h3 class="group-heading">
          {followUps.linked.length > 0
            ? `More in ${topic?.title ?? 'this topic'}`
            : `Continue in ${topic?.title ?? 'this topic'}`}
        </h3>
        <ul class="trail-links">
          {#each followUps.inTopic as peer (peer.id)}
            {@const open = trailIds.includes(peer.id)}
            <li>
              <button
                type="button"
                class="trail-link-btn"
                class:already-open={open}
                onclick={() => onFollow(peer.id)}
              >
                <span class="link-text">{peer.text}</span>
                <span class="link-meta">
                  {peer.counts.statements} statements{open ? ' (open in trail)' : ''}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    <section class="group" aria-label="Passages in this answer">
      <h3 class="group-heading">Passages in this answer ({passages.length})</h3>
      <ul class="passage-jump-list">
        {#each passages as p (p.id)}
          <li>
            <button type="button" class="jump-btn" onclick={() => onJumpPassage(p.id)}>
              <span class="jump-kind" class:is-rec={p.kind === 'recommendation'}>
                {KIND_LABEL[p.kind]}
              </span>
              <span class="jump-section">{p.section}</span>
              <span class="jump-page">Page {p.page}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  </div>
</aside>

<style>
  .companion-column {
    display: flex;
    flex-direction: column;
    min-width: 0;
    background: var(--surface-sunken);
    border-left: 1px solid var(--border);
  }

  .companion-head {
    padding: 1.05rem 1.25rem 0.85rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 48%, transparent);
  }

  .companion-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
  }

  .companion-help {
    margin: 0.3rem 0 0;
    font-size: 0.84375rem;
    line-height: 1.48;
    color: var(--text-muted);
  }

  .companion-body {
    padding: 1rem 1.25rem 2.25rem;
    display: flex;
    flex-direction: column;
    gap: 1.35rem;
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .group-heading {
    margin: 0;
    font-size: 0.84375rem;
    font-weight: 700;
    color: var(--text);
  }

  .trail-links {
    margin: 0;
    padding: 0;
    list-style: none;
    background: var(--surface-raised);
    border-top: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
  }

  .trail-links li {
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
  }

  .trail-links li:last-child {
    border-bottom: none;
  }

  .trail-link-btn {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
    padding: 0.6rem 0.78rem;
    border: none;
    border-left: 3px solid var(--action);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .trail-link-btn.already-open {
    border-left-color: var(--border);
    background: var(--surface);
  }

  .trail-link-btn:hover {
    background: var(--surface);
  }

  .trail-link-btn:focus-visible,
  .jump-btn:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }

  .link-text {
    font-size: 0.90625rem;
    font-weight: 600;
    line-height: 1.38;
    color: var(--text);
  }

  .link-meta {
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .passage-jump-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid color-mix(in srgb, var(--border) 42%, transparent);
  }

  .jump-btn {
    width: 100%;
    text-align: left;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.1rem 0.6rem;
    padding: 0.42rem 0.45rem;
    border: none;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 38%, transparent);
    background: transparent;
    color: var(--text);
    cursor: pointer;
  }

  .jump-btn:hover {
    background: var(--surface-raised);
  }

  .jump-kind {
    grid-column: 1;
    font-size: 0.78125rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .jump-kind.is-rec {
    color: var(--action);
  }

  .jump-section {
    grid-column: 1;
    font-size: 0.84375rem;
    color: var(--text);
    line-height: 1.35;
  }

  .jump-page {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: center;
    font-size: 0.8rem;
    color: var(--text-muted);
    white-space: nowrap;
  }
</style>
