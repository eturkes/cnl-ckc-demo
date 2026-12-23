<script lang="ts">
  // The clinical concept network's page (.agent/contracts/g5.md P1–P13). Text first: every
  // relationship the canvas draws is also a list item and a table row, so a drawing that fails costs
  // the picture and never the content. The model decides what a view holds, the controller when;
  // this file lays it out and names it from the catalog.
  import { onDestroy, tick, untrack } from 'svelte';

  import { messages } from '../i18n/locale.svelte.js';
  import { conditionSpan } from '../questions/scope.js';

  import { mountNetworkCanvas, type NetworkCanvas } from './canvas.ts';
  import ConceptControl from './ConceptControl.svelte';
  import FillDot from './FillDot.svelte';
  import LineSample from './LineSample.svelte';
  import {
    DOCUMENT_KINDS,
    PAINS,
    classFill,
    exampleGroups,
    exampleLabel,
    groupsOf,
    searchNetwork,
    supersededOf,
    topConcepts,
    type ExampleView,
    type Relation,
    type StatementView,
  } from './model.ts';
  import { chipName, className, formNote, kindName } from './names.ts';
  import { NetworkController, type NetworkTrace } from './NetworkController.svelte.ts';
  import NetworkRelations from './NetworkRelations.svelte';
  import NetworkTable from './NetworkTable.svelte';
  import { NETWORK_ASSET_URL, NETWORK_LAYOUT_URL } from './urls.ts';

  interface Props {
    /** The selected source's live proof, or null. */
    trace?: NetworkTrace | null;
    /** A count the app raises to open the trace view. */
    traceRequest?: number;
  }
  let { trace = null, traceRequest = 0 }: Props = $props();

  const uid = $props.id();
  const t = $derived(messages.current);
  const controller = new NetworkController({
    network: NETWORK_ASSET_URL,
    layout: NETWORK_LAYOUT_URL,
  });
  void controller.load();
  onDestroy(() => {
    controller.destroy();
  });

  // P9: the trace is held as it arrives; only a raised request opens it.
  $effect(() => {
    const next = trace;
    untrack(() => {
      controller.setTrace(next);
    });
  });
  let handled = 0;
  /** A request still owes the reader its landing: the asset may load first. */
  let landing = $state(false);
  $effect(() => {
    const request = traceRequest;
    if (request === handled) return;
    handled = request;
    untrack(() => {
      landing = controller.trace !== null;
      controller.requestTrace();
    });
  });

  // P1 + P12: one adapter for the page's life; it shows each view that draws, once per change.
  let host = $state<HTMLElement | null>(null);
  let canvas = $state.raw<NetworkCanvas | null>(null);
  const messageOf = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);
  $effect(() => {
    if (host === null) return;
    let mounted: NetworkCanvas;
    try {
      // W10: a frame no layer can draw hides the canvases and reaches the drawing notice.
      mounted = mountNetworkCanvas(
        host,
        (id) => {
          controller.select(id);
        },
        {
          onFailure: (error) => {
            controller.drawn(messageOf(error));
          },
        },
      );
    } catch (error) {
      controller.drawn(messageOf(error));
      return;
    }
    canvas = mounted;
    return () => {
      canvas = null;
      mounted.destroy();
    };
  });
  // R1: ahead of the view, whose `show` reads the kinds; on the full view they alone redraw it.
  $effect(() => {
    canvas?.kinds(controller.drawnKinds);
  });
  /** The line the adapter holds lit; its `show` clears it. */
  let lit: string | null = null;
  $effect(() => {
    const view = controller.canvasView;
    if (canvas === null || view === null) return;
    try {
      canvas.show(view);
      lit = null;
      controller.drawn(null);
    } catch (error) {
      controller.drawn(messageOf(error));
    }
  });
  // R2: after the view, so a view shown again lights the item the reader still holds.
  $effect(() => {
    void controller.canvasView;
    const next = controller.lit;
    if (canvas === null || next === lit) return;
    canvas.highlight(next === null ? null : [next]);
    lit = next;
  });

  const ZOOM_STEP = 1.5;
  const zoom = (step: 'in' | 'out' | 'fit'): void => {
    if (canvas === null) return;
    const { zoom: now, minZoom, maxZoom } = canvas.camera();
    canvas.zoomTo(
      step === 'fit'
        ? minZoom
        : step === 'in'
          ? Math.min(maxZoom, now * ZOOM_STEP)
          : Math.max(minZoom, now / ZOOM_STEP),
    );
  };

  // A view opened from a list replaces the control the reader used: focus goes to its heading.
  let heading = $state<HTMLElement | null>(null);
  let page = $state<HTMLElement | null>(null);
  let query = $state('');
  // The request came from elsewhere on the page: the network's top comes into view with its drawing,
  // while the focus goes to the trace's heading, which a narrow screen holds below the drawing.
  $effect(() => {
    if (!landing || controller.spec.kind !== 'trace' || heading === null) return;
    landing = false;
    page?.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  });
  const arrive = async (): Promise<void> => {
    query = '';
    await tick();
    heading?.focus();
  };
  const pick = (id: string): void => {
    controller.select(id);
    void arrive();
  };
  const openRule = (sentence: string): void => {
    controller.open({ kind: 'rule', sentence });
    void arrive();
  };
  const openBoundaries = (): void => {
    controller.open({ kind: 'boundaries' });
    void arrive();
  };

  const index = $derived(controller.index);
  const spec = $derived(controller.spec);
  const view = $derived(controller.view);
  const failure = $derived(
    controller.network.status === 'failed'
      ? t.TEXT.networkLoadFailed(controller.network.message)
      : null,
  );
  const noticeKind = $derived(controller.notice?.kind ?? null);
  const noticeText = $derived.by((): string => {
    const notice = controller.notice;
    switch (notice?.kind) {
      case 'loading':
        return t.DESCRIPTIONS.networkDrawingLoading;
      case 'mismatch':
        return t.DESCRIPTIONS.networkDrawingMismatch;
      case 'nothing':
        return t.DESCRIPTIONS.networkNothingDrawn;
      case 'arranging':
        return t.DESCRIPTIONS.networkArranging;
      case 'unavailable':
      case 'failed':
        return t.TEXT.networkDrawingUnavailable(notice.message);
      default:
        return '';
    }
  });
  const zoomable = $derived(
    spec.kind === 'full' && controller.scene !== null && noticeKind === null,
  );
  const noKinds = $derived(controller.kinds.size === 0);

  const pains = $derived(
    index === null
      ? []
      : PAINS.filter((id) => index.concepts.has(id)).map((id) => ({
          id,
          label: index.concepts.get(id)?.label ?? id,
          pressed: spec.kind === 'pain' && spec.pain === id,
        })),
  );
  const chips = $derived(
    DOCUMENT_KINDS.map((kind) => ({
      kind,
      label: chipName(t, kind),
      pressed: controller.kinds.has(kind),
    })),
  );
  const legend = $derived(
    index === null
      ? []
      : [
          ...index.asset.classes
            .filter((entry) => entry.filled)
            .map((entry) => ({
              id: entry.id,
              fill: classFill(index, entry.id),
              name: className(t, entry.id),
            })),
          { id: 'other', fill: classFill(index, null), name: t.LABELS.networkClassOther },
        ],
  );

  const statementRows = (statements: readonly StatementView[]) =>
    statements.map((statement) => ({
      id: statement.id,
      text: statement.text,
      shared: statement.form === 'shared',
      concepts: statement.concepts,
      sentence: statement.sentence,
      control: t.TEXT.networkOpenRule(statement.document, statement.number),
    }));
  const exampleRows = (examples: readonly ExampleView[]) =>
    exampleGroups(examples).map((group) => ({
      sentence: group.sentence,
      lines: group.lists.map((items) => t.TEXT.networkExamples(items.map(exampleLabel))),
      control: t.TEXT.networkOpenRule(group.document, group.number),
    }));
  const listCount = (rows: ReturnType<typeof exampleRows>): number =>
    rows.reduce((count, row) => count + row.lines.length, 0);
  const statements = $derived(statementRows(view?.statements ?? []));
  const examples = $derived(exampleRows(view?.examples ?? []));
  const relations = $derived<readonly Relation[]>(view?.relations ?? []);
  const empty = $derived(relations.length + statements.length + examples.length === 0);

  const subject = $derived(
    spec.kind === 'pain' ? spec.pain : spec.kind === 'concept' ? spec.concept : null,
  );
  const conceptPanel = $derived.by(() => {
    if (index === null || subject === null) return null;
    const concept = index.concepts.get(subject);
    const name = concept?.label ?? subject;
    const groups = groupsOf(relations, subject);
    return {
      heading: name,
      category:
        concept === undefined || concept.class === null
          ? t.DESCRIPTIONS.networkNoClass
          : t.TEXT.networkCategory(className(t, concept.class)),
      groups: [
        {
          name: 'from',
          heading: t.TEXT.networkFromHeading(name, groups.from.length),
          relations: groups.from,
          note: null,
        },
        {
          name: 'about',
          heading: t.TEXT.networkAboutHeading(name, groups.about.length),
          relations: groups.about,
          note: t.DESCRIPTIONS.networkLoopNote,
        },
        {
          name: 'to',
          heading: t.TEXT.networkToHeading(name, groups.to.length),
          relations: groups.to,
          note: null,
        },
      ].filter((group) => group.relations.length > 0),
    };
  });
  const rulePanel = $derived.by(() => {
    if (index === null || spec.kind !== 'rule') return null;
    const row = index.sentences.get(spec.sentence);
    if (row === undefined) return null;
    const kind = index.kinds.get(row.document);
    const exclusion = row.form === 'exclusion';
    const scoped = index.scoped.has(spec.sentence);
    return {
      heading: t.TEXT.networkRuleHeading(row.document, row.sentence),
      kind: kind === undefined ? '' : kindName(t, kind),
      text: row.text,
      form: row.form,
      note: formNote(t, row.form),
      grades: (index.grades.get(row.document) ?? [])
        .filter((grade) => grade.sentence !== spec.sentence)
        .map((grade) => ({
          sentence: grade.sentence,
          text: grade.text,
          control: t.TEXT.networkOpenRule(grade.document, grade.number),
        })),
      scoped,
      toBoundaries: scoped || exclusion,
    };
  });
  const tracePanel = $derived(
    spec.kind === 'trace' && controller.trace !== null
      ? {
          question: controller.trace.question,
          source: t.TEXT.networkTraceSource(controller.trace.source),
          date: t.TEXT.answerDate(controller.trace.evaluationDate),
          // Nothing with every kind on: the proof used no rule the network draws.
          unused: empty && controller.kinds.size === DOCUMENT_KINDS.length,
        }
      : null,
  );
  const fullPanel = $derived.by(() => {
    if (index === null || spec.kind !== 'full') return null;
    const documents = index.asset.documents.filter((document) =>
      controller.kinds.has(document.kind),
    ).length;
    return {
      counts: t.TEXT.networkFullCounts(index.asset.concepts.length, relations.length, documents),
      top: topConcepts(index, 12).map((concept) => concept.id),
    };
  });
  const boundaryPanel = $derived.by(() => {
    if (index === null || spec.kind !== 'boundaries') return null;
    void controller.kinds.size;
    return {
      target: index.asset.boundaries.concept,
      reading: index.asset.boundaries.reading,
      conditions: index.boundaries.map((condition) => ({
        id: condition.id,
        text: t.TEXT.networkBoundaryCondition(conditionSpan(condition.text), condition.text),
        concepts: condition.concepts,
        sources: condition.sources.map((source) => ({
          sentence: `${source.document}:${String(source.sentence)}`,
          control: t.TEXT.networkRule(source.document, source.sentence),
        })),
      })),
      superseded: supersededOf(index, controller.kinds),
    };
  });

  const found = $derived.by(() => {
    if (index === null || query.trim() === '') return null;
    const hits = searchNetwork(index, query, 8);
    return {
      count: t.TEXT.networkSearchCount(hits.concepts.length, hits.total),
      concepts: hits.concepts.map((concept) => concept.id),
      examples: exampleRows(hits.examples),
    };
  });

  let tableOpen = $state(false);
  // The legend starts closed on a narrow screen, where it stood eight lines tall before the panel.
  const legendOpen = globalThis.matchMedia?.('(min-width: 40rem)').matches ?? true;
</script>

{#snippet relationGroup(
  name: string,
  title: string,
  rows: readonly Relation[],
  note: string | null,
)}
  {#if index !== null && rows.length > 0}
    <section class="group" data-group={name} data-count={rows.length}>
      <h4>{title}</h4>
      {#if note !== null}
        <p class="note">{note}</p>
      {/if}
      <NetworkRelations
        {index}
        relations={rows}
        onconcept={pick}
        onrule={openRule}
        light={controller}
        current={spec.kind === 'rule' ? spec.sentence : null}
      />
    </section>
  {/if}
{/snippet}

{#snippet statementGroup()}
  {#if index !== null && statements.length > 0}
    <section class="group" data-group="statements" data-count={statements.length}>
      <h4>{t.TEXT.networkStatementsHeading(statements.length)}</h4>
      <ul class="plain">
        {#each statements as statement (statement.id)}
          <li data-statement={statement.id}>
            <blockquote>{statement.text}</blockquote>
            {#if statement.shared}
              <p class="note" data-shared-note>{t.DESCRIPTIONS.networkSharedNote}</p>
            {/if}
            <div class="chips">
              {#each statement.concepts as concept (concept)}
                <ConceptControl {index} id={concept} onpick={pick} />
              {/each}
            </div>
            <button
              type="button"
              class="open"
              data-rule-control={statement.sentence}
              onclick={() => {
                openRule(statement.sentence);
              }}>{statement.control}</button
            >
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{/snippet}

{#snippet exampleList(rows: ReturnType<typeof exampleRows>, linked: boolean)}
  <ul class="plain">
    {#each rows as example (example.sentence)}
      <li data-example-list={example.sentence}>
        {#each example.lines as line (line)}
          <p>{line}</p>
        {/each}
        {#if linked}
          <button
            type="button"
            class="open"
            data-rule-control={example.sentence}
            onclick={() => {
              openRule(example.sentence);
            }}>{example.control}</button
          >
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet exampleGroup(linked: boolean)}
  {#if examples.length > 0}
    <section class="group" data-group="examples" data-count={listCount(examples)}>
      <h4>{t.TEXT.networkExamplesHeading(listCount(examples))}</h4>
      {@render exampleList(examples, linked)}
    </section>
  {/if}
{/snippet}

{#snippet nothingListed()}
  {#if noKinds}
    <p class="note">{t.DESCRIPTIONS.networkNoKinds}</p>
  {:else if empty}
    <p class="note">{t.DESCRIPTIONS.networkEmptyView}</p>
  {/if}
{/snippet}

<section class="network" aria-labelledby="{uid}-heading" tabindex="-1" bind:this={page}>
  <h2 id="{uid}-heading">{t.LABELS.networkHeading}</h2>
  <p class="intro">{t.DESCRIPTIONS.networkIntro}</p>

  {#if failure !== null}
    <div class="failure" data-network-failure role="alert">
      <p>{failure}</p>
      <button
        type="button"
        data-action="network-retry"
        onclick={() => {
          void controller.load();
        }}>{t.LABELS.networkTryAgain}</button
      >
    </div>
  {:else if index === null}
    <p class="note" data-network-loading role="status">{t.DESCRIPTIONS.networkLoading}</p>
  {:else}
    <div
      class="page"
      data-network
      data-view={spec.kind}
      data-pain={spec.kind === 'pain' ? spec.pain : undefined}
      data-concept={spec.kind === 'concept' ? spec.concept : undefined}
      data-rule={spec.kind === 'rule' ? spec.sentence : undefined}
    >
      <div class="toolbar">
        <div class="views" role="group" aria-label={t.LABELS.networkViews}>
          {#each pains as pain (pain.id)}
            <button
              type="button"
              data-view-control={pain.id}
              aria-pressed={pain.pressed}
              onclick={() => {
                controller.open({ kind: 'pain', pain: pain.id });
              }}>{pain.label}</button
            >
          {/each}
          <button
            type="button"
            data-view-control="full"
            aria-pressed={spec.kind === 'full'}
            onclick={() => {
              controller.open({ kind: 'full' });
            }}>{t.LABELS.networkFull}</button
          >
          <button
            type="button"
            data-view-control="boundaries"
            aria-pressed={spec.kind === 'boundaries'}
            onclick={() => {
              controller.open({ kind: 'boundaries' });
            }}>{t.LABELS.networkBoundaries}</button
          >
          {#if controller.trace !== null}
            <button
              type="button"
              data-view-control="trace"
              aria-pressed={spec.kind === 'trace'}
              onclick={() => {
                controller.requestTrace();
              }}>{t.LABELS.networkTrace}</button
            >
          {/if}
        </div>
        <div class="search">
          <label for="{uid}-search">{t.LABELS.networkSearchLabel}</label>
          <input
            id="{uid}-search"
            type="search"
            autocomplete="off"
            data-network-search
            bind:value={query}
          />
        </div>
      </div>
      {#if found !== null}
        <div class="found">
          <p class="note" data-search-count role="status">{found.count}</p>
          {#if found.concepts.length > 0}
            <ul class="chips" aria-label={t.LABELS.networkSearchResults}>
              {#each found.concepts as concept (concept)}
                <li><ConceptControl {index} id={concept} onpick={pick} result /></li>
              {/each}
            </ul>
          {/if}
          {#if found.examples.length > 0}
            <section class="group" data-group="search-examples">
              <h4>{t.LABELS.networkSearchExamples}</h4>
              {@render exampleList(found.examples, true)}
            </section>
          {/if}
        </div>
      {/if}

      <div class="layout">
        <div class="drawing" class:pinned={boundaryPanel === null}>
          <div class="stage" class:covered={boundaryPanel !== null}>
            <div
              class="canvas"
              bind:this={host}
              role="img"
              aria-label={t.LABELS.networkCanvasAria}
              data-network-canvas
            ></div>
            {#if noticeKind !== null}
              <p class="notice" data-network-notice={noticeKind} role="status">{noticeText}</p>
            {/if}
            {#if zoomable}
              <div class="zoom">
                <button
                  type="button"
                  class="zoom-in"
                  data-action="network-zoom-in"
                  aria-label={t.LABELS.networkZoomIn}
                  onclick={() => {
                    zoom('in');
                  }}
                ></button>
                <button
                  type="button"
                  class="zoom-out"
                  data-action="network-zoom-out"
                  aria-label={t.LABELS.networkZoomOut}
                  onclick={() => {
                    zoom('out');
                  }}
                ></button>
                <button
                  type="button"
                  class="zoom-fit"
                  data-action="network-zoom-fit"
                  aria-label={t.LABELS.networkZoomFit}
                  onclick={() => {
                    zoom('fit');
                  }}
                ></button>
              </div>
            {/if}
            {#if boundaryPanel !== null}
              <div class="boundaries" data-network-boundaries>
                <p class="target" data-boundary-target>
                  <ConceptControl {index} id={boundaryPanel.target} onpick={pick} />
                </p>
                <ol class="conditions">
                  {#each boundaryPanel.conditions as condition (condition.id)}
                    <li data-boundary-condition={condition.id}>
                      <span class="reading" data-boundary-reading>{boundaryPanel.reading}</span>
                      <p class="condition" data-boundary-text>{condition.text}</p>
                      {#if condition.concepts.length > 0}
                        <p class="label">{t.LABELS.networkConditionConcepts}</p>
                        <div class="chips">
                          {#each condition.concepts as concept (concept)}
                            <ConceptControl {index} id={concept} onpick={pick} />
                          {/each}
                        </div>
                      {/if}
                      <p class="label">{t.LABELS.networkStatedIn}</p>
                      {#each condition.sources as source (source.sentence)}
                        <button
                          type="button"
                          class="open"
                          data-rule-control={source.sentence}
                          onclick={() => {
                            openRule(source.sentence);
                          }}>{source.control}</button
                        >
                      {/each}
                    </li>
                  {/each}
                </ol>
              </div>
            {/if}
          </div>

          <div class="kinds" role="group" aria-labelledby="{uid}-kinds">
            <span class="label" id="{uid}-kinds">{t.LABELS.networkKinds}</span>
            {#each chips as chip (chip.kind)}
              <button
                type="button"
                data-kind-filter={chip.kind}
                aria-pressed={chip.pressed}
                onclick={() => {
                  controller.toggleKind(chip.kind);
                }}><LineSample kind={chip.kind} />{chip.label}</button
              >
            {/each}
          </div>

          <details class="legend" data-network-legend open={legendOpen}>
            <summary class="legend-name">{t.LABELS.networkLegend}</summary>
            <h3 id="{uid}-classes">{t.LABELS.networkLegendClasses}</h3>
            <ul aria-labelledby="{uid}-classes">
              {#each legend as entry (entry.id)}
                <li data-legend-class={entry.id}><FillDot fill={entry.fill} />{entry.name}</li>
              {/each}
            </ul>
            <p class="note" data-codebook-note>{t.DESCRIPTIONS.networkCodebookNote}</p>
            <h3 id="{uid}-lines">{t.LABELS.networkLegendLines}</h3>
            <ul aria-labelledby="{uid}-lines">
              <li data-legend-line="superseded">
                <LineSample struck />{t.LABELS.networkLineSuperseded}
              </li>
              <li data-legend-line="highlight">
                <LineSample heavy />{t.LABELS.networkLineHighlight}
              </li>
            </ul>
          </details>
        </div>

        {#key spec}
          <section class="panel" data-network-panel aria-labelledby="{uid}-panel">
            {#if conceptPanel !== null}
              <h3 id="{uid}-panel" data-network-heading tabindex="-1" bind:this={heading}>
                {conceptPanel.heading}
              </h3>
              <p class="meta" data-concept-class>{conceptPanel.category}</p>
              <p class="note">{t.DESCRIPTIONS.networkHowToRead}</p>
              {@render nothingListed()}
              {#each conceptPanel.groups as group (group.name)}
                {@render relationGroup(group.name, group.heading, group.relations, group.note)}
              {/each}
              {@render statementGroup()}
            {:else if rulePanel !== null}
              <h3 id="{uid}-panel" data-network-heading tabindex="-1" bind:this={heading}>
                {rulePanel.heading}
              </h3>
              <p class="meta" data-rule-kind>{rulePanel.kind}</p>
              <p class="label">{t.LABELS.controlledSentence}</p>
              <blockquote data-rule-sentence>{rulePanel.text}</blockquote>
              {#if rulePanel.note !== null}
                <p class="note" data-rule-form={rulePanel.form}>{rulePanel.note}</p>
              {/if}
              {#if rulePanel.grades.length > 0}
                <div data-rule-grade>
                  <p class="label">{t.LABELS.networkGradeSentence}</p>
                  {#each rulePanel.grades as grade (grade.sentence)}
                    <blockquote>{grade.text}</blockquote>
                    <button
                      type="button"
                      class="open"
                      data-rule-control={grade.sentence}
                      onclick={() => {
                        openRule(grade.sentence);
                      }}>{grade.control}</button
                    >
                  {/each}
                </div>
              {/if}
              {#if rulePanel.toBoundaries}
                {#if rulePanel.scoped}
                  <p class="note">{t.DESCRIPTIONS.networkScopeRuleNote}</p>
                {/if}
                <button
                  type="button"
                  class="plain-button"
                  data-action="network-open-boundaries"
                  onclick={openBoundaries}>{t.LABELS.networkScopeOpen}</button
                >
              {/if}
              {#if rulePanel.form === 'advice'}
                {@render nothingListed()}
              {/if}
              {@render relationGroup(
                'relations',
                t.TEXT.networkRelationsHeading(relations.length),
                relations,
                null,
              )}
              {@render statementGroup()}
              {@render exampleGroup(false)}
            {:else if tracePanel !== null}
              <h3 id="{uid}-panel" data-network-heading tabindex="-1" bind:this={heading}>
                {t.LABELS.networkTrace}
              </h3>
              <p class="label">{t.LABELS.networkQuestion}</p>
              <blockquote data-trace-question>{tracePanel.question}</blockquote>
              <p class="meta" data-trace-source>{tracePanel.source}</p>
              <p class="meta" data-trace-date>{tracePanel.date}</p>
              {#if tracePanel.unused}
                <p class="note" data-trace-empty>{t.DESCRIPTIONS.networkTraceEmpty}</p>
              {:else}
                <p class="note">{t.DESCRIPTIONS.networkTraceNote}</p>
                {@render nothingListed()}
                {@render relationGroup(
                  'relations',
                  t.TEXT.networkRelationsHeading(relations.length),
                  relations,
                  null,
                )}
                {@render statementGroup()}
                {@render exampleGroup(true)}
              {/if}
            {:else if fullPanel !== null}
              <h3 id="{uid}-panel" data-network-heading tabindex="-1" bind:this={heading}>
                {t.LABELS.networkFull}
              </h3>
              <p class="meta" data-network-counts>{fullPanel.counts}</p>
              <p class="note">{t.INSTRUCTIONS.networkSelect}</p>
              {#if noKinds}
                <p class="note">{t.DESCRIPTIONS.networkNoKinds}</p>
              {/if}
              <section class="group" data-group="top" data-count={fullPanel.top.length}>
                <h4>{t.LABELS.networkMostConnected}</h4>
                <div class="chips">
                  {#each fullPanel.top as concept (concept)}
                    <ConceptControl {index} id={concept} onpick={pick} />
                  {/each}
                </div>
              </section>
            {:else if boundaryPanel !== null}
              <h3 id="{uid}-panel" data-network-heading tabindex="-1" bind:this={heading}>
                {t.LABELS.networkBoundaries}
              </h3>
              <p class="note">{t.DESCRIPTIONS.networkBoundariesIntro}</p>
              <section
                class="group"
                data-group="superseded"
                data-count={boundaryPanel.superseded.length}
              >
                <h4>{t.LABELS.networkSuperseded}</h4>
                <p class="note">{t.DESCRIPTIONS.networkSupersededNote}</p>
                {#if boundaryPanel.superseded.length === 0}
                  <p class="note">{t.DESCRIPTIONS.networkNoSuperseded}</p>
                {:else}
                  <NetworkRelations
                    {index}
                    relations={boundaryPanel.superseded}
                    onconcept={pick}
                    onrule={openRule}
                    light={controller}
                  />
                {/if}
              </section>
            {/if}
          </section>
        {/key}
      </div>

      {#if relations.length > 0}
        <details
          class="table"
          data-network-table
          ontoggle={(event) => {
            tableOpen = event.currentTarget.open;
          }}
        >
          <summary>{t.LABELS.networkTable}</summary>
          {#if tableOpen}
            {#key spec}
              <NetworkTable {index} {relations} onrule={openRule} light={controller} />
            {/key}
          {/if}
        </details>
      {/if}
    </div>
  {/if}
</section>

<style>
  /* `--page-top`: the height of the header the page pins over its top (`App.svelte`). */
  .network {
    min-width: 0;
    scroll-margin-top: calc(var(--page-top) + 0.75rem);
  }

  .network:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
  }

  h2 {
    margin: 0 0 0.5rem;
    font-size: clamp(1.35rem, 3vw, 2rem);
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.025em;
    overflow-wrap: anywhere;
  }

  h3 {
    margin: 0 0 0.3rem;
    font-size: 1.1rem;
    overflow-wrap: anywhere;
  }

  h3:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  h4 {
    margin: 0;
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  .intro,
  .note,
  .meta,
  .failure p {
    max-width: 46rem;
    margin: 0.3rem 0;
    color: var(--text-muted);
    font-size: 0.86rem;
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--text);
  }

  .label,
  label {
    display: block;
    margin: 0.6rem 0 0.25rem;
    font-size: 0.78rem;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  button {
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    padding: 0.4rem 0.65rem;
    background: transparent;
    color: var(--action);
    font: inherit;
    font-size: 0.8rem;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  button[aria-pressed='true'] {
    border-color: var(--action);
    background: var(--action);
    color: var(--action-text);
    font-weight: 700;
  }

  button.open {
    display: block;
    margin-top: 0.3rem;
    border: 0;
    padding: 0;
    text-align: left;
    text-decoration: underline;
  }

  button:focus-visible,
  input:focus-visible,
  summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .views,
  .kinds,
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1.5rem;
    align-items: end;
    justify-content: space-between;
    margin-top: 0.75rem;
  }

  .search {
    flex: 1 1 16rem;
    max-width: 28rem;
  }

  .search label {
    margin-top: 0;
  }

  .found {
    margin-top: 0.5rem;
  }

  /* One column, then the drawing beside its text: a reader on a wide screen sees both at once. */
  .layout {
    display: grid;
    gap: 0 1.5rem;
    margin-top: 0.6rem;
  }

  .drawing {
    min-width: 0;
  }

  .kinds {
    margin-top: 0.75rem;
  }

  .kinds .label {
    margin: 0 0.3rem 0 0;
  }

  .kinds button {
    display: inline-flex;
    gap: 0.4rem;
    align-items: center;
  }

  .stage {
    position: relative;
    min-width: 0;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    background: var(--surface);
    overflow: hidden;
  }

  /* The three canvases the layout was built for: 288 x 320, 343 x 440 and 1152 x 660. The position is
     stated here because the adapter puts its own, at a priority no rule beats, on a static host. */
  .canvas {
    position: relative;
    height: 320px;
  }

  @media (min-width: 375px) {
    .canvas {
      height: 440px;
    }
  }

  @media (min-width: 64rem) {
    .toolbar,
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(20rem, 1fr);
      gap: 0 1.5rem;
    }

    .layout {
      align-items: start;
    }

    .search {
      max-width: none;
    }

    /* The drawing, its kinds and its legend fit one screen, so the pinned block never cuts them. */
    .canvas {
      height: clamp(20rem, calc(100vh - 13rem - var(--page-top)), 660px);
    }
  }

  @media (min-width: 64rem) and (min-height: 38rem) {
    .pinned {
      position: sticky;
      top: calc(var(--page-top) + 0.75rem);
    }
  }

  /* The boundaries diagram takes the canvas's place. The canvas keeps its box, so the adapter never
     measures a canvas of no size. The geometry canvas states its own visibility: the opacity hides it. */
  .stage.covered .canvas {
    position: absolute;
    inset: 0 0 auto;
    visibility: hidden;
    opacity: 0;
  }

  .notice {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    padding: 1rem;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 0.86rem;
    text-align: center;
    overflow-wrap: anywhere;
  }

  .zoom {
    position: absolute;
    right: 0.5rem;
    bottom: 0.5rem;
    display: flex;
    gap: 0.3rem;
  }

  .zoom button {
    display: grid;
    place-items: center;
    width: 2.2rem;
    height: 2.2rem;
    padding: 0;
    background: var(--surface-raised);
    font-size: 1.1rem;
    font-weight: 700;
  }

  /* Glyphs, not copy: each control's name is its aria-label. */
  .zoom-in::before {
    content: '+';
  }

  .zoom-out::before {
    content: '\2212';
  }

  .zoom-fit::before {
    content: '';
    width: 0.8rem;
    height: 0.8rem;
    border: 2px solid currentcolor;
  }

  .boundaries {
    padding: 0.9rem 1rem 1rem;
  }

  .target {
    margin: 0;
  }

  .conditions {
    margin: 0 0 0 0.9rem;
    border-left: 2px solid var(--border);
    padding: 0.4rem 0 0;
    list-style: none;
  }

  .conditions li {
    position: relative;
    min-width: 0;
    padding: 0.5rem 0 0.6rem 1.3rem;
  }

  .conditions li::before {
    content: '';
    position: absolute;
    top: 1.15rem;
    left: 0;
    width: 0.95rem;
    border-top: 2px solid var(--border);
  }

  .conditions .reading {
    color: var(--text-muted);
    font-size: 0.78rem;
    font-weight: 700;
  }

  .condition {
    max-width: 46rem;
    margin: 0.15rem 0 0;
    font-family: var(--font-prose);
    font-size: 0.95rem;
    overflow-wrap: anywhere;
  }

  .legend h3 {
    margin: 0.5rem 0 0.25rem;
    font-size: 0.78rem;
  }

  .legend ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0;
    padding: 0;
    font-size: 0.78rem;
    list-style: none;
  }

  .legend li {
    display: inline-flex;
    gap: 0.4rem;
    align-items: center;
    overflow-wrap: anywhere;
  }

  input {
    box-sizing: border-box;
    width: 100%;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    padding: 0.4rem 0.55rem;
    background: var(--surface-raised);
    color: var(--text);
    font: inherit;
    font-size: 0.86rem;
  }

  .panel {
    min-width: 0;
    margin-top: 1.1rem;
    border-top: 1px solid var(--border);
    padding-top: 1rem;
  }

  .group {
    min-width: 0;
    margin-top: 1rem;
  }

  .plain {
    display: grid;
    gap: 0.7rem;
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  .plain li {
    min-width: 0;
    border-left: 3px solid var(--border);
    padding-left: 0.7rem;
  }

  .plain p {
    margin: 0;
    font-size: 0.86rem;
    overflow-wrap: anywhere;
  }

  blockquote {
    max-width: 46rem;
    margin: 0.3rem 0;
    border-left: 3px solid var(--border);
    padding-left: 0.75rem;
    font-family: var(--font-prose);
    font-size: 0.95rem;
    overflow-wrap: anywhere;
  }

  .plain blockquote {
    border-left: 0;
    padding-left: 0;
  }

  .table {
    margin-top: 1.1rem;
    border-top: 1px solid var(--border);
    padding-top: 0.8rem;
  }

  summary {
    color: var(--action);
    font-size: 0.86rem;
    font-weight: 700;
    cursor: pointer;
  }

  .legend {
    margin-top: 0.6rem;
  }

  .legend-name {
    margin-bottom: 0.25rem;
    color: var(--text);
    font-size: 0.78rem;
  }

  /* Beside the drawing the panel needs no rule above it. */
  @media (min-width: 64rem) {
    .panel {
      margin-top: 0;
      border-top: 0;
      padding-top: 0;
    }
  }
</style>
