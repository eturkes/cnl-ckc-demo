<script lang="ts">
  import Brace from './Brace.svelte';
  import { tick } from 'svelte';
  import { go, search, type Catalog, type Question } from '../../shared/data.js';
  import { banks, split } from './phrases.js';

  let {
    c,
    query,
    open,
    draft = $bindable(),
    step = $bindable(),
  }: {
    c: Catalog;
    query: string;
    open: (q: Question, from: string) => void;
    draft: string;
    step: number;
  } = $props();

  const names = ['First word', 'Next words', 'Ending'];
  let filtering = $derived(Boolean(query.trim()));
  let results = $derived(filtering ? search(c, query) : []);
  let entries = $derived((filtering ? results.map((r) => r.question) : c.questions).map(split));
  let current = $derived(entries.find((entry) => entry.question.id === draft) ?? entries[0]);
  let options = $derived(current ? banks(entries, current) : []);
  let field: HTMLInputElement;

  function filter(value: string) {
    step = 0;
    draft = value.trim() ? '' : 'naloxone';
    go(value ? { view: 'find', query: value } : { view: 'start' }, true);
    field.focus();
  }

  function choosePart(i: number) {
    step = i;
    void tick().then(() => {
      const choice = document.querySelector<HTMLButtonElement>(
        '#bank-' + i + ' [aria-pressed="true"]',
      );
      choice?.focus({ preventScroll: true });
      choice?.scrollIntoView({ block: 'nearest' });
    });
  }
</script>

<header class="mast">
  <h1 id="heading" tabindex="-1">Build a question</h1>
  <div class="filter">
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
    >
      <circle cx="8" cy="8" r="6" /><path d="M12.5 12.5 18 18" />
    </svg>
    <input
      type="search"
      aria-label="Filter prepared questions"
      placeholder="Filter prepared questions"
      value={query}
      bind:this={field}
      oninput={(e) => filter(e.currentTarget.value)}
      onkeydown={(e) => {
        if (e.key === 'Enter' && filtering && current) open(current.question, 'read');
      }}
    />
    {#if query}<button onclick={() => filter('')}>Clear</button>{/if}
  </div>
</header>

<div class="instructions">
  <p role="status">
    {#if filtering}
      <strong>{entries.length} {entries.length === 1 ? 'match' : 'matches'}</strong> in questions, topics
      or statements.
    {:else}
      <strong>{entries.length} prepared questions.</strong> Choose a phrase to change it. One match opens
      the answer.
    {/if}
  </p>
</div>

{#if current}
  {@const selected = current}
  <section class="composer" aria-label="Selected question">
    <span class="hidden" aria-live="polite">{selected.question.text}</span>
    <div class="sentence">
      {#each selected.parts as part, i}
        <button
          class:active={step === i}
          class="part"
          aria-label={'Change ' + names[i]!.toLowerCase() + ': ' + part}
          aria-controls={'bank-' + i}
          onclick={() => choosePart(i)}
        >
          {part}
          <span class="brace"><Brace /></span>
        </button>
      {/each}
    </div>
    <button id="read" class="primary" onclick={() => open(selected.question, 'read')}
      >Read answer</button
    >
  </section>

  <div class="banks">
    {#each options as bank, i}
      <section
        class="bank"
        class:active={step === i}
        id={'bank-' + i}
        aria-labelledby={'name-' + i}
      >
        <h2 id={'name-' + i}>
          {names[i]} <span>{bank.total} {bank.total === 1 ? 'question' : 'questions'}</span>
        </h2>
        <ul>
          {#each bank.options as choice, j}
            {@const active = selected.parts[i] === choice.word}
            {@const key = 'pick-' + i + '-' + j}
            <li>
              <button
                class="option"
                id={key}
                aria-pressed={active}
                onclick={() => {
                  if (choice.count === 1) open(choice.example.question, key);
                  else {
                    draft = choice.example.question.id;
                    const next = banks(entries, choice.example)[i + 1]!;
                    choosePart(i === 0 && next.options.length === 1 ? 2 : i + 1);
                  }
                }}
              >
                <span>
                  <span class="word">{choice.word}</span>{#if choice.count === 1 && i < 2}{' '}<span
                      class="tail">{choice.example.parts.slice(i + 1).join(' ')}</span
                    >{/if}
                </span>
                {#if choice.count > 1}
                  <span class="number">{choice.count}<span class="hidden"> questions</span></span>
                {:else}<span class="hidden"> Read answer</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{:else}
  <section class="empty">
    <h2>No prepared question matches this filter.</h2>
    <p>Try fewer words or <button onclick={() => filter('')}>show all questions</button>.</p>
  </section>
{/if}

<style>
  .mast,
  .composer,
  .bank h2,
  .option,
  .filter {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .mast h1 {
    font: 700 1.6rem/1.2 var(--font-ui);
  }
  .filter {
    gap: 0.55rem;
    border: 1px solid var(--border);
    padding: 0.45rem 0.75rem;
    background: var(--surface-raised);
    color: var(--text-muted);
  }
  .filter:focus-within {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .filter input {
    background: none;
    color: var(--text);
    border: 0;
    outline: 0;
    font-size: 1rem;
    padding: 0.08rem 0;
    width: 15rem;
    min-width: 0;
    flex: 1;
  }
  input::placeholder {
    color: var(--text-muted);
    opacity: 1;
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
  .instructions {
    padding: 0.9rem 0 1.35rem;
    color: var(--text-muted);
  }
  strong {
    color: var(--text);
    font-weight: 630;
  }
  .composer {
    padding: 2rem;
    background: var(--surface-raised);
    gap: 1.3rem;
  }
  .sentence {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem 0.48em;
    align-items: baseline;
    min-width: 0;
    font: 520 clamp(1.6rem, 3.05vw, 2.4rem)/1.25 var(--font-prose);
    letter-spacing: -0.02em;
  }
  .part {
    position: relative;
    padding-bottom: 0.62em;
    max-width: 100%;
    flex: 0 0 auto;
    text-align: left;
    color: var(--text);
    text-decoration: none;
    font: inherit;
    letter-spacing: inherit;
  }
  .brace {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 0.35em;
    overflow: visible;
    color: var(--border);
    stroke-width: 1.5;
  }
  .part.active .brace,
  .part:hover .brace,
  .part:focus-visible .brace {
    color: var(--action);
    stroke-width: 2.5;
  }
  .part:hover,
  .part:focus-visible {
    color: var(--action);
  }
  .primary {
    white-space: nowrap;
  }
  .banks {
    display: grid;
    grid-template-columns: 0.85fr 1.05fr 1.35fr;
    gap: clamp(1.5rem, 4vw, 3.5rem);
    margin-top: 1.7rem;
  }
  .bank h2 {
    margin: 0 0 0.35rem;
    padding: 0 0.6rem 0.6rem;
    align-items: baseline;
    border-bottom: 1px solid var(--border);
    font-size: 1.12rem;
  }
  .bank h2 span,
  .number {
    font-size: 0.94rem;
    font-weight: 450;
    color: var(--text-muted);
  }
  .bank ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .option {
    width: 100%;
    min-height: 2.85rem;
    color: var(--text);
    font-size: 1.125rem;
    font-weight: 500;
    text-decoration: none;
    text-align: left;
    padding: 0.6rem;
    line-height: 1.3;
  }
  .tail {
    font-size: 0.94rem;
    color: var(--text-muted);
    font-weight: 400;
  }
  .number {
    font-variant-numeric: tabular-nums;
  }
  .option:hover,
  .option:focus-visible {
    background: var(--surface-raised);
  }
  .option:hover .word {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .option[aria-pressed='true'] {
    color: var(--action);
    background: var(--surface-raised);
    font-weight: 650;
    border-inline-start: 0.25rem solid var(--action);
    padding-inline-start: 0.8rem;
  }
  .bank.active .option[aria-pressed='true'] {
    color: var(--action-text);
    background: var(--action);
  }
  .option[aria-pressed='true'] :is(.number, .tail) {
    color: inherit;
  }
  .empty {
    padding: 2rem 0;
  }
  @media (max-width: 53rem) {
    .mast {
      flex-wrap: wrap;
      gap: 0.8rem;
    }
    .instructions {
      padding: 0.8rem 0;
    }
    .composer {
      align-items: start;
      flex-direction: column;
      padding: 1rem;
      gap: 1rem;
    }
    .sentence {
      font-size: clamp(1.35rem, 6vw, 1.75rem);
      gap: 0.6rem 0.45em;
    }
    .brace {
      height: 0.4em;
    }
    .part.active {
      color: var(--action);
    }
    .primary {
      align-self: stretch;
    }
    .banks {
      display: block;
      margin-top: 1.3rem;
    }
    .bank:not(.active) {
      display: none;
    }
    .bank h2 {
      font-size: 1.05rem;
    }
  }
  @media (max-width: 35rem) {
    .filter {
      width: 100%;
    }
  }
</style>
