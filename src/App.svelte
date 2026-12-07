<script lang="ts">
  import AboutPanel from './demo/AboutPanel.svelte';
  import AnswerPanel from './demo/AnswerPanel.svelte';
  import { GUIDELINE } from './demo/copy.js';
  import { DemoController, solutionsOf } from './demo/DemoController.svelte.js';
  import { answerRows, describeState, type AnswerRow } from './demo/describe.js';
  import { messages } from './i18n/locale.svelte.js';
  import LanguageToggle from './demo/LanguageToggle.svelte';
  import RunControls from './demo/RunControls.svelte';
  import CorpusBrowser from './provenance/CorpusBrowser.svelte';
  import { controllerSource } from './provenance/superseded.js';
  import ThemeToggle from './demo/ThemeToggle.svelte';
  import {
    SemanticGraph,
    type GraphFocus as SemanticGraphFocus,
    type SemanticGraphNode,
  } from './graph/index.js';
  import type { PlSolution } from './engine/protocol.js';
  import { ChatController } from './chat/ChatController.svelte.js';
  import ChatPanel from './chat/ChatPanel.svelte';
  import { HttpChatClient } from './chat/client.js';
  import { proofClauses, type GraphFocus as ProvenanceGraphFocus } from './provenance/model.js';
  import { QUESTION_CATALOG, type QuestionId } from './questions/catalog.js';
  import QuestionCombobox from './questions/QuestionCombobox.svelte';
  import { questionFromUrl, urlForQuestion } from './questions/link.js';
  import { isDay } from './engine/context.js';

  interface Props {
    /** Injected by tests; the shipped app lets `App` build and own the default. */
    controller?: DemoController;
    /** Injected by tests with a replayed chat; shipped, it posts to the local chat bridge. */
    chat?: ChatController;
  }

  let { controller, chat: injectedChat }: Props = $props();

  // The controller is an ownership handoff read once at construction, not a
  // reactive input: swapping it mid-life would strand the engine it owns.
  // svelte-ignore state_referenced_locally
  const injected = controller;
  const demo = injected ?? new DemoController();
  // svelte-ignore state_referenced_locally
  const chat = injectedChat ?? new ChatController({ host: demo, client: new HttpChatClient() });
  // The corpus browser reads the knowledge base's supersession records through this controller.
  const supersessions = controllerSource(demo);

  let graphFocus = $state.raw<SemanticGraphFocus | null>(null);
  let graphFocusRequest = $state(0);
  let graphSelection = $state.raw<SemanticGraphNode | null>(null);
  let graphRegion = $state<HTMLElement>();

  const linkedQuestion = questionFromUrl(location.href);
  if (linkedQuestion !== null) demo.select(linkedQuestion);
  // The first write replaces, so a stripped unknown `?q=` adds no history entry.
  let linked = false;
  $effect(() => {
    const next = urlForQuestion(location.href, demo.selected);
    if (next !== location.href) history[linked ? 'pushState' : 'replaceState'](null, '', next);
    linked = true;
  });
  $effect(() => {
    const restore = () => {
      const id = questionFromUrl(location.href);
      // An unknown `?q=` restored from history is dropped in place, never pushed as a new entry.
      if (id === null && new URL(location.href).searchParams.has('q')) {
        history.replaceState(null, '', urlForQuestion(location.href, null));
      }
      demo.select(id);
    };
    addEventListener('popstate', restore);
    return () => {
      removeEventListener('popstate', restore);
    };
  });

  $effect(() => () => {
    if (injected === undefined) demo.dispose();
    if (injectedChat === undefined) chat.dispose();
  });

  // Everything below is derived in the script rather than the template: ESLint
  // types a `.svelte` import as `any`, so a member access on a narrowed value
  // inside markup reads as unsafe.
  const t = $derived(messages.current);
  /** A partial or impossible date leaves the page date as it was (`.agent/contracts/n3.md` D1). */
  let dateInvalid = $state(false);
  const onDate = (input: HTMLInputElement): void => {
    const { value } = input;
    // A half-typed date reads as '' with badInput set: invalid, never an explicit clear.
    if (value === '' && !input.validity.badInput) {
      demo.evaluationDate = null;
      dateInvalid = false;
    } else if (isDay(value)) {
      demo.evaluationDate = value;
      dateInvalid = false;
    } else dateInvalid = true;
  };
  const dateChanged = $derived(
    demo.state.kind === 'settled' && demo.evaluationDate !== demo.runDate,
  );
  const viewState = $derived(demo.state);
  const description = $derived(describeState(viewState));
  const solutions = $derived<readonly PlSolution[]>(
    viewState.kind === 'settled'
      ? solutionsOf(viewState.result)
      : viewState.kind === 'running' || viewState.kind === 'cancelling'
        ? (viewState.solutions ?? [])
        : [],
  );
  const rows = $derived<AnswerRow[]>(
    viewState.kind === 'settled' || viewState.kind === 'running' || viewState.kind === 'cancelling'
      ? answerRows(viewState.id, solutions)
      : [],
  );
  const serialized = $derived(
    viewState.kind === 'settled' && 'serialized' in viewState.result
      ? viewState.result.serialized
      : '',
  );
  const activeQuestion = $derived(
    viewState.kind === 'running' || viewState.kind === 'cancelling' || viewState.kind === 'settled'
      ? QUESTION_CATALOG[viewState.id].question
      : '',
  );
  const booted = $derived(viewState.kind !== 'booting' && viewState.kind !== 'boot-error');
  const engine = $derived(
    viewState.kind === 'booting' ? 'loading' : viewState.kind === 'boot-error' ? 'error' : 'ready',
  );
  // A locale-independent handle on the boot phase, for the browser lanes.
  const bootPhase = $derived(
    viewState.kind === 'booting' ? (viewState.phase ?? 'start') : undefined,
  );
  const canRun = $derived(demo.selected !== null && booted && !description.busy);
  const showRetry = $derived(
    viewState.kind === 'boot-error' ||
      (viewState.kind === 'settled' && viewState.result.kind === 'error'),
  );
  const proofDocuments = $derived(
    new Set(
      demo.provenance.kind === 'ready'
        ? proofClauses(demo.provenance.steps).flatMap((step) =>
            step.document === undefined ? [] : [step.document],
          )
        : [],
    ),
  );

  const showInGraph = (focus: ProvenanceGraphFocus): void => {
    const answer = rows[demo.solutionIndex]?.label;
    graphFocus = {
      ...focus,
      ...(focus.sentences === undefined ? {} : { sentences: [...focus.sentences] }),
      ...(focus.lines === undefined ? {} : { lines: [...focus.lines] }),
      ...(activeQuestion === '' ? {} : { question: activeQuestion }),
      ...(answer === undefined || answer === '' ? {} : { answer }),
    };
    graphFocusRequest += 1;
    graphSelection = null;
    graphRegion?.scrollIntoView({ block: 'start' });
    graphRegion?.querySelector<HTMLElement>('.graph-shell')?.focus({ preventScroll: true });
  };
</script>

<div class="site-shell">
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="#top" aria-label={t.LABELS.brandHome}>
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>CNL / CKC</span>
      </a>
      <nav aria-label={t.LABELS.navAria}>
        <a href="#ask">{t.LABELS.navQuery}</a>
        <a href="#graph">{t.LABELS.navGraph}</a>
        <a href="#about">{t.LABELS.navNotes}</a>
      </nav>
      <LanguageToggle />
      <ThemeToggle />
    </div>
  </header>

  <main id="top" data-engine={engine} data-boot-phase={bootPhase}>
    <section class="hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <p class="eyebrow">{t.DESCRIPTIONS.heroEyebrow}</p>
        <h1 id="page-title">{t.DESCRIPTIONS.wordmark}</h1>
        <p class="lede">{t.DESCRIPTIONS.lede}</p>
      </div>
      <div class="source-note">
        <span>{t.LABELS.sourceMaterial}</span>
        <a href={GUIDELINE.html} target="_blank" rel="noreferrer">{GUIDELINE.title}</a>
        <p>{t.DESCRIPTIONS.prototypeNote}</p>
      </div>
    </section>

    <section id="ask" class="workbench" aria-labelledby="ask-heading">
      <header class="section-heading">
        <div>
          <p class="eyebrow">{t.LABELS.queryEyebrow}</p>
          <h2 id="ask-heading">{t.LABELS.askHeading}</h2>
        </div>
        <p>{t.INSTRUCTIONS.selectQuestion} {t.INSTRUCTIONS.runQuestion}</p>
      </header>

      <div class="query-area">
        <ChatPanel {chat} />

        <QuestionCombobox
          selected={demo.selected}
          onSelect={(id: QuestionId) => {
            demo.select(id);
          }}
        />

        <RunControls
          status={description.status}
          error={description.error}
          busy={description.busy}
          {canRun}
          {showRetry}
          onRun={() => {
            void demo.run();
          }}
          onCancel={() => {
            void demo.cancel();
          }}
          onRetry={() => {
            void demo.retry();
          }}
        />

        <div class="evaluation-date">
          <label for="evaluation-date">{t.LABELS.evaluationDate}</label>
          <input
            id="evaluation-date"
            type="date"
            data-action="evaluation-date"
            value={demo.evaluationDate ?? ''}
            aria-describedby="evaluation-date-hint evaluation-date-error evaluation-date-status"
            aria-invalid={dateInvalid}
            oninput={(event) => {
              onDate(event.currentTarget);
            }}
            onchange={(event) => {
              onDate(event.currentTarget);
            }}
          />
          <p id="evaluation-date-hint" class="date-hint">{t.TEXT.evaluationDateHint()}</p>
          <!-- Described by the field, never live regions: the page keeps one status and one alert. -->
          <p id="evaluation-date-error" class="date-alert">
            {dateInvalid ? t.TEXT.evaluationDateInvalid() : ''}
          </p>
          <p id="evaluation-date-status" class="date-status">
            {dateChanged ? t.TEXT.dateChanged(demo.runDate) : ''}
          </p>
        </div>
      </div>

      <!-- Always mounted: `aria-busy` has to be readable while the run is live, and a
           region that appears only at settle cannot announce its own replacement. -->
      <div class="answer-anchor">
        <AnswerPanel
          {rows}
          {serialized}
          question={activeQuestion}
          selectedIndex={demo.solutionIndex}
          busy={description.busy}
          summary={description.summary}
          provenance={demo.provenance}
          {solutions}
          marks={demo.marks}
          records={demo.records}
          runDate={demo.runDate}
          onSelect={(index: number) => {
            demo.selectSolution(index);
          }}
          onGraphFocus={showInGraph}
        />
      </div>
    </section>

    <div id="graph" class="graph-region" bind:this={graphRegion}>
      <SemanticGraph
        focus={graphFocus}
        focusRequest={graphFocusRequest}
        onSelect={(node: SemanticGraphNode) => {
          graphSelection = node;
        }}
      />
      {#if graphSelection?.document !== undefined}
        <p class="graph-selection-note">
          {t.LABELS.graphSelectedBefore} <code>{graphSelection.document}</code>{t.LABELS
            .graphSelectedAfter}
          {#if proofDocuments.has(graphSelection.document)}
            <a href="#trace-heading">{t.LABELS.compareWithProof}</a>.
          {:else}
            {t.INSTRUCTIONS.graphCompareRun}
          {/if}
        </p>
      {/if}
      <CorpusBrowser source={supersessions} />
    </div>

    <div id="about">
      <AboutPanel documents={demo.contract?.documents} />
    </div>
  </main>

  <!-- CDC's reuse terms require attribution, a nonendorsement disclaimer that is
       prominently displayed, and a statement that the material is free at the
       source. A disclosure would satisfy none of those, so the footer carries
       all three unconditionally. -->
  <footer>
    <div>
      <p>{t.DESCRIPTIONS.attribution} {t.DESCRIPTIONS.freeAvailability}</p>
      <p>{t.DESCRIPTIONS.nonendorsement}</p>
    </div>
    <a href="#top">{t.LABELS.backToTop} <span aria-hidden="true">↑</span></a>
  </footer>
</div>

<style>
  .evaluation-date {
    display: grid;
    gap: 0.25rem;
    margin-block-start: 0.75rem;
  }

  .evaluation-date input {
    justify-self: start;
  }

  .date-hint,
  .date-status {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8rem;
  }

  .date-alert {
    margin: 0;
    color: var(--warn);
    font-size: 0.8rem;
  }

  .date-alert:empty,
  .date-status:empty {
    display: none;
  }

  .site-shell {
    min-height: 100vh;
  }

  .site-header {
    position: sticky;
    z-index: 20;
    top: 0;
    border-bottom: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface-raised) 96%, transparent);
    backdrop-filter: blur(10px);
  }

  .header-inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    gap: clamp(0.5rem, 3vw, 2rem);
    align-items: center;
    width: min(100% - 3rem, 72rem);
    min-height: 3.75rem;
    margin: 0 auto;
  }

  .brand {
    display: flex;
    min-width: 0;
    gap: 0.7rem;
    align-items: center;
    color: var(--text);
    font-family: var(--font-code);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-decoration: none;
    white-space: nowrap;
  }

  .brand-mark {
    display: grid;
    grid-template-columns: repeat(3, 0.3rem);
    gap: 0.18rem;
  }

  .brand-mark i {
    display: block;
    width: 0.3rem;
    height: 1rem;
    background: var(--action);
  }

  .brand-mark i:nth-child(2) {
    opacity: 0.65;
  }

  .brand-mark i:nth-child(3) {
    opacity: 0.3;
  }

  nav {
    display: flex;
    gap: 1.5rem;
  }

  nav a,
  footer a,
  .source-note a {
    color: var(--action);
    text-underline-offset: 0.2em;
  }

  nav a {
    color: var(--text-muted);
    font-size: 0.8rem;
    font-weight: 600;
    text-decoration: none;
  }

  nav a:hover,
  nav a:focus-visible {
    text-decoration: underline;
  }

  main {
    width: min(100% - 3rem, 72rem);
    margin: 0 auto;
    padding: clamp(2.75rem, 6vw, 4rem) 0 4rem;
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(14rem, 19rem);
    gap: clamp(2.5rem, 7vw, 7rem);
    align-items: start;
    margin-bottom: clamp(3.25rem, 6vw, 4rem);
  }

  .eyebrow {
    margin: 0 0 0.8rem;
    color: var(--action);
    font-family: var(--font-code);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  h1 {
    margin: 0;
    max-width: 44rem;
    font-size: clamp(2.4rem, 5vw, 3.75rem);
    font-weight: 650;
    line-height: 1.02;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  .lede {
    max-width: 43rem;
    margin: 1.4rem 0 0;
    color: var(--text-muted);
    font-size: clamp(1rem, 1.8vw, 1.17rem);
    line-height: 1.6;
  }

  .source-note {
    margin-top: 1.55rem;
    border-left: 1px solid var(--border);
    padding-left: 1.25rem;
  }

  .source-note span {
    display: block;
    margin-bottom: 0.6rem;
    color: var(--text-muted);
    font-family: var(--font-code);
    font-size: 0.67rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
  }

  .source-note > a {
    display: inline;
    color: var(--text);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.45;
  }

  .source-note p {
    margin: 0.8rem 0 0;
    color: var(--text-muted);
    font-size: 0.78rem;
  }

  .workbench {
    scroll-margin-top: 5rem;
    border: 1px solid var(--border);
    background: var(--surface-raised);
  }

  .section-heading {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(15rem, 26rem);
    gap: 2rem;
    align-items: end;
    border-bottom: 1px solid var(--border);
    padding: clamp(1.25rem, 3vw, 2rem);
    background: var(--surface-sunken);
  }

  .section-heading h2 {
    margin: 0;
    font-size: clamp(1.35rem, 3vw, 2rem);
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.025em;
  }

  .section-heading > p {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.86rem;
  }

  .query-area {
    padding: clamp(1.25rem, 3vw, 2rem);
  }

  .graph-region {
    scroll-margin-top: 5rem;
  }

  .graph-selection-note {
    margin: 0.75rem 1rem 0;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  .graph-selection-note code {
    font-family: var(--font-code);
  }

  #about,
  .answer-anchor :global(.answer-region) {
    scroll-margin-top: 5rem;
  }

  footer {
    display: flex;
    justify-content: space-between;
    gap: 2rem;
    width: min(100% - 3rem, 72rem);
    margin: 0 auto;
    border-top: 1px solid var(--border);
    padding: 1.5rem 0 3rem;
    color: var(--text-muted);
    font-size: 0.76rem;
    line-height: 1.5;
  }

  footer div {
    max-width: 59rem;
  }

  footer p {
    margin: 0 0 0.5rem;
  }

  footer > a {
    flex: none;
  }

  :global(a:focus-visible) {
    border-radius: 0.1rem;
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
  }

  @media (max-width: 44rem) {
    .header-inner {
      grid-template-columns: minmax(0, 1fr) auto auto;
    }

    nav {
      display: none;
    }

    .hero {
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }

    .source-note {
      max-width: 32rem;
      margin-top: 0;
    }

    .section-heading {
      grid-template-columns: 1fr;
      gap: 0.75rem;
      align-items: start;
    }

    footer {
      display: block;
    }

    footer > a {
      display: inline-block;
      margin-top: 0.75rem;
    }
  }

  @media (max-width: 24rem) {
    main,
    .header-inner,
    footer {
      width: min(100% - 1.5rem, 72rem);
    }

    h1 {
      font-size: clamp(2rem, 11vw, 2.75rem);
    }
  }
</style>
