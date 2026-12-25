<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { go, search, type Catalog, type Question } from '../../shared/data.js';

  let { c, query, choose, restore }: {
    c: Catalog; query: string; choose: (q: Question) => void; restore: string;
  } = $props();
  let field: HTMLInputElement;
  let box: HTMLDivElement;
  let open = $state(true);
  let active = $state('');
  let filtering = $derived(!!query.trim());
  let results = $derived(filtering ? search(c, query) : c.questions.map(question => ({ question, hits: 0, inTitle: true })));
  let groups = $derived([...Map.groupBy(results, r => r.question.topic)].map(([topic, rows]) => ({
    title: c.topics.find(t => t.id === topic)!.title, rows,
  })));
  let options = $derived(groups.flatMap(g => g.rows.map(r => r.question)));
  let selected = $derived(options.findIndex(q => q.id === active));

  onMount(() => {
    if (restore && options.some(q => q.id === restore)) move(restore, true);
  });

  function filter(value: string) {
    active = '';
    open = true;
    if (box) box.scrollTop = 0;
    go(value ? { view: 'find', query: value } : { view: 'start' }, true);
  }

  function move(target: string, jump = false) {
    open = true;
    active = target;
    field.focus({ preventScroll: true });
    void tick().then(() => {
      const option = document.getElementById('q-' + target);
      if (jump && option && box) {
        const row = option.closest('.group')!;
        const targetTop = option.getBoundingClientRect().top - row.getBoundingClientRect().top > box.clientHeight / 2
          ? option.getBoundingClientRect().top - 8 : row.getBoundingClientRect().top;
        box.scrollTop += targetTop - box.getBoundingClientRect().top;
      } else option?.scrollIntoView({ block: 'nearest' });
    });
  }

  function key(event: KeyboardEvent) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const pressed = event.key;
    if (pressed === 'Escape' || (event.altKey && pressed === 'ArrowUp')) {
      event.preventDefault();
      open = false;
      active = '';
      return;
    }
    if (pressed === 'Enter') {
      event.preventDefault();
      const current = options[Math.max(0, selected)];
      if (open && current) choose(current);
      else open = true;
      return;
    }
    if (!['ArrowUp','ArrowDown','PageUp','PageDown'].includes(pressed)) return;
    event.preventDefault();
    if (!options.length) return;
    const step = pressed.endsWith('Up') ? -1 : 1;
    if (pressed.startsWith('Page')) {
      const n = groups.findIndex(g => g.rows.some(r => r.question.id === active));
      const group = groups[(n < 0 && step < 0 ? groups.length - 1 : n + step + groups.length) % groups.length]!;
      move(group.rows[0]!.question.id, true);
    } else {
      const index = selected < 0 && step < 0 ? options.length - 1 : selected + step;
      move(options[(index + options.length) % options.length]!.id);
    }
  }
</script>

<header>
  <div>
    <h1>Prepared questions</h1>
    <p>Compare the CDC guideline with the statements Prolog derived from each passage.</p>
  </div>
  <svg class="pairing" width="114" height="72" viewBox="0 0 114 72" aria-hidden="true">
    <path d="M2 14h33M2 23h33M2 32h21M2 46h33M2 55h29"/>
    <path d="M43 35h10q6 0 6-6V15q0-6 6-6h9M59 28v27q0 6 6 6h9M59 35h15" stroke-width="2"/>
    <path d="M81 5h31M81 13h22M81 31h28M81 39h31M81 57h31M81 65h19"/>
  </svg>
</header>

<div class="filter">
  <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
  </svg>
  <input type="text" role="combobox" autocomplete="off" spellcheck="false"
    aria-label="Filter prepared questions" placeholder="Filter prepared questions"
    aria-autocomplete="list" aria-expanded={open} aria-controls="choices"
    aria-describedby="hint count" aria-activedescendant={open && selected >= 0 ? 'q-' + active : undefined}
    value={query} bind:this={field} onkeydown={key} oninput={e => filter(e.currentTarget.value)}
    onclick={() => open = true} />
  {#if query}
    <button aria-label="Clear the filter" onclick={() => { filter(''); field.focus(); }}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="m3 3 12 12M15 3 3 15"/></svg>
    </button>
  {/if}
  <button aria-label={open ? 'Hide questions' : 'Show questions'} aria-controls="choices" aria-expanded={open}
    onclick={() => { open = !open; field.focus(); }}>
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={open ? 'm3 12 6-6 6 6' : 'm3 6 6 6 6-6'}/></svg>
  </button>
</div>

<div class="index">
  <span id="count" role="status">
    {options.length} {options.length === 1 ? 'question' : 'questions'}<span class="total">{' '}in {groups.length} {groups.length === 1 ? 'topic' : 'topics'}</span>
  </span>
  {#if groups.length > 1}
    <label>
      Jump to topic
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m2 5 6 6 6-6"/></svg>
      <select aria-label="Jump to topic" onchange={e => {
        const select = e.currentTarget;
        if (select.value) move(select.value, true);
        select.selectedIndex = 0;
      }}>
        <option value="">Jump to topic</option>
        {#each groups as group}
          <option value={group.rows[0]!.question.id}>{group.title}</option>
        {/each}
      </select>
    </label>
  {/if}
</div>

<div role="listbox" id="choices" aria-label="Prepared questions by topic" hidden={!open} bind:this={box}>
  {#each groups as group}
    <div class="group" role="group" aria-label={group.title}>
      <div class="topic" aria-hidden="true">{group.title}</div>
      <div class="rows">
        {#each group.rows as { question, hits, inTitle } (question.id)}
          <button type="button" role="option" tabindex="-1" id={'q-' + question.id}
            aria-selected={active === question.id} class:core={question.core}
            onclick={() => choose(question)}>
            <span>{question.text}</span>
            {#if filtering && !inTitle}
              <small>In {hits} {hits === 1 ? 'statement' : 'statements'}</small>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  {/each}
</div>
{#if open && !options.length}
  <p class="empty">No question matches. Try fewer words or clear the filter.</p>
{/if}
<p id="hint">
  Filter by words in a question, topic or answer.
  <span>Use the arrow keys to move and Enter to open an answer.</span>
</p>

<style>
  header, .filter, .index, label { display: flex; align-items: center; }
  header, .index { justify-content: space-between; gap: .75rem; }
  header { margin-bottom: 1.75rem; }
  h1 { font-size: clamp(1.65rem, 4vw, 2.25rem); margin-top: 0; }
  p { font-size: 1.1rem; line-height: 1.4; margin: 0; }
  svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .pairing { color: var(--action); stroke-width: 3.5; stroke-linecap: butt; }
  .filter {
    border: .2rem solid var(--action);
    background: var(--surface-raised);
    color: var(--action);
    padding-left: 1.15rem;
    border-radius: .4rem .4rem 0 0;
  }
  input { min-width: 0; flex: 1; padding: .9rem 1rem; font-size: 1.25rem; background: none; border: none; color: var(--text); }
  input::placeholder { color: var(--text-muted); opacity: 1; }
  .filter button { display: grid; place-items: center; width: 3rem; min-height: 3rem; }
  .filter button:hover { background: var(--surface-sunken); }
  .filter:focus-within { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
  .filter input:focus-visible { outline: none; }
  .index { background: var(--action); color: var(--action-text); padding: 0 1.3rem; font-weight: 600; min-height: 2.75rem; }
  label { gap: .4rem; position: relative; padding: .6rem 0; text-decoration: underline; text-underline-offset: .2rem; }
  select { opacity: 0; position: absolute; inset: 0; width: 100%; font: inherit; }
  label:focus-within { outline: 2px solid currentColor; outline-offset: 1px; }
  #choices { max-height: clamp(18rem, 57dvh, 36rem); overflow: auto; background: var(--surface-raised); }
  .group { display: grid; grid-template-columns: 25% minmax(0, 1fr); align-items: start; padding: .85rem 1.3rem; gap: 3rem; }
  .group:nth-child(even) { background: var(--surface-sunken); }
  .topic { font-size: 1.12rem; font-weight: 660; line-height: 1.3; color: var(--action); padding-top: .69rem; position: sticky; top: 0; }
  .rows { position: relative; }
  .rows button {
    color: var(--text); position: relative; display: flex; align-items: baseline; gap: .5rem 1rem;
    justify-content: space-between; width: 100%; padding: .65rem .9rem;
    font-size: 1.095rem; line-height: 1.35;
  }
  .rows .core { font-weight: 640; }
  .rows button::before, .rows button::after { content: ''; position: absolute; left: -1.2rem; top: 1.4rem; }
  .rows button::before { width: 1.2rem; border-top: 2px solid var(--action); }
  .rows button::after { height: 100%; border-left: 2px solid var(--action); }
  .rows button:last-child::after { display: none; }
  .rows button:first-child::before { width: 2.25rem; left: -2.25rem; }
  .rows button:is([aria-selected="true"], :hover, :focus-visible) { color: var(--action-text); background: var(--action); }
  .rows button[aria-selected="true"] { outline: 2px solid var(--focus-ring); outline-offset: 1px; }
  small { color: var(--text-muted); flex: none; font-size: .9rem; font-weight: 420; }
  .rows button:is([aria-selected="true"], :hover, :focus-visible) small { color: inherit; }
  #hint { color: var(--text-muted); font-size: .95rem; margin-top: .8rem; }
  .empty { background: var(--surface-raised); padding: 1.25rem; }
  @media (max-width: 22rem) { .total { display: none; } }
  @media (max-width: 44rem) {
    header { margin-bottom: 1rem; }
    p { font-size: 1rem; }
    #hint span { display: none; }
    header { position: relative; }
    .pairing { position: absolute; top: .7rem; right: 0; width: 3.4rem; height: 2rem; }
    h1 { padding-right: 3.4rem; }
    .filter { padding-left: .65rem; }
    .filter > svg { width: 18px; }
    .filter button { width: 2.4rem; }
    input { padding: .75rem .5rem; font-size: 1rem; }
    .index { gap: .4rem; padding: 0 .8rem; font-size: .9rem; }
    .group { display: block; padding: .85rem .8rem; }
    .topic { position: static; padding: 0; font-size: 1rem; }
    .rows { padding-left: 1.3rem; }
    .rows button { display: block; padding: .65rem .45rem; font-size: 1rem; }
    .rows button::before, .rows button::after, .rows button:first-child::before { left: -.9rem; width: .9rem; top: 1.3rem; }
    .rows::before { content: ''; position: absolute; left: .4rem; top: .25rem; height: 1.05rem; border-left: 2px solid var(--action); }
    small { display: block; margin-top: .2rem; }
  }
</style>
