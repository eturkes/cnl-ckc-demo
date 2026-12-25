<script lang="ts">
  import { onMount } from 'svelte';
  import { KIND_LABEL, pdfHref, type Catalog, type Passage, type Statement } from '../../shared/data.js';

  let { c, p, s, close }: { c: Catalog; p: Passage; s: Statement; close: () => void } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    const node = dialog;
    node.showModal();
    return () => node.close();
  });
</script>

<dialog bind:this={dialog} aria-labelledby="evidence-title" oncancel={(e) => { e.preventDefault(); close(); }}>
  <header>
    <h2 id="evidence-title">Evidence</h2>
    <button onclick={close}>Back to answer</button>
  </header>
  <div class="details">
    <div class="record">
      {#if s.superseded}
        <h3 class="notice">This statement no longer applies</h3>
        <p class="notice">Superseded {s.superseded.date} by the <a href={s.superseded.url}>{s.superseded.law}</a>.</p>
      {/if}
      <h3>{KIND_LABEL[p.kind]}</h3>
      {#if s.role === 'example'}<p>Example from this passage</p>{/if}
      <p class="selected">{#if s.superseded}<s>{s.text}</s>{:else}{s.text}{/if}</p>
      <div class="run">
        <h3>{s.run.derived ? 'Prolog proved this statement.' : 'Prolog did not prove this statement.'}</h3>
        <p>{s.run.clauses} {s.run.clauses === 1 ? 'clause' : 'clauses'} and {s.run.premises} {s.run.premises === 1 ? 'premise' : 'premises'}</p>
        {#if s.run.example !== undefined}
          <p><b>Example input:</b> {s.run.example}<br /><b>Prolog result:</b> {s.run.computed?.join(', ')}</p>
        {/if}
        <p>Recorded on {c.recorded.date}</p>
      </div>
      <h3>Knowledge base sentence {s.n}</h3>
      <p>{#if s.superseded}<s>{s.ace}</s>{:else}{s.ace}{/if}</p>
    </div>
    <div class="original">
      <h3>CDC guideline</h3>
      <p>{p.section}</p>
      <a href={pdfHref(p)}>Page {p.page} (PDF)</a>
      <blockquote>{#if s.superseded}<s>{p.source}</s>{:else}{p.source}{/if}</blockquote>
      <p class="disclaimer">CDC makes the guideline available free on its website. CDC does not endorse this demo. Not for clinical use.</p>
    </div>
  </div>
</dialog>

<style>
  :global(body:has(dialog[open])) { overflow: hidden; }
  dialog {
    border: none;
    width: min(68rem, 92vw);
    max-height: 90dvh;
    background: var(--surface-raised);
    color: var(--text);
    padding: 0;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: var(--surface-sunken); opacity: .85; }
  header {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .75rem;
    padding: 1rem 2rem;
    background: var(--cover);
    color: var(--ink);
  }
  button { color: inherit; }
  button:focus-visible { outline-color: currentColor; }
  .details { display: grid; grid-template-columns: .94fr 1.06fr; gap: 2.75rem; padding: 2rem; }
  h3 { font-size: 1.25rem; margin-bottom: .625rem; }
  .record { font-size: 1rem; }
  .selected { font-size: 1.125rem; }
  .run { margin-block: 1.25rem; padding: 1rem; background: var(--surface); }
  .run h3 { font-size: 1.1rem; }
  .run p + p { margin-top: .35rem; }
  blockquote { margin-block: 1rem; font: 1.03rem/1.65 var(--font-prose); }
  .disclaimer { color: var(--text-muted); font-size: .95rem; }
  p.notice { margin-bottom: 1.25rem; }
  @media (max-width: 51rem) {
    dialog { margin: 0; width: 100%; height: 100dvh; max-width: none; max-height: none; }
    header { padding: 1rem var(--gutter); }
    .details { display: block; padding: 1.5rem var(--gutter); }
    .original { margin-top: 1.75rem; }
  }
</style>
