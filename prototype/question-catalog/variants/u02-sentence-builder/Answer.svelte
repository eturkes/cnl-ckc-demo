<script lang="ts">
  import {
    byConclusion,
    gradeText,
    KIND_LABEL,
    pdfHref,
    recordedNote,
    shown,
    type Catalog,
    type Passage,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import Brace from './Brace.svelte';
  import Run from './Run.svelte';

  let {
    c,
    question,
    inspect,
    backToList,
    expanded = $bindable(),
  }: {
    c: Catalog;
    question: Question;
    inspect: (p: Passage, s: Statement) => void;
    backToList: () => void;
    expanded: string[];
  } = $props();

  let passages = $derived(question.passages.map((id) => c.passages[id]!));
  let superseded = $derived(passages.find((p) => shown(p).some((s) => s.superseded)));
  let hasOriginal = $derived(passages.some((p) => shown(p).some((s) => s.form === 'sentence')));
  // Keep worked examples beside their calculations. A KB sentence stays intact.
  // The other repeated endings share a line, with each premise still inspectable.
  function readings(p: Passage) {
    const groups = byConclusion(shown(p))
      .flatMap((g) =>
        g.items.some((s) => s.form === 'sentence' || s.run.example !== undefined)
          ? g.items.map((s) => ({ conclusion: s.conclusion, items: [s] }))
          : [g],
      )
      .sort((a, b) => a.items[0]!.n - b.items[0]!.n);
    const rows: typeof groups = [];
    for (const g of groups) {
      const last = rows.at(-1);
      if (g.items[0]!.role === 'example' && last?.items[0]?.role === 'example') {
        last.items.push(...g.items);
      } else rows.push(g);
    }
    return rows;
  }
  let collapsible = $derived(
    passages.filter((p, i) => i > 0 && p !== superseded && readings(p).length > 1),
  );
  let all = $derived(collapsible.every((p) => expanded.includes(p.id)));
  function jump(p: Passage) {
    const el = document.getElementById(p.id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
  }
</script>

<div class="toolbar">
  <button onclick={backToList}>Back to questions</button>
  <span>{c.topics.find((t) => t.id === question.topic)?.title}</span>
</div>
<h1 id="heading" tabindex="-1">{question.text}</h1>
<div class="intro">
  <p class="notice">{recordedNote(c)}</p>
  <p class="notice">
    This demo does not give clinical advice.
    {#if hasOriginal}“KB sentence” marks the knowledge base’s own wording.{/if}
  </p>
</div>
<details class="scope">
  <summary>
    The recommendations do not apply if {c.exclusions[0]!.condition} or {c.exclusions[1]!
      .condition}.
    <span>All {c.exclusions.length} conditions</span>
  </summary>
  <ul>
    {#each c.exclusions as item}
      <li>
        {item.text}
        {#each item.sources as source}
          <a href={pdfHref(c.passages[source.document]!)}
            >{source.document}, sentence {source.sentence}</a
          >
        {/each}
      </li>
    {/each}
  </ul>
</details>
<div class="totals">
  <strong>{question.counts.statements} statements from {question.counts.passages} passages</strong>
  {#if superseded}
    {@const old = superseded}
    <button class="warn" onclick={() => jump(old)}>{shown(old).length} no longer apply</button>
  {/if}
  {#if collapsible.length}
    <button onclick={() => (expanded = all ? [] : question.passages)}
      >{all ? 'Fold later passages' : 'Show all statements'}</button
    >
  {/if}
</div>

{#each passages as p, index}
  {@const groups = readings(p)}
  {@const fold = collapsible.includes(p)}
  {@const full = !fold || expanded.includes(p.id)}
  {@const rest = shown(p).length - groups[0]!.items.length}
  <section class="passage" class:old={p === superseded} id={p.id} tabindex="-1">
    <header>
      {#if p === superseded}<h2 class="warn">These statements no longer apply</h2>{/if}
      <h2>{KIND_LABEL[p.kind]}{p.kind === 'recommendation' ? ' ' + p.rec : ''}</h2>
      {#if p.grade}<p class="grade">{gradeText(p.grade)}</p>{/if}
      <p class="reference">
        Passage {index + 1} of {passages.length}. <a href={pdfHref(p)}>PDF page {p.page}</a>
      </p>
    </header>
    <div class="lines">
      {#each full ? groups : groups.slice(0, 1) as group}
        {@const example = group.items[0]!.role === 'example'}
        {@const shared = group.items.length > 1 && !example}
        <div class="reading" class:example>
          {#if shared}<p class="join">
              Same conclusion for each of these {group.items.length} conditions
            </p>{/if}
          {#if example}<h3>Examples from this passage</h3>{/if}
          <ul>
            {#each group.items as s}
              <li>
                <button
                  class="statement"
                  aria-describedby={shared ? p.id + '-conclusion-' + group.items[0]!.n : undefined}
                  id={p.id + '-' + s.n}
                  onclick={() => inspect(p, s)}
                >
                  <span class="body">
                    {#if s.form === 'sentence'}<span class="kb">KB sentence</span>{/if}
                    {#if s.superseded}
                      <s>{s.text}</s>
                    {:else if s.condition}
                      {@const split = s.condition.length + 3}
                      <span class="condition"
                        ><b>If</b> {s.condition}{!shared && s.text[split] === ',' ? ',' : ''}</span
                      >
                      {#if !shared}<span class="outcome"
                          >{s.text.slice(split + (s.text[split] === ',' ? 2 : 1))}</span
                        >{/if}
                    {:else}
                      {s.text}
                    {/if}
                  </span>
                  <span class="evidence"
                    >Evidence<span class="hidden">
                      for sentence {s.n} in passage {index + 1}</span
                    ></span
                  >
                </button>
                <Run {s} />
              </li>
            {/each}
          </ul>
          {#if shared}
            <div class="brace"><Brace /></div>
            <p class="shared" id={p.id + '-conclusion-' + group.items[0]!.n}>{group.conclusion}</p>
          {/if}
        </div>
      {/each}
      {#if fold}
        <button
          class="fold"
          aria-expanded={full}
          onclick={() =>
            (expanded = full ? expanded.filter((id) => id !== p.id) : [...expanded, p.id])}
        >
          {full
            ? 'Fold this passage'
            : 'Show ' +
              rest +
              ' more ' +
              (rest === 1 ? 'statement' : 'statements') +
              ' from this passage'}
        </button>
      {/if}
    </div>
  </section>
{/each}
<button class="end" onclick={backToList}>Back to questions</button>

<style>
  .intro {
    display: grid;
    grid-template-columns: 1.5fr 1fr;
    gap: 2.5rem;
    margin: 1.2rem 0 0.95rem;
  }
  .scope {
    background: var(--surface-sunken);
    padding: 0.75rem 1rem;
    font-size: 0.95rem;
  }
  summary {
    color: var(--text);
    text-decoration: none;
  }
  summary span {
    display: inline-block;
    margin-left: 0.45rem;
    color: var(--action);
    text-decoration: underline;
    text-underline-offset: 0.17em;
  }
  .scope ul {
    padding-left: 1.3rem;
    max-width: 72ch;
  }
  .scope li {
    margin-top: 0.6rem;
  }
  .scope a {
    display: block;
    font-size: 0.9rem;
  }
  .totals {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.45rem 1rem;
    margin: 1.6rem 0 0.75rem;
  }
  .totals strong {
    font-weight: 620;
  }
  .passage {
    scroll-margin-block: 1rem;
    display: grid;
    grid-template-columns: minmax(11rem, 1fr) minmax(0, 3.1fr);
    gap: 1.6rem;
    padding: 1.7rem 1.5rem 1.8rem;
    margin-bottom: 1rem;
    background: var(--surface-raised);
  }
  .passage:focus-visible {
    outline: 2px solid var(--focus-ring);
  }
  .old {
    border-left: 4px solid var(--warn);
  }
  .old .warn {
    margin-bottom: 1rem;
  }
  header {
    align-self: start;
    position: sticky;
    top: 1rem;
  }
  .grade {
    margin-top: 0.55rem;
    line-height: 1.35;
  }
  .reference {
    font-size: 0.93rem;
    margin-top: 0.7rem;
    color: var(--text-muted);
  }
  .reading + .reading {
    margin-top: 1.4rem;
  }
  .reading ul {
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .reading li + li {
    margin-top: 0.8rem;
  }
  .reading.example {
    border-inline-start: 2px solid var(--border);
    padding-inline-start: 1rem;
  }
  h3,
  .join,
  .kb {
    color: var(--text-muted);
    font-size: 0.92rem;
    font-weight: 550;
    margin: 0 0 0.4rem;
  }
  .kb {
    display: block;
    margin-bottom: 0.18rem;
  }
  .statement {
    display: flex;
    gap: 1rem;
    align-items: baseline;
    justify-content: space-between;
    text-align: left;
    text-decoration: none;
    width: 100%;
    font-size: 1.17rem;
    line-height: 1.43;
    color: var(--text);
    font-weight: 560;
  }
  .body,
  .shared {
    max-width: 65ch;
  }
  .condition {
    display: block;
    font-size: 1.04rem;
    font-weight: 420;
  }
  b {
    color: var(--action);
    font-weight: 680;
  }
  .outcome {
    display: block;
    margin-top: 0.18rem;
  }
  .brace {
    width: 100%;
    height: 0.68rem;
    margin: 0.6rem 0 0.3rem;
    color: var(--border);
    stroke-width: 1.5;
  }
  .shared {
    margin: 0.5rem 0 0;
    font-size: 1.17rem;
    line-height: 1.43;
    font-weight: 560;
  }
  .evidence {
    flex: none;
    white-space: nowrap;
  }
  .evidence,
  .fold {
    color: var(--action);
    font-size: 0.95rem;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    font-weight: 500;
  }
  .statement:hover .evidence {
    text-decoration-thickness: 2px;
  }
  .statement:hover .body {
    color: var(--action);
  }
  .example ul {
    list-style: disc;
    padding-inline-start: 1rem;
  }
  .example li::marker {
    color: var(--text-muted);
  }
  .example .body {
    font-size: 1rem;
    font-weight: 400;
  }
  .fold {
    margin-top: 1.35rem;
  }
  .end {
    padding: 0.55rem 0;
  }
  @media (max-width: 53rem) {
    .intro,
    .passage {
      display: block;
    }
    .intro {
      margin: 0.75rem 0;
    }
    .intro .notice {
      font-size: 0.9rem;
    }
    .toolbar span {
      display: none;
    }
    .intro p + p {
      margin-top: 0.25rem;
    }
    .scope {
      padding: 0.65rem 0.8rem;
      font-size: 0.9rem;
    }
    .totals {
      margin-top: 0.8rem;
    }
    .passage {
      padding: 1.2rem 1rem;
      margin-inline: -0.5rem;
    }
    header {
      position: static;
      margin-bottom: 1rem;
    }
    .grade,
    .reference {
      margin-top: 0.3rem;
    }
    .statement,
    .body {
      display: block;
    }
    .evidence {
      display: inline-block;
      margin-top: 0.3rem;
    }
    .statement,
    .shared {
      font-size: 1.1rem;
    }
    .condition {
      font-size: 1rem;
    }
    .reading + .reading {
      margin-top: 1.15rem;
    }
  }
</style>
