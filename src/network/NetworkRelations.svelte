<script lang="ts">
  // Relationships as the asset holds them (.agent/contracts/g5.md P5): a line's two concepts
  // around its reading, a loop as advice about its one concept, then the facts the asset marks —
  // document kind, scope guard, supersession — and each rule the relationship comes from.
  import { messages } from '../i18n/locale.svelte.js';
  import { webLink } from '../web-link.ts';

  import ConceptControl from './ConceptControl.svelte';
  import { lighting, type Light } from './light.ts';
  import { isoDate, type NetworkIndex, type Relation } from './model.ts';
  import { kindName } from './names.ts';

  interface Props {
    index: NetworkIndex;
    relations: readonly Relation[];
    onconcept: (id: string) => void;
    onrule: (sentence: string) => void;
    light: Light;
    /** The rule the view is open on: the panel heads with its sentence, so no item repeats it or links to it. */
    current?: string | null;
  }
  let { index, relations, onconcept, onrule, light, current = null }: Props = $props();
  const t = $derived(messages.current);

  const PAGE = 30;
  let shown = $state(PAGE);
  const items = $derived(
    relations.slice(0, shown).map((relation) => ({
      relation,
      kind: kindName(t, relation.kind),
      superseded:
        relation.superseded === null
          ? null
          : {
              date: isoDate(relation.superseded.date),
              law: relation.superseded.law,
              link: webLink(relation.superseded.url),
            },
      rules: relation.rules.map((rule) => ({
        sentence: rule.sentence,
        open: rule.sentence === current,
        text: rule.text,
        control: t.TEXT.networkOpenRule(rule.document, rule.number),
        starts:
          rule.starts.length === 0
            ? null
            : t.TEXT.networkStarts(rule.starts.map((id) => index.concepts.get(id)?.label ?? id)),
      })),
    })),
  );
  const more = $derived(
    relations.length > shown ? t.TEXT.networkShowMore(shown, relations.length) : null,
  );
</script>

<ul class="relations">
  {#each items as { relation, kind, superseded, rules } (relation.id)}
    <li data-relation={relation.id} data-form={relation.form} {...lighting(relation.id, light)}>
      <div class="line">
        {#if relation.source === null}
          <span class="about">{t.LABELS.networkAdviceAbout}</span>
          <ConceptControl {index} id={relation.target} onpick={onconcept} />
        {:else}
          <ConceptControl {index} id={relation.source} onpick={onconcept} />
        {/if}
        {#if superseded === null}
          <span class="reading" data-reading>{relation.reading}</span>
        {:else}
          <s class="reading" data-reading>{relation.reading}</s>
        {/if}
        {#if relation.source !== null}
          <ConceptControl {index} id={relation.target} onpick={onconcept} />
        {/if}
      </div>
      <ul class="facts">
        <li data-relation-kind>{kind}</li>
        {#if relation.scope}
          <li data-scope-note>{t.LABELS.networkScope}</li>
        {/if}
        {#if superseded !== null}
          <li data-superseded-date={superseded.date}>
            {t.LABELS.superseded}
            {superseded.date}
            {#if superseded.link === null}
              {superseded.law}
            {:else}
              <a href={superseded.link} target="_blank" rel="noreferrer">{superseded.law}</a>
            {/if}
          </li>
        {/if}
      </ul>
      {#each rules as rule (rule.sentence)}
        {#if !rule.open}
          <p class="sentence" data-rule-text={rule.sentence}>{rule.text}</p>
          <button
            type="button"
            class="open"
            data-rule-control={rule.sentence}
            onclick={() => {
              onrule(rule.sentence);
            }}>{rule.control}</button
          >
        {/if}
        {#if rule.starts !== null}
          <p class="starts" data-starts-note>{rule.starts}</p>
        {/if}
      {/each}
    </li>
  {/each}
</ul>
{#if more !== null}
  <button
    type="button"
    class="more"
    data-action="network-more"
    onclick={() => {
      shown += PAGE;
    }}>{more}</button
  >
{/if}

<style>
  .relations {
    display: grid;
    gap: 0.7rem;
    margin: 0.5rem 0 0;
    padding: 0;
    list-style: none;
  }

  .relations > li {
    min-width: 0;
    border-left: 3px solid var(--border);
    padding-left: 0.7rem;
  }

  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 0.55rem;
    align-items: center;
  }

  .about {
    color: var(--text-muted);
    font-size: 0.78rem;
  }

  .reading {
    font-family: var(--font-prose);
    font-size: 0.95rem;
    overflow-wrap: anywhere;
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 1rem;
    margin: 0.3rem 0 0;
    padding: 0;
    color: var(--text-muted);
    font-size: 0.78rem;
    list-style: none;
    overflow-wrap: anywhere;
  }

  a {
    color: var(--action);
  }

  .open {
    display: block;
    margin-top: 0.3rem;
    border: 0;
    padding: 0;
    background: none;
    color: var(--action);
    font: inherit;
    font-size: 0.8rem;
    text-align: left;
    text-decoration: underline;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .sentence {
    max-width: 46rem;
    margin: 0.4rem 0 0;
    font-family: var(--font-prose);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }

  .starts {
    max-width: 46rem;
    margin: 0.2rem 0 0;
    color: var(--text-muted);
    font-size: 0.78rem;
    overflow-wrap: anywhere;
  }

  .more {
    margin-top: 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.2rem;
    padding: 0.4rem 0.65rem;
    background: transparent;
    color: var(--action);
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
  }

  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
