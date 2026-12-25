<script lang="ts">
  import { go, type Passage, type Question, type Statement } from '../../shared/data.js';
  import Evidence from './Evidence.svelte';
  import Words from './Words.svelte';

  interface Props {
    question: Question;
    passage: Passage;
    s: Statement;
    /** 'then' = the row reads the conclusion, 'case' = the condition, 'examples' = the list a passage gives. */
    as: 'then' | 'case' | 'examples';
    before?: string | null;
    /** The element that holds the other half of the statement. */
    other?: string | undefined;
    at: { passage: string; n: number } | null;
  }
  let { question, passage, s, as, before = null, other, at }: Props = $props();
  const id = $derived('s-' + passage.id + '-' + String(s.n));
  const open = $derived(at?.passage === passage.id && at.n === s.n);
  const toggle = (): void => {
    go({ view: 'question', id: question.id, at: open ? null : { passage: passage.id, n: s.n } }, true);
  };
</script>

<li {id} class={as} class:open>
  <button type="button" aria-expanded={open} aria-controls={id + '-evidence'} aria-describedby={other} onclick={toggle}>
    {#if as === 'examples'}
      {s.examples[0]}: {s.examples.slice(1).join(', ')}
    {:else if s.superseded}
      <s>{s.text}</s>
    {:else if as === 'case'}
      {#if s.condition === null}Without a condition{:else}<Words text={'If ' + s.condition} {before} />{/if}
    {:else}
      <Words text={s.conclusion} {before} modal />
    {/if}
  </button>
  {#if s.run.example !== undefined}
    <p class="extra">Example amount {s.run.example}: Prolog calculated {s.run.computed?.join(', ')}</p>
  {/if}
  {#if s.superseded}
    <p class="extra">Superseded {s.superseded.date}. <a href={s.superseded.url} target="_blank" rel="noreferrer">{s.superseded.law}</a></p>
  {/if}
  {#if open}<Evidence id={id + '-evidence'} {passage} {s} />{/if}
</li>

<style>
  li { scroll-margin-top: 15rem; }
  button {
    position: relative; display: block; width: calc(100% + 1.75rem); max-width: 48rem; margin-left: -1.75rem; padding: 0.3rem 0.5rem 0.3rem 1.75rem;
    border: 0; border-radius: 3px; background: none; color: var(--text); font-size: inherit; line-height: 1.45; text-align: left; cursor: pointer;
  }
  button::before {
    content: ''; position: absolute; left: 0.5rem; top: calc(0.3rem + 0.5em); width: 0.4em; height: 0.4em;
    border: solid var(--action); border-width: 2px 2px 0 0; rotate: 45deg;
  }
  .open > button::before { rotate: 135deg; top: calc(0.3rem + 0.42em); }
  button:hover { background: var(--surface-sunken); }
  .open > button { background: var(--surface-raised); }
  .extra { margin: 0 0 0.35rem; color: var(--text-muted); font-size: 0.875rem; }
  .extra a { color: var(--action); text-underline-offset: 0.2em; }
  @media (max-width: 61.99rem) { li { scroll-margin-top: 11.5rem; } }
</style>
