<script lang="ts">
  // The network's place on the page (.agent/contracts/g6.md A1). Nothing of the network loads until the
  // reader asks for it: its component, its two assets and its layout engine stay out of the first load.
  import { tick, untrack, type Component } from 'svelte';

  import { messages } from '../i18n/locale.svelte.js';

  import type { NetworkTrace } from './NetworkController.svelte.ts';

  interface PageProps {
    /** The selected source's live proof, or null. */
    trace?: NetworkTrace | null;
    /** A count the app raises to open the trace view. */
    traceRequest?: number;
  }
  interface Props extends PageProps {
    /** Injected by tests: a component that is late, or never arrives. */
    load?: () => Promise<{ readonly default: Component<PageProps> }>;
  }
  let {
    trace = null,
    traceRequest = 0,
    load = () => import('./ClinicalNetwork.svelte'),
  }: Props = $props();

  const uid = $props.id();
  const t = $derived(messages.current);
  let Page = $state.raw<Component<PageProps> | null>(null);
  let loading = $state(false);
  let failure = $state<string | null>(null);
  let region = $state<HTMLElement | null>(null);

  const open = async (): Promise<void> => {
    if (Page !== null || loading) return;
    loading = true;
    failure = null;
    try {
      const loaded = (await load()).default;
      // The control that held the focus goes with the invitation: the network takes the focus over.
      const { activeElement } = document;
      const held = activeElement === document.body || region?.contains(activeElement) === true;
      Page = loaded;
      await tick();
      if (held) region?.querySelector<HTMLElement>('.network')?.focus({ preventScroll: true });
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    } finally {
      loading = false;
    }
  };
  $effect(() => {
    if (traceRequest > 0) untrack(() => void open());
  });
</script>

<div class="network-region" bind:this={region}>
  {#if Page === null}
    <section aria-labelledby="{uid}-heading" data-network-invite>
      <h2 id="{uid}-heading">{t.LABELS.networkHeading}</h2>
      <p>{t.DESCRIPTIONS.networkInvite}</p>
      {#if failure !== null}
        <p class="failure" role="alert" data-network-failure>
          {t.TEXT.networkLoadFailed(failure)}
        </p>
      {/if}
      <button type="button" data-action="explore-graph" onclick={() => void open()}
        >{failure === null ? t.LABELS.networkExplore : t.LABELS.networkTryAgain}</button
      >
      <!-- A live region only while there is something to say: the page keeps one status at rest. -->
      {#if loading}
        <p class="note" role="status">{t.DESCRIPTIONS.networkLoading}</p>
      {:else}
        <p class="note" data-network-load-note>{t.DESCRIPTIONS.networkLoadNote}</p>
      {/if}
    </section>
  {:else}
    <Page {trace} {traceRequest} />
  {/if}
</div>

<style>
  .network-region {
    margin-top: clamp(4rem, 7vw, 5rem);
    border-top: 1px solid var(--border);
    padding-top: 1.5rem;
  }

  h2 {
    margin: 0 0 0.5rem;
    font-size: clamp(1.35rem, 3vw, 2rem);
    font-weight: 650;
    line-height: 1.15;
    letter-spacing: -0.025em;
  }

  p {
    max-width: 46rem;
    margin: 0;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  button {
    min-height: 2.35rem;
    margin-top: 1rem;
    border: 1px solid var(--action);
    border-radius: 0.2rem;
    padding: 0.4rem 0.7rem;
    background: var(--action);
    color: var(--action-text);
    font: inherit;
    font-size: 0.84rem;
    font-weight: 650;
    cursor: pointer;
  }

  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  .note {
    margin-top: 0.65rem;
    font-size: 0.82rem;
  }

  .failure {
    margin-top: 1rem;
    border-left: 3px solid var(--warn);
    padding-left: 0.75rem;
    color: var(--text);
  }
</style>
