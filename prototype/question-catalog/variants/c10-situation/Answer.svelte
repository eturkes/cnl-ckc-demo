<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { go, gradeText, hashOf, recordedNote, shown, type Catalog, type Passage, type Question } from '../../shared/data.js';
  import Evidence from './Evidence.svelte';
  import Say from './Say.svelte';
  import { rowItems, shape, type Entry, type Frame, type Item, type Lead, type Row, type Said } from './shape.js';
  import { SITUATIONS, situationOf } from './situations.js';

  let { c, question, at, back, toSituation }: {
    c: Catalog;
    question: Question;
    at: { passage: string; n: number } | null;
    back: (event: MouseEvent) => void;
    toSituation: (topic: string) => Promise<void>;
  } = $props();

  // One answer per component: App re-creates it for another question.
  // svelte-ignore state_referenced_locally
  const view = shape(c, question);
  const open = $derived(at === null ? null : at.passage + ':' + String(at.n));

  const besides = (items: Item[], side?: 'if' | 'then') => items.flatMap((i) => view.examples.get(i.key) ?? []).filter((e) => side === undefined || e.side === side).map((e) => e.item);
  const holds = (items: Item[], key: string | null) => key !== null && [...items, ...besides(items)].some((i) => i.key === key);
  const opened = (items: Item[]): Item | undefined => (open === null ? undefined : [...items, ...besides(items)].find((i) => i.key === open));

  /** A long part shows its first entries, every recommendation, and a control that names the rest. */
  const CAP: Record<string, number> = { general: view.sections.reduce((n, s) => n + s.count, 0) * 2 > view.count ? 4 : 8, patient: 9, clinician: 7, other: 7 };
  const cap = <T extends { items: Item[] }>(id: string, list: T[]): Set<T> => {
    const show = list.filter((e, n) => n < CAP[id]! || e.items.some((i) => i.p.kind === 'recommendation'));
    return new Set(list.length - show.length > 2 ? show : list);
  };
  const first = new Map<string, Set<Lead | Entry>>([['general', cap<Lead | Entry>('general', view.general)], ...view.sections.map((s) => [s.id, cap<Lead | Entry>(s.id, s.entries)] as const)]);
  const lists = [{ id: 'general', list: view.general as (Lead | Entry)[] }, ...view.sections.map((s) => ({ id: s.id, list: s.entries as (Lead | Entry)[] }))];
  // svelte-ignore state_referenced_locally
  let whole = $state.raw<ReadonlySet<string>>(new Set(lists.filter(({ id, list }) => list.some((e) => !first.get(id)!.has(e) && holds(e.items, open))).map((l) => l.id)));
  const visible = <T extends Lead | Entry>(id: string, list: T[]): T[] => (whole.has(id) ? list : list.filter((e) => first.get(id)!.has(e)));
  const rest = (id: string, list: (Lead | Entry)[]): number => list.filter((e) => !visible(id, list).includes(e)).reduce((n, e) => n + e.items.length, 0);
  const showAll = async (id: string) => {
    const had = document.querySelectorAll('#part-' + id + ' > .branch > .limb').length - 1;
    whole = new Set([...whole, id]);
    await tick();
    document.querySelectorAll('#part-' + id + ' > .branch > .limb')[had]?.querySelector<HTMLElement>('button')?.focus();
  };

  // The source line: kind on every row, the grade at the start of each run of rows from one passage.
  type Block = { said: Said[]; from: Passage[]; key: string };
  const blocks = (said: Said[], key: string): Block[] => {
    const out: Block[] = [];
    for (const s of said) {
      const from = [...new Set(s.items.map((i) => i.p))];
      const last = out.at(-1);
      if (last !== undefined && last.from.map((p) => p.id).join() === from.map((p) => p.id).join()) last.said.push(s);
      else out.push({ said: [s], from, key: key + '#' + String(out.length) });
    }
    return out;
  };
  const graded = new Set<string>();
  {
    let last: Passage | undefined;
    const step = (key: string, from: Passage[]) => {
      if (from[0] !== last && from[0]!.grade !== null) graded.add(key);
      last = from.at(-1);
    };
    for (const l of view.general) step(l.key, [l.items[0]!.p]);
    for (const s of view.sections)
      for (const r of s.entries.flatMap((e) => e.rows)) {
        if (r.type === 'series') step(r.key, [r.items[0]!.p]);
        else for (const b of blocks(r.said, r.key)) step(b.key, b.from);
      }
  }
  const kindLine = (p: Passage): string =>
    p.kind === 'recommendation' ? 'Recommendation' + (p.rec === null ? '' : ' ' + String(p.rec)) : (p.kind === 'implementation' ? 'Implementation consideration' : 'Supporting text') + (p.rec === null ? '' : ' for recommendation ' + String(p.rec));

  /** Which guide lines pass a row: an ancestor's runs on while a later sibling of it follows. */
  const rails = (rows: Row[], n: number): { depth: number; ends: boolean }[] => {
    const own = rows[n]!.depth;
    return Array.from({ length: own }, (_, k) => k + 1).flatMap((depth) => {
      const later = rows.slice(n + 1).findIndex((r) => r.depth <= depth);
      const on = later >= 0 && rows[n + 1 + later]!.depth === depth;
      return on || depth === own ? [{ depth, ends: !on }] : [];
    });
  };

  const toggle = (key: string) => {
    const cut = key.lastIndexOf(':');
    const next = open === key ? null : { passage: key.slice(0, cut), n: Number(key.slice(cut + 1)) };
    go({ view: 'question', id: question.id, at: next }, true);
    void tick().then(() => {
      const to = next === null ? document.querySelector<HTMLElement>('[data-key="' + key + '"]') : document.getElementById('evidence-title');
      to?.focus({ preventScroll: true });
      if (next !== null) document.getElementById('evidence')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  };
  onMount(() => {
    if (open === null) return;
    const proof = document.getElementById('evidence');
    if (proof === null) return;
    // From the first words of the condition where that keeps the evidence in view, else from as near above it as fits.
    const top = (e: Element) => e.getBoundingClientRect().top;
    const from = [proof.closest('.limb'), proof.closest('.row'), proof].find((e) => e !== null && top(proof) - top(e) < innerHeight * 0.6);
    from?.scrollIntoView({ block: 'start' });
  });

  const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const plural = (n: number, one: string) => String(n) + ' ' + one + (n === 1 ? '' : 's');
  // svelte-ignore state_referenced_locally
  const proved = question.counts.derived;
  // svelte-ignore state_referenced_locally
  const own = question.passages.some((id) => shown(c.passages[id]!).some((s) => s.form === 'sentence' && s.superseded === null));
  const parts = [
    ...(view.general.length > 0 ? [{ id: 'general', stem: 'In general', count: view.general.reduce((n, l) => n + l.items.length, 0) }] : []),
    ...view.sections.map((s) => ({ id: s.id, stem: s.id === 'other' ? 'If …' : s.stem, count: s.count })),
    ...(view.superseded.length > 0 ? [{ id: 'superseded', stem: 'No longer applies', count: view.superseded.length }] : []),
  ];
  const jump = (event: MouseEvent, id: string) => {
    event.preventDefault();
    const part = document.getElementById('part-' + id);
    part?.scrollIntoView({ block: 'start' });
    part?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };
  // svelte-ignore state_referenced_locally
  const lead2 = c.exclusions.slice(0, 2).map((e) => 'if ' + e.condition);
  // svelte-ignore state_referenced_locally
  const related = question.related.map((id) => c.questions.find((q) => q.id === id)).filter((q) => q !== undefined);
  // svelte-ignore state_referenced_locally
  const siblings = c.questions.filter((q) => q.topic === question.topic && q.id !== question.id && !question.related.includes(q.id));
  // svelte-ignore state_referenced_locally
  const known = SITUATIONS.some((s) => s.endings.some(([t]) => t === question.topic));
</script>

{#snippet say(item: Item, text: string, before: string, after: string, condition = false)}
  <button class="say" aria-expanded={open === item.key} aria-controls={open === item.key ? 'evidence' : undefined} data-key={item.key} onclick={() => toggle(item.key)}>
    {#if before !== ''}<span class="vh">{before + ' '}</span>{/if}<Say {text} {condition} />{#if item.s.form === 'sentence' && !condition}<span class="own" aria-hidden="true">†</span>{/if}{#if after !== ''}<span class="vh">{after}</span>{/if}
  </button>
{/snippet}
{#snippet listing(items: Item[])}
  {#each items as item (item.key)}
    <button class="say listing" aria-expanded={open === item.key} aria-controls={open === item.key ? 'evidence' : undefined} data-key={item.key} onclick={() => toggle(item.key)}>
      Examples of “{item.s.examples[0]}”: {item.s.examples.slice(1).join(', ')}{#if item.s.form === 'sentence'}<span class="own" aria-hidden="true">†</span>{/if}
    </button>
  {/each}
{/snippet}
{#snippet source(from: Passage[], key: string)}
  <p class="source">
    {#each from as p, n (p.id)}{n > 0 ? '; ' : ''}<b class:rec={p.kind === 'recommendation'}>{kindLine(p)}</b>, page {p.page}{/each}{#if graded.has(key)}<span class="grade">{gradeText(from[0]!.grade!)}</span>{/if}
  </p>
{/snippet}
{#snippet conclusions(said: Said[], key: string, before: string | null)}
  {#each blocks(said, key) as b (b.key)}
    <div class="block" class:strong={b.from[0]!.kind === 'recommendation'}>
      {#each b.said as { conclusion, items } (conclusion)}
        {#if before === null}
          <p class="then"><span class="vh">{'then '}</span><Say text={conclusion} />{#if items[0]!.s.form === 'sentence'}<span class="own" aria-hidden="true">†</span>{/if}</p>
        {:else}
          {@render say(items[0]!, conclusion, before, '')}
          {#each items.slice(1) as again (again.key)}
            <button class="link again" aria-expanded={open === again.key} data-key={again.key} onclick={() => toggle(again.key)}>Stated again on page {again.p.page}, sentence {again.s.n}</button>
          {/each}
        {/if}
        {@render listing(besides(items, 'then'))}
      {/each}
      {@render source(b.from, b.key)}
    </div>
  {/each}
{/snippet}
{#snippet blank(f: Frame, condition: boolean)}{#if f.pre !== ''}<Say text={f.pre} {condition} />{' '}{/if}<span class="blank"><span class="vh">blank</span></span>{f.post === '' || f.post.startsWith('.') ? '' : ' '}{f.post}{/snippet}
{#snippet more(id: string, list: (Lead | Entry)[], what: string)}
  {@const n = rest(id, list)}
  {#if n > 0}
    <li class="limb"><button class="link" onclick={() => showAll(id)}>Show the other {plural(n, 'statement')} {what}</button></li>
  {/if}
{/snippet}
{#snippet proof(items: Item[])}
  {@const item = opened(items)}
  {#if item !== undefined}<Evidence {item} close={() => toggle(item.key)} />{/if}
{/snippet}
{#snippet row(r: Row, all: Row[], n: number, stem: string)}
  <div class="row" style:--depth={r.depth}>
    {#each rails(all, n) as { depth, ends } (depth)}<span class="rail" class:ends class:own-rail={depth === r.depth} style:--at={depth}></span>{/each}
    {#if r.type === 'one'}
      <div class="if"><p><span class="vh">{r.depth === 0 ? stem + ' ' : ''}</span>{r.depth > 0 ? 'and ' : ''}<Say text={r.condition} condition /></p>{@render listing(besides(rowItems(r), 'if'))}{#if all[n + 1] !== undefined && all[n + 1]!.depth > r.depth}<span class="stub"></span>{/if}</div>
      <div class="says">{@render conclusions(r.said, r.key, 'If ' + (r.said[0]?.items[0]!.s.condition ?? '') + ':')}</div>
    {:else if r.type === 'any'}
      <div class="if">
        <p><span class="vh">{r.depth === 0 ? stem + ' ' : ''}</span>{r.depth > 0 ? 'and ' : ''}{#if r.lead !== null}<Say text={r.lead} condition />{' and '}{/if}<span class="any">any one of these {r.conditions.length}:</span></p>
        <ul class="choices">
          {#each r.conditions as { text, items } (items[0]!.key)}
            <li>
              {@render say(items[0]!, text, '', ': ' + items[0]!.s.conclusion, true)}
              {#each items.slice(1) as again (again.key)}
                <button class="link again" aria-expanded={open === again.key} data-key={again.key} onclick={() => toggle(again.key)}>Stated again on page {again.p.page}, sentence {again.s.n}</button>
              {/each}
              {@render listing(besides(items, 'if'))}
            </li>
          {/each}
        </ul>
      </div>
      <div class="says"><div class="pin"><span class="then-word" aria-hidden="true">then</span>{@render conclusions(r.said, r.key, null)}</div></div>
    {:else}
      <div class="if"><p><span class="vh">{r.depth === 0 ? stem + ' ' : ''}</span>{r.depth > 0 ? 'and ' : ''}{#if r.lead !== null}<Say text={r.lead} condition />{' and '}{/if}{@render blank(r.condition, true)}</p></div>
      <div class="says">
        <p class="then">{@render blank(r.conclusion, false)}{#if r.items.some((i) => i.s.form === 'sentence')}<span class="own" aria-hidden="true">†</span>{/if}</p>
        {@render source([r.items[0]!.p], r.key)}
      </div>
      <ul class="fills">
        {#each r.items as item, k (item.key)}
          <li>
            <button class="say" aria-expanded={open === item.key} aria-controls={open === item.key ? 'evidence' : undefined} data-key={item.key} onclick={() => toggle(item.key)}>
              <span class="fill-if">{r.condition.fills[k]}</span>
              <span class="fill-then">{r.conclusion.fills[k]}{#if item.s.run.example !== undefined && item.s.run.computed?.length}<span class="calc">Example: {item.s.run.example} gives {item.s.run.computed.join(', ')}</span>{/if}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {@render proof(rowItems(r))}
  </div>
{/snippet}

<article>
  <header class="stemmed head">
    <p class="back"><a href="#start" onclick={back}>Back to the questions</a></p>
    <div>
      {#if known}<p class="situation"><button class="link" onclick={() => toSituation(question.topic)}>{situationOf(question.topic)}</button></p>{/if}
      <h1 class="ask" tabindex="-1">{question.text}</h1>
      <details class="scope">
        <summary>The recommendations do not apply {lead2.join(', or ')}. <span class="link shut">Show all {c.exclusions.length} conditions</span><span class="link unfolded">Show fewer</span></summary>
        <ul>
          {#each c.exclusions as e (e.text)}
            <li>if {e.condition} <span class="note">({#each e.sources as s, n (s.document + String(s.sentence))}{n > 0 ? '; ' : ''}page {c.passages[s.document]?.page ?? '?'}, sentence {s.sentence} of its passage{/each})</span></li>
          {/each}
        </ul>
      </details>
      <p class="note">
        {plural(question.counts.statements, 'statement')} from {plural(question.counts.passages, 'passage')}{proved < question.counts.statements ? ', ' + String(proved) + ' of them derived' : ''}. {recordedNote(c)}
        Select a statement to read the passage behind it.{#if own}{' '}The sign † marks the knowledge base’s own sentence, not reworded.{/if}
      </p>
      {#if parts.length > 1 && question.counts.statements > 8}
        <nav aria-label="Parts of this answer">
          {#each parts as p (p.id)}<a href={'#part-' + p.id} onclick={(e) => jump(e, p.id)}>{p.stem} <span>{p.count}</span></a>{/each}
        </nav>
      {/if}
    </div>
  </header>

  {#if view.general.length > 0}
    <section class="stemmed" id="part-general">
      <h2 class="stem" tabindex="-1">In general <span class="count">no condition stated</span></h2>
      <ul class="branch">
        {#each visible('general', view.general) as l (l.key)}
          <li class="limb">
            <div class="row lead" class:strong={l.items[0]!.p.kind === 'recommendation'}>
              {#if l.lead === null}
                <div class="span">
                  {@render say(l.items[0]!, l.ends[0]!.text, '', '')}
                  {@render listing(besides(l.items))}
                  {@render source([l.items[0]!.p], l.key)}
                </div>
              {:else}
                <p class="open"><Say text={l.lead} /></p>
                <div class="says">
                  {#each l.ends as { text, item } (item.key)}
                    {@render say(item, text, l.lead, '')}
                    {@render listing(besides([item]))}
                  {/each}
                  {@render source([l.items[0]!.p], l.key)}
                </div>
              {/if}
              {@render proof(l.items)}
            </div>
          </li>
        {/each}
        {@render more('general', view.general, 'that state no condition')}
      </ul>
    </section>
  {/if}

  {#each view.sections as s (s.id)}
    <section class="stemmed" id={'part-' + s.id}>
      <h2 class="stem" tabindex="-1">{s.stem} <span class="count">{plural(s.count, 'statement')}</span></h2>
      <ul class="branch">
        {#each visible(s.id, s.entries) as e (e.key)}
          <li class="limb">{#each e.rows as r, n (r.key)}{@render row(r, e.rows, n, s.stem)}{/each}</li>
        {/each}
        {@render more(s.id, s.entries, s.id === 'other' ? 'with another condition' : 'that start “' + s.stem + '”')}
      </ul>
    </section>
  {/each}

  {#if view.loose.length > 0}
    <section class="stemmed" id="part-examples">
      <h2 class="stem" tabindex="-1">Examples <span class="count">lists, not advice</span></h2>
      <ul class="branch">
        {#each view.loose as item (item.key)}
          <li class="limb"><div class="row lead"><div class="span">{@render listing([item])}{@render source([item.p], item.key)}</div>{@render proof([item])}</div></li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if view.superseded.length > 0}
    <section class="stemmed superseded" id="part-superseded">
      <h2 class="stem" tabindex="-1">No longer applies <span class="count">{plural(view.superseded.length, 'superseded statement')}</span></h2>
      <ul class="branch">
        {#each view.superseded as item (item.key)}
          <li class="limb">
            <div class="row lead">
              <div class="span">
                <button class="say" aria-expanded={open === item.key} aria-controls={open === item.key ? 'evidence' : undefined} data-key={item.key} onclick={() => toggle(item.key)}><span class="vh">{'No longer applies: '}</span><s>{item.s.text}</s></button>
                <p class="source"><b class="gone">Superseded {day(item.s.superseded!.date)}</b> by <a href={item.s.superseded!.url} target="_blank" rel="noopener">{item.s.superseded!.law}</a></p>
                <p class="source"><b>{kindLine(item.p)}</b>, page {item.p.page}. The recorded run did not prove this statement.</p>
              </div>
              {@render proof([item])}
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="stemmed next">
    <h2 class="stem">Read next</h2>
    <div>
      {#if related.length > 0}
        <h3>Related questions</h3>
        <ul>{#each related as q (q.id)}<li><a href={hashOf({ view: 'question', id: q.id, at: null })}>{q.text}</a></li>{/each}</ul>
      {/if}
      {#if siblings.length > 0}
        <h3>{situationOf(question.topic)}</h3>
        <ul>{#each siblings as q (q.id)}<li><a href={hashOf({ view: 'question', id: q.id, at: null })}>{q.text}</a></li>{/each}</ul>
      {/if}
    </div>
  </section>
  <footer class="foot"><p>CDC wrote the guideline and does not endorse this demo. The demo has no clinical use: it advises on no patient.</p></footer>
</article>
