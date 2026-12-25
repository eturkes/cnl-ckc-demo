<script lang="ts">
  import { tick } from 'svelte';
  import type { Catalog, HashState, Question } from '../../shared/data.js';
  import { hashOf } from '../../shared/data.js';
  import { BESIDE, columnOf, COLUMNS, MOMENTS, profile, questionsOf, topicOf } from './course.js';

  interface Props { c: Catalog; question: Question; list: HashState }
  let { c, question, list }: Props = $props();

  const LINE = profile(76, 100);
  let open = $state<string | null>(null);
  let strip = $state<HTMLElement>();
  /** The questions follow all twelve topics in the page, so opening moves the focus to them; Escape brings it back. */
  const toggle = async (topic: string): Promise<void> => {
    open = open === topic ? null : topic;
    await tick();
    if (open !== null) strip?.querySelector<HTMLElement>('.panel a')?.focus({ preventScroll: true });
  };
  const close = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || open === null) return;
    const topic = open;
    open = null;
    strip?.querySelector<HTMLElement>('[data-topic="' + topic + '"]')?.focus();
  };
</script>

<svelte:window onkeydown={close} onclick={(e) => { if (open !== null && !strip?.contains(e.target as Node)) open = null; }} />

{#snippet tab(topic: string)}
  <button
    type="button"
    data-topic={topic}
    class:here={topic === question.topic}
    aria-current={topic === question.topic ? 'step' : undefined}
    aria-expanded={open === topic}
    aria-controls="moment-questions"
    onclick={() => { void toggle(topic); }}
  >{topicOf(c, topic).title}</button>
{/snippet}

<nav class="strip" aria-label="Course of care" bind:this={strip}>
  <div class="inner">
    <div class="drawing">
      <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="area" d={LINE.area} />
        <path class="other" d={LINE.without + LINE.onward} />
        <path class="line" d={LINE.line} />
      </svg>
      {#each LINE.nodes as n (n.topic)}
        <i aria-hidden="true" class:here={n.topic === question.topic} style:left={String((n.x / COLUMNS) * 100) + '%'} style:top={String(n.y) + '%'}></i>
      {/each}
      <a class="back" href={hashOf(list)}>{list.view === 'find' ? 'Matches for “' + list.query + '”' : 'Whole path'}</a>
    </div>
    <div class="row">
      {#each MOMENTS as topics (topics[0])}
        <div>{#each topics as topic (topic)}{@render tab(topic)}{/each}</div>
      {/each}
    </div>
    <div class="row beside">
      <div class="label">Beside the path</div>
      {#each BESIDE as topic (topic)}
        <div>{#if topic === question.topic}<span class="tap" aria-hidden="true"></span>{/if}{@render tab(topic)}</div>
      {/each}
    </div>
    {#each LINE.nodes.filter((n) => n.topic === question.topic) as n (n.topic)}
      <span class="drop" aria-hidden="true" style:left={String((n.x / COLUMNS) * 100) + '%'} style:--y={n.y / 100}></span>
    {/each}
    <div id="moment-questions" class="panel" class:shut={open === null} style:--column={open === null ? 0 : columnOf(open)}>
      {#if open !== null}
        <h2>{topicOf(c, open).title}</h2>
        <ul>
          {#each questionsOf(c, open) as q (q.id)}
            <li><a href={'#q=' + q.id} aria-current={q.id === question.id ? 'page' : undefined} onclick={() => { open = null; }}>{q.text}</a></li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>
</nav>

<style>
  .strip { position: sticky; z-index: 5; top: 0; border-bottom: 1.5px solid var(--border); background: var(--surface); }
  .inner { position: relative; width: min(100% - 4.5rem, 76rem); margin: 0 auto; padding: 0.9rem 0 0.45rem; }
  .drawing { position: relative; height: 3rem; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; view-transition-name: course; }
  .line, .other, .area { fill: none; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .line { stroke: var(--action); stroke-width: 3px; }
  .other { stroke: var(--border); stroke-width: 1.5px; }
  .area { fill: var(--action); opacity: 0.09; }
  i { position: absolute; width: 9px; height: 9px; border: 2.5px solid var(--action); border-radius: 50%; background: var(--surface); translate: -50% -50%; }
  i.here { z-index: 1; width: 17px; height: 17px; border-width: 0; background: var(--action); }
  /* From the node, or from the label of a topic beside the path, down to the answer: the elbow in Answer.svelte goes on. */
  .tap { position: absolute; left: -1.5px; top: 0.75rem; bottom: -0.45rem; border-left: 3px solid var(--action); }
  .tap::before { content: ''; position: absolute; left: -1.5px; top: 0; width: 13px; height: 13px; border-radius: 50%; background: var(--action); translate: -50% -50%; }
  .drop { position: absolute; top: calc(0.9rem + var(--y) * 3rem); bottom: 0; border-left: 3px solid var(--action); margin-left: -1.5px; }
  .back { position: absolute; left: 0; top: -0.2rem; color: var(--action); font-size: 0.875rem; font-weight: 620; text-underline-offset: 0.2em; }

  .row { position: relative; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .row.beside { margin-top: 0.2rem; }
  .row > div { position: relative; padding: 0.15rem 0.6rem 0 0.7rem; }
  .label { color: var(--text-muted); font-size: 0.8125rem; line-height: 1.25; }
  .row > .label { padding-left: 0; }
  button {
    display: block; width: 100%; padding: 0.1rem 0; border: 0; background: none; color: var(--text); cursor: pointer;
    font-size: 0.8125rem; line-height: 1.25; text-align: left;
  }
  .beside button { color: var(--text-muted); }
  button:hover, button[aria-expanded='true'] { color: var(--action); text-decoration: underline; text-underline-offset: 0.2em; }
  button.here { color: var(--action); font-weight: 720; }

  .panel {
    position: absolute; z-index: 6; top: calc(100% + 1.5px); left: 0; right: 0; padding: 1rem 1.25rem 1.25rem;
    border: 1.5px solid var(--border); border-top: 0; background: var(--surface-raised); box-shadow: 0 14px 24px -18px var(--text);
  }
  .shut { display: none; }
  .panel h2 { margin: 0; font-size: 1rem; }
  .panel ul { columns: 2; column-gap: 2.5rem; margin: 0.4rem 0 0; padding: 0; list-style: none; }
  .panel li { break-inside: avoid; }
  .panel a { display: block; padding: 0.3rem 0; color: var(--text); font-size: 0.9375rem; line-height: 1.35; text-decoration-color: var(--border); text-underline-offset: 0.2em; }
  .panel a:hover { color: var(--action); }
  .panel [aria-current] { font-weight: 700; color: var(--action); }

  @media (min-width: 62rem) and (max-height: 40rem) { .strip { position: static; } }
  @media (max-width: 61.99rem) {
    .inner { width: min(100% - 2rem, 40rem); padding: 0.75rem 0 0; }
    .drawing { height: 1.75rem; margin: 0 4px; }
    .drop, .tap { display: none; }
    .back { position: absolute; top: calc(100% + 0.35rem); left: auto; right: -4px; z-index: 1; min-height: 2.75rem; display: grid; align-items: center; max-width: 6.5rem; line-height: 1.15; overflow-wrap: anywhere; text-align: right; }
    .row { display: block; }
    .row > div { padding: 0; }
    .row.beside { margin: 0; }
    .label { display: none; }
    button { display: none; }
    button.here { display: flex; align-items: center; gap: 0.6rem; width: calc(100% - 6.25rem); min-height: 3.1rem; font-size: 0.9375rem; line-height: 1.2; }
    button.here::after { content: ''; flex: none; width: 7px; height: 7px; margin-top: -4px; border: solid currentColor; border-width: 0 2px 2px 0; rotate: 45deg; }
    .panel { left: -1rem; right: -1rem; border-inline: 0; padding-inline: 1rem; max-height: 70vh; overflow: auto; }
    .panel ul { columns: 1; }
    .panel a { padding: 0.55rem 0; font-size: 1rem; }
  }
</style>
