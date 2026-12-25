<script lang="ts">
  import {
    gradeText,
    KIND_LABEL,
    pdfHref,
    recordedNote,
    type Catalog,
    type Passage,
    type Question,
    type Statement,
  } from '../../shared/data.js';
  import Run from './Run.svelte';

  let {
    c,
    question,
    p,
    s,
    backToAnswer,
  }: {
    c: Catalog;
    question: Question;
    p: Passage;
    s: Statement;
    backToAnswer: () => void;
  } = $props();
</script>

<div class="toolbar">
  <button onclick={backToAnswer}>Back to answer</button>
  <span>{KIND_LABEL[p.kind]}{p.kind === 'recommendation' ? ' ' + p.rec : ''}</span>
</div>
<h1 id="heading" tabindex="-1">{question.text}</h1>
<p class="notice">{recordedNote(c)}</p>
{#if s.superseded}<h2 class="warn">This statement no longer applies</h2>{/if}
<div class="evidence">
  <section>
    <h2>Knowledge base</h2>
    <p class="label">Controlled language, sentence {s.n}</p>
    {#if s.role === 'example'}<h3>Examples from this passage</h3>{/if}
    <p class="ace">
      {#if s.superseded}<s>{s.ace}</s>{:else}{s.ace}{/if}
    </p>
    <Run {s} />
    <h3>Recorded Prolog run</h3>
    <dl>
      <dt>Statement proved</dt>
      <dd>{s.run.derived ? 'Yes' : 'No'}</dd>
      <dt>Clauses</dt>
      <dd>{s.run.clauses}</dd>
      <dt>Premises</dt>
      <dd>{s.run.premises}</dd>
    </dl>
    {#if p.grade}<p class="grade">{gradeText(p.grade)}</p>{/if}
  </section>
  <section>
    <h2>CDC guideline</h2>
    <p class="label">{p.section} <a href={pdfHref(p)}>PDF page {p.page}</a></p>
    <blockquote>
      {#if s.superseded}<s>{p.source}</s>{:else}{p.source}{/if}
    </blockquote>
    <p class="notice">
      The Centers for Disease Control and Prevention (CDC) provides this guideline free on its
      website. CDC does not endorse this demo. This demo does not give clinical advice.
    </p>
  </section>
</div>
<button onclick={backToAnswer}>Back to answer</button>

<style>
  .notice {
    margin-top: 1rem;
  }
  .warn {
    margin-top: 1rem;
  }
  .evidence {
    display: grid;
    grid-template-columns: 1fr 1.3fr;
    gap: 2rem;
    margin: 1.7rem 0;
  }
  section {
    padding: 1.5rem 0;
  }
  section + section {
    background: var(--surface-raised);
    padding: 1.5rem 1.7rem;
  }
  .label {
    margin: 0.4rem 0 1rem;
    color: var(--text-muted);
  }
  .label a {
    display: inline-block;
    margin-left: 0.5rem;
  }
  h3 {
    font-size: 1.05rem;
    margin: 1.4rem 0 0.35rem;
  }
  .ace {
    font-size: 1.15rem;
    line-height: 1.5;
  }
  blockquote {
    font: 420 1.05rem/1.65 var(--font-prose);
    white-space: pre-wrap;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.35rem 1.4rem;
    margin: 0;
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    margin: 0;
    font-weight: 600;
  }
  .grade {
    margin-top: 1rem;
  }
  @media (max-width: 53rem) {
    .evidence {
      display: block;
      margin: 1.5rem 0;
    }
    section {
      padding: 0;
    }
    section + section {
      margin: 1.4rem -0.5rem 0;
      padding: 1rem;
    }
    .ace {
      font-size: 1.05rem;
    }
    blockquote {
      font-size: 1rem;
    }
  }
</style>
