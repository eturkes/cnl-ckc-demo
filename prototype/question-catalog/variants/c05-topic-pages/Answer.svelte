<script lang="ts">
  import { tick } from 'svelte';
  import {
    go, gradeText, hashOf, KIND_LABEL, pdfHref, recordedNote,
    type Catalog, type Question, type Passage, type Statement, type Topic,
  } from '../../shared/data.js';
  import Icon from './Icon.svelte';
  import Evidence from './Evidence.svelte';
  import { citationId, outline } from './outline.js';

  let { c, q, topic, at }: {
    c: Catalog; q: Question; topic: Topic; at: { passage: string; n: number } | null;
  } = $props();
  let chapters = $derived(outline(q.passages.map((id) => c.passages[id]!)));
  let firstOriginal = $derived(chapters.find((ch) => ch.items.some((s) => s.form === 'sentence')));
  let selected = $derived(chapters.find((ch) => ch.p.id === at?.passage));
  let sentence = $derived(selected?.items.find((s) => s.n === at?.n));
  let related = $derived((q.related.length ? q.related : topic.questions.filter((id) => id !== q.id)).map((id) => c.questions.find((item) => item.id === id)!));
  let relatedTitle = $derived(q.related.length ? 'Related questions' : 'More in this topic');
  let expanded = $state(false);
  let active = $state(0);
  let nav = $state<HTMLElement>();

  function progress() {
    const headings = document.querySelectorAll<HTMLElement>('[data-landmark]');
    active = Math.max(0, [...headings].findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * .28));
    const current = nav?.querySelectorAll('li button')[active];
    if (nav && current && !nav.matches(':focus-within') && nav.scrollHeight > nav.clientHeight) {
      if (current.getBoundingClientRect().bottom > nav.getBoundingClientRect().bottom || current.getBoundingClientRect().top < nav.getBoundingClientRect().top) {
        nav.scrollTop = (current as HTMLElement).offsetTop - nav.clientHeight / 2;
      }
    }
  }

  async function jump(id: string) {
    expanded = false;
    await tick();
    const target = id === 'app' ? document.querySelector('h1') : document.getElementById(id);
    target?.focus({ preventScroll: true });
    if (id === 'app') window.scrollTo(0, 0);
    else target?.scrollIntoView({ block: 'start' });
  }

  function evidence(p: Passage, s: Statement) {
    return { view: 'question', id: q.id, at: { passage: p.id, n: s.n } } as const;
  }

  async function closeEvidence() {
    const link = document.getElementById(at!.passage + ':' + at!.n);
    const fold = link?.closest('details');
    if (fold) fold.open = true;
    go({ view: 'question', id: q.id, at: null }, true);
    await tick();
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: 'nearest' });
  }
</script>

<svelte:window onscroll={progress} />

{#snippet statement(p: Passage, s: Statement)}
  {@const split = s.condition ? s.text.length - s.conclusion.length : 0}
  <a class="statement" id={citationId(p, s)} href={hashOf(evidence(p, s))}
    onclick={(event) => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        go(evidence(p, s), true);
      }
    }}>
    {#if s.form === 'sentence'}<span class="kb">KB</span> {/if}
    {#if s.superseded}
      <s>{s.text}</s>
    {:else if split}
      <span>{s.text.slice(0, split)}<strong>{s.text.slice(split)}</strong></span>
    {:else}
      <span>{s.text}</span>
    {/if}
    <span class="cite"><Icon name="evidence" />Evidence<span class="sr"> for sentence {s.n}, page {p.page}</span></span>
  </a>
  {#if s.run.example !== undefined}
    <p class="math"><b>Example input:</b> {s.run.example} &nbsp; <b>Prolog result:</b> {s.run.computed?.join(', ')}</p>
  {/if}
  {#if !s.run.derived}<p class="notice">Prolog did not prove this statement.</p>{/if}
  {#if s.superseded}
    <p class="notice">Superseded {s.superseded.date} by the <a href={s.superseded.url}>{s.superseded.law}</a>.</p>
  {/if}
{/snippet}

{#if at && (!selected || !sentence)}
  <div class="wrap directory" role="alert">
    <h2>That statement is not in this answer.</h2>
    <button onclick={closeEvidence}>Return to the answer</button>
  </div>
{:else}
  <div class="wrap introduction">
    <p>{recordedNote(c)}</p>
    {#if q.counts.statements !== q.counts.derived}
      <p class="notice">Prolog did not prove {q.counts.statements - q.counts.derived} superseded statements. They no longer apply.</p>
    {/if}
    <details class="scope">
      <summary>Recommendations do not apply if {c.exclusions[0]!.condition}, if {c.exclusions[1]!.condition}, or in <span>{c.exclusions.length - 2} other cases</span>.</summary>
      <ul>
        {#each c.exclusions as item}
          <li>
            If {item.condition}.
            <div class="sources">
              {#each item.sources as source}
                <a href={pdfHref(c.passages[source.document]!)}>Page {c.passages[source.document]!.page} (PDF)</a>
                <span>{source.document}, sentence {source.sentence}</span>
              {/each}
            </div>
          </li>
        {/each}
      </ul>
    </details>
    <button class="skip" onclick={() => jump(q.passages[0]!)}>Skip to the statements</button>
  </div>
  <div class="wrap reading">
    <nav aria-label="On this page" class="contents" bind:this={nav}>
      <h2>On this page</h2>
      <button class="toggle" aria-expanded={expanded} aria-controls="jumps" onclick={() => (expanded = !expanded)}>
        On this page <span>{chapters.length} passages</span>
      </button>
      <div id="jumps" class:expanded>
        <ul>
          {#each chapters as ch, i}
            <li>
              <button aria-current={active === i ? 'location' : undefined} onclick={() => jump(ch.p.id)}>
                <span>{ch.title}</span><small>p. {ch.p.page}</small>
              </button>
            </li>
          {/each}
          <li><button aria-current={active === chapters.length ? 'location' : undefined} onclick={() => jump('related')}>{relatedTitle}</button></li>
        </ul>
      </div>
    </nav>
    <article>
      {#each chapters as ch}
        {@const p = ch.p}
        <section aria-labelledby={p.id}>
          <h2 id={p.id} tabindex="-1" data-landmark class:notice={ch.old}>{ch.title}</h2>
          <div class="identification">
            {#if p.kind !== 'recommendation'}<b>{KIND_LABEL[p.kind]}</b>{/if}
            {#if p.grade}<b>{gradeText(p.grade)}</b>{/if}
            <a href={pdfHref(p)}>Page {p.page} (PDF)</a>
          </div>
          {#if ch === firstOriginal}
            <p class="legend"><span class="kb">KB</span> marks the knowledge base’s own sentences.</p>
          {/if}
          {#each ch.groups as group}
            <div class="rule">
              {@render statement(p, group[0]!)}
              {#if group.length > 1}
                <details class="cases">
                  <summary>Same conclusion in {group.length - 1} other {group.length === 2 ? 'case' : 'cases'}</summary>
                  {#each group.slice(1) as item}
                    <div class="rule">{@render statement(p, item)}</div>
                  {/each}
                </details>
              {/if}
            </div>
          {/each}
          {#if ch.examples.length}
            <aside class="examples">
              <h3>Examples in this passage</h3>
              <ul>
                {#each ch.examples as item}
                  <li>{@render statement(p, item)}</li>
                {/each}
              </ul>
            </aside>
          {/if}
        </section>
      {/each}
      <section>
        <h2 id="related" tabindex="-1" data-landmark>{relatedTitle}</h2>
        <ul class="question-list">
          {#each related as other}
            <li><a href={'#q=' + other.id}>{other.text}</a></li>
          {/each}
        </ul>
        <button class="return" onclick={() => jump('app')}>Back to the top</button>
      </section>
    </article>
  </div>
  {#if selected && sentence}
    <Evidence {c} p={selected.p} s={sentence} close={closeEvidence} />
  {/if}
{/if}
