<script lang="ts">
  import { tick } from 'svelte';
  import { gradeText, hashOf, KIND_LABEL, recordedNote, shown, type Catalog, type Passage, type Question, type Statement } from '../../shared/data.js';
  import Block from './Block.svelte';
  import DepthScale, { type Stop } from './DepthScale.svelte';
  import Exclusions from './Exclusions.svelte';
  import { blocksOf, type Block as Unit } from './siblings.js';
  import { count, LEVELS, levelOf, placeOf } from './text.js';

  interface Props {
    c: Catalog;
    q: Question;
    at: { passage: string; n: number } | null;
    back: { href: string; label: string };
    /** The depth this reader last chose for this question; null = the answer's own opening depth. */
    chosen: number | null;
    ondepth: (level: number) => void;
    onpick: (at: { passage: string; n: number } | null) => void;
  }
  let { c, q, at, back, chosen, ondepth, onpick }: Props = $props();

  interface Row { passage: Passage; unit: Unit; examples: Statement[] }
  interface Place { name: string; grade: string | null; rows: Row[] }
  interface Section { level: number; places: Place[]; replaced: Row[]; statements: number }

  const current = (s: Statement): boolean => s.role !== 'example' && s.superseded === null;

  /** Each example list sits under the last unit that names its term, else under the list it continues. */
  const rowsOf = (passage: Passage): Row[] => {
    const list = shown(passage);
    const rows: Row[] = blocksOf(list.filter(current)).map((unit) => ({ passage, unit, examples: [] }));
    let last = 0;
    for (const e of list.filter((s) => s.role === 'example')) {
      const term = e.examples[0]!.toLowerCase();
      const names = rows.findLastIndex((r) => [r.unit.first, ...(r.unit.form === 'when' ? r.unit.items : [])].some((s) => s.text.toLowerCase().includes(term)));
      const chained = rows.findIndex((r) => r.examples.some((x) => x.examples.slice(1).some((i) => i.toLowerCase() === term)));
      last = names !== -1 ? names : chained !== -1 ? chained : last;
      if (rows[last]) rows[last]!.examples.push(e);
      else rows.push({ passage, unit: { form: 'one', key: e.n, first: e }, examples: [] });
    }
    return rows;
  };

  /** Kinds in the order the answer first uses them: going deeper adds below, so the text already read stays put. */
  const sections = $derived.by((): Section[] => {
    const all = q.passages.map((id) => c.passages[id]!);
    return [...Map.groupBy(all, (p) => p.kind)].map(([kind, passages]) => {
      const places: Place[] = [];
      for (const p of passages) {
        const name = placeOf(p) + ', page ' + String(p.page);
        const rows = rowsOf(p);
        if (rows.length === 0) continue;
        const open = places.at(-1);
        if (open?.name === name) open.rows.push(...rows);
        else places.push({ name, grade: p.grade === null ? null : gradeText(p.grade), rows });
      }
      const replaced = passages.flatMap((passage) =>
        shown(passage).filter((s) => s.superseded !== null).map((s): Row => ({ passage, unit: { form: 'one', key: s.n, first: s }, examples: [] })));
      return { level: levelOf(kind), places, replaced, statements: passages.flatMap(shown).filter(current).length };
    });
  });
  const inLevel = $derived(LEVELS.map((_, i) => sections.find((s) => s.level === i) ?? null));

  /** The answer opens at the depth of its leading passage; a linked statement opens the depth that holds it. */
  const opening = $derived(sections[0]!.level);
  const linked = $derived(at !== null && q.passages.includes(at.passage) ? levelOf(c.passages[at.passage]!.kind) : 0);
  const depth = $derived(Math.max(chosen ?? opening, linked));
  // A linked statement keeps its depth after its evidence closes.
  $effect(() => { if (linked > (chosen ?? opening)) ondepth(linked); });
  const visible = $derived(sections.filter((s) => s.level <= depth));
  const total = $derived(visible.reduce((n, s) => n + s.statements, 0));
  const next = $derived(inLevel.find((s) => s !== null && s.level > depth) ?? null);
  const lost = $derived(at !== null && !shown(c.passages[at.passage] ?? ({ statements: [] } as unknown as Passage)).some((s) => s.n === at.n && q.passages.includes(at.passage)));

  const stops = $derived(LEVELS.map((l, i): Stop => {
    const n = inLevel[i]?.statements ?? 0;
    const first = inLevel.findIndex((s) => s !== null) === i;
    return {
      value: l.kind, label: l.stop, count: n, fill: i <= depth && n > 0 ? 1 : 0, disabled: inLevel[i] === null,
      detail: inLevel[i] === null ? 'none here' : first ? count(n, 'statement') : String(n) + ' more',
    };
  }));

  const heading = (level: number): HTMLElement | null => document.getElementById('part-' + String(level));
  /** The foot button leaves the new heading where the button was. The scale may sit far from it: bring the join into view. */
  const goTo = async (level: number, from: 'foot' | 'scale'): Promise<void> => {
    const was = depth;
    if (level < linked) onpick(null);
    ondepth(level);
    await tick();
    const added = sections.find((s) => s.level > was && s.level <= level);
    const h = added ? heading(added.level) : null;
    if (h === null) return;
    if (from === 'foot') { h.focus({ preventScroll: true }); return; }
    const box = h.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight - 120)
      h.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const openIn = (r: Row): number | null => (at?.passage === r.passage.id ? at.n : null);
  const pick = (r: Row, n: number): void => { onpick(openIn(r) === n ? null : { passage: r.passage.id, n }); };
  const topic = $derived(c.topics.find((t) => t.id === q.topic)!);
  const related = $derived(q.related.map((id) => c.questions.find((x) => x.id === id)!));
  const siblings = $derived(topic.questions.filter((id) => id !== q.id && !q.related.includes(id)).map((id) => c.questions.find((x) => x.id === id)!));
  const starred = $derived(visible.some((s) => [...s.places.flatMap((p) => p.rows), ...s.replaced].some((r) => r.unit.first.form === 'sentence')));
</script>

{#snippet rowsView(rows: Row[])}
  <ul class="rows">
    {#each rows as r (r.passage.id + ':' + String(r.unit.key))}
      <li><Block block={r.unit} passage={r.passage} examples={r.examples} open={openIn(r)} onpick={(n) => { pick(r, n); }} /></li>
    {/each}
  </ul>
{/snippet}

<article>
  <a class="back" href={back.href}>{back.label}</a>
  <h1 tabindex="-1" id="question">{q.text}</h1>
  <Exclusions {c} />
  {#if lost}<p class="notice" role="alert">This address names a statement that this answer does not hold. The whole answer is below.</p>{/if}

  <div class="split">
    <div class="rail">
      <DepthScale legend="How much of the answer to show" name="depth" {stops} value={LEVELS[depth]!.kind} onpick={(v) => { void goTo(LEVELS.findIndex((l) => l.kind === v), 'scale'); }} />
      <p class="note wide">{recordedNote(c)}</p>
    </div>

    <div class="body">
      <p class="unseen" role="status">{count(total, 'statement')} shown</p>
      {#if inLevel[0] === null}
        <p class="notice">This answer holds no graded recommendation. {sections.length === 1 ? 'It rests on supporting text alone' : opening === 1 ? 'It starts with implementation considerations' : 'It starts with supporting text'}.</p>
      {/if}
      {#each visible as s (s.level)}
        <section aria-labelledby={'part-' + String(s.level)}>
          <header>
            <h2 tabindex="-1" id={'part-' + String(s.level)}>{LEVELS[s.level]!.title}</h2>
            <p>{LEVELS[s.level]!.about}</p>
          </header>
          {#each s.places as place, i (i)}
            <h3>{place.name}{#if place.grade}<span class="grade">{place.grade}</span>{/if}</h3>
            {@render rowsView(place.rows)}
          {/each}
          {#if s.replaced.length > 0}
            <div class="replaced">
              <h3>No longer applies</h3>
              <p>A later law replaced {s.replaced.length === 1 ? 'this statement' : 'these ' + String(s.replaced.length) + ' statements'}. The recorded run did not prove {s.replaced.length === 1 ? 'it' : 'them'}. Document kind: {KIND_LABEL[s.replaced[0]!.passage.kind]}.</p>
              {@render rowsView(s.replaced)}
            </div>
          {/if}
        </section>
      {/each}

      {#if next}
        <button type="button" class="deeper" onclick={() => { void goTo(next.level, 'foot'); }}>
          {LEVELS[next.level]!.next}: {count(next.statements, 'more statement')}
        </button>
      {/if}

      <footer>
        {#if starred}<p>* The knowledge base’s own sentence. The page writes every other statement from what Prolog derived.</p>{/if}
        <p class="narrow">{recordedNote(c)}</p>
        <p>This demo has no clinical use. It shows what the guideline states and advises on no patient.</p>
        <nav aria-label="Other questions">
          {#if related.length > 0}
            <div>
              <h2>Related questions</h2>
              <ul>{#each related as r (r.id)}<li><a href={hashOf({ view: 'question', id: r.id, at: null })}>{r.text}</a></li>{/each}</ul>
            </div>
          {/if}
          {#if siblings.length > 0}
            <div>
              <h2>More on {topic.title.toLowerCase()}</h2>
              <ul>{#each siblings as r (r.id)}<li><a href={hashOf({ view: 'question', id: r.id, at: null })}>{r.text}</a></li>{/each}</ul>
            </div>
          {/if}
        </nav>
      </footer>
    </div>
  </div>
</article>

<style>
  .back,
  footer a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  .back {
    display: inline-block;
    padding-block: 0.3rem;
    font-size: 0.875rem;
  }

  h1 {
    max-width: 24em;
    margin: 0.6rem 0 0.75rem;
    font-size: clamp(1.5rem, 1.1rem + 1.8vw, 2.25rem);
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }

  h1:focus,
  h2:focus {
    outline: none;
  }

  h1:focus-visible,
  h2:focus-visible,
  a:focus-visible,
  .deeper:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
  }

  .notice {
    margin: 0 0 1.5rem;
    font-size: 0.9375rem;
  }

  .notice[role='alert'] {
    margin-block: 0.75rem 0;
    color: var(--warn);
  }

  .split {
    margin-top: 1.75rem;
  }

  .body {
    container: answer / inline-size;
    min-width: 0;
  }

  .unseen {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    margin: 0;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  section + section {
    margin-top: 2.75rem;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    align-items: baseline;
    border-bottom: 2px solid var(--action);
    padding-bottom: 0.3rem;
  }

  header h2 {
    margin: 0;
    font-size: 1.375rem;
    font-weight: 650;
    line-height: 1.3;
    scroll-margin-top: 1.5rem;
  }

  header p {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  h3 {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    margin: 1.25rem 0 0.6rem;
    color: var(--text-muted);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .grade {
    color: var(--text);
  }

  .rows {
    display: grid;
    gap: 1.05rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .replaced {
    margin-top: 2rem;
    border-left: 3px solid var(--warn);
    padding-left: 1rem;
  }

  .replaced h3 {
    margin: 0;
    color: var(--warn);
    font-size: 1rem;
  }

  .replaced > p {
    margin: 0.2rem 0 0.9rem;
    font-size: 0.875rem;
  }

  .deeper {
    margin-top: 2.25rem;
    border: 1px solid var(--action);
    border-radius: 0.3rem;
    padding: 0.7rem 1.1rem;
    background: var(--action);
    color: var(--action-text);
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }

  .deeper:hover {
    background: var(--surface-raised);
    color: var(--action);
  }

  footer {
    margin-top: 3rem;
    border-top: 1px solid var(--border);
    padding-top: 1rem;
    font-size: 0.875rem;
  }

  footer p {
    max-width: 44rem;
    margin: 0 0 0.4rem;
    color: var(--text-muted);
  }

  nav {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    gap: 1.25rem 2.5rem;
    margin-top: 1.5rem;
  }

  nav h2 {
    margin: 0 0 0.35rem;
    font-size: 1rem;
    font-weight: 650;
  }

  nav ul {
    display: grid;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.9375rem;
  }

  .note {
    margin: 1.25rem 0 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
    line-height: 1.45;
  }

  @media (max-width: 59.99rem) {
    .wide {
      display: none;
    }
  }

  @media (min-width: 60rem) {
    .narrow {
      display: none;
    }

    .split {
      display: grid;
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 3.25rem;
      margin-top: 2.25rem;
    }

    .rail {
      position: sticky;
      top: 1.5rem;
      align-self: start;
    }
  }
</style>
