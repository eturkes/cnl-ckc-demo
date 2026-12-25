<script lang="ts">
  import { tick } from 'svelte';
  import { go, hashOf, search, type Catalog, type Question } from '../../shared/data.js';
  import { SITUATIONS } from './situations.js';

  let { c, query, opened, open }: { c: Catalog; query: string; opened: ReadonlySet<string>; open: (topic: string) => void } = $props();

  interface Line { question: Question; hits: number; inTitle: boolean }
  interface Ending { topic: string; ending: string; lines: Line[]; more: number }

  const finding = $derived(query.trim() !== '');
  const found = $derived(finding ? search(c, query) : []);
  const inTitle = $derived(found.filter((f) => f.inTitle).length);
  const groups = $derived.by(() => {
    const rank = new Map(found.map((f, n) => [f.question.id, n]));
    const best = (e: Ending) => Math.min(...e.lines.map((l) => rank.get(l.question.id) ?? 0));
    const all = SITUATIONS.map(({ stem, endings }) => ({
      stem,
      endings: endings
        .map(([topic, ending]): Ending => {
          if (finding) return { topic, ending, lines: found.filter((f) => f.question.topic === topic), more: 0 };
          const of = c.questions.filter((q) => q.topic === topic);
          const show = opened.has(topic) ? of : of.filter((q) => q.core);
          return { topic, ending, lines: show.map((question) => ({ question, hits: 0, inTitle: true })), more: of.length - show.length };
        })
        .filter((e) => e.lines.length > 0),
    })).filter((g) => g.endings.length > 0);
    if (!finding) return all;
    // The best match leads; a situation keeps its place in the sentence it completes.
    for (const g of all) g.endings.sort((a, b) => best(a) - best(b));
    return all.sort((a, b) => best(a.endings[0]!) - best(b.endings[0]!));
  });

  const type = (event: Event & { currentTarget: HTMLInputElement }) => {
    const value = event.currentTarget.value;
    go(value.trim() === '' ? { view: 'start' } : { view: 'find', query: value }, true);
  };
  const clear = () => {
    go({ view: 'start' }, true);
    document.getElementById('filter')?.focus();
  };
  const more = async (topic: string) => {
    const before = new Set([...document.querySelectorAll('[data-topic="' + topic + '"] a')].map((a) => a.getAttribute('data-question')));
    open(topic);
    await tick();
    [...document.querySelectorAll<HTMLElement>('[data-topic="' + topic + '"] a')].find((a) => !before.has(a.getAttribute('data-question')))?.focus();
  };
  const marked = (text: string): { t: string; hit: boolean }[] => {
    const terms = query.toLowerCase().split(/\s+/u).filter(Boolean);
    const low = text.toLowerCase();
    const out: { t: string; hit: boolean }[] = [];
    for (let at = 0; at < text.length; ) {
      const next = terms.map((t) => ({ t, n: low.indexOf(t, at) })).filter((x) => x.n >= 0).sort((a, b) => a.n - b.n || b.t.length - a.t.length)[0];
      if (next === undefined) return [...out, { t: text.slice(at), hit: false }];
      if (next.n > at) out.push({ t: text.slice(at, next.n), hit: false });
      out.push({ t: text.slice(next.n, next.n + next.t.length), hit: true });
      at = next.n + next.t.length;
    }
    return out;
  };
</script>

<header class="top">
  <div>
    <h1 tabindex="-1">Prepared questions, by situation</h1>
    <p>Find the sentence that fits, then choose a question. Prolog derived each answer from a knowledge base of CDC’s opioid guideline.</p>
  </div>
  <div class="filter">
    <label for="filter">Filter the {c.questions.length} prepared questions</label>
    <input id="filter" type="search" autocomplete="off" spellcheck="false" value={query} oninput={type} aria-describedby="filter-note" />
    <p id="filter-note">This field only filters the list. To ask in your own words, use the chat.</p>
  </div>
</header>

<p class="found" class:on={finding} role="status">
  {#if finding && found.length > 0}
    {found.length} of {c.questions.length} questions match “{query.trim()}”: {inTitle} in the question or its topic, {found.length - inTitle} only in the answer.
    <button class="link" onclick={clear}>Clear the filter</button>
  {:else if finding}
    No prepared question matches “{query.trim()}”. Try one word, such as “taper”.
    <button class="link" onclick={clear}>Clear the filter</button>
  {/if}
</p>

{#each groups as { stem, endings } (stem)}
  <section class="stemmed list">
    <h2 class="stem">{stem}</h2>
    <ul class="branch">
      {#each endings as { topic, ending, lines, more: rest } (topic)}
        <li class="limb" data-topic={topic}>
          <h3 class="if"><span class="vh">{stem + ' '}</span>{ending}</h3>
          <ul class="questions">
            {#each lines as { question, hits, inTitle: named } (question.id)}
              <li>
                <a href={hashOf({ view: 'question', id: question.id, at: null })} data-question={question.id}>{#if finding}{#each marked(question.text) as { t, hit }, n (n)}{#if hit}<mark>{t}</mark>{:else}{t}{/if}{/each}{:else}{question.text}{/if}</a>
                {#if finding && hits > 0}
                  <span class="note">{hits} {hits === 1 ? 'statement' : 'statements'} in the answer {hits === 1 ? 'matches' : 'match'}{named ? ' too' : ''}</span>
                {/if}
              </li>
            {/each}
            {#if rest > 0}
              <li><button class="link" onclick={() => more(topic)}>Show {rest} more {rest === 1 ? 'question' : 'questions'}<span class="vh">{' for: ' + stem + ' ' + ending}</span></button></li>
            {/if}
          </ul>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<footer class="foot">
  <p>CDC wrote the guideline and does not endorse this demo. The demo has no clinical use: it advises on no patient.</p>
</footer>
