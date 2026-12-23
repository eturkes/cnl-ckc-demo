<script lang="ts">
  // The current view's relationships as rows (.agent/contracts/g5.md P11), 200 at a time.
  import { messages } from '../i18n/locale.svelte.js';

  import { lighting, type Light } from './light.ts';
  import type { NetworkIndex, Relation } from './model.ts';
  import { kindName } from './names.ts';

  interface Props {
    index: NetworkIndex;
    relations: readonly Relation[];
    onrule: (sentence: string) => void;
    light: Light;
  }
  let { index, relations, onrule, light }: Props = $props();
  const t = $derived(messages.current);

  const PAGE = 200;
  let shown = $state(PAGE);
  const label = (id: string): string => index.concepts.get(id)?.label ?? id;
  const rows = $derived(
    relations.slice(0, shown).map((relation) => ({
      id: relation.id,
      from: relation.source === null ? t.LABELS.networkNoStart : label(relation.source),
      says: relation.reading,
      struck: relation.superseded !== null,
      to: label(relation.target),
      kind: kindName(t, relation.kind),
      rules: relation.rules.map((rule) => ({
        sentence: rule.sentence,
        label: t.TEXT.networkRule(rule.document, rule.number),
      })),
    })),
  );
  const columns = $derived([
    t.LABELS.networkColFrom,
    t.LABELS.networkColSays,
    t.LABELS.networkColTo,
    t.LABELS.networkColKind,
    t.LABELS.networkColRule,
  ]);
  const more = $derived(
    relations.length > shown ? t.TEXT.networkShowMore(shown, relations.length) : null,
  );
</script>

<div class="scroll">
  <!-- Each part states the role it has: a phone's layout takes the table display off, and some browsers the
       roles with it. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <table role="table">
    <thead role="rowgroup">
      <tr role="row">
        {#each columns as column (column)}
          <th scope="col" role="columnheader">{column}</th>
        {/each}
      </tr>
    </thead>
    <tbody role="rowgroup">
      {#each rows as row (row.id)}
        <tr role="row" data-table-row={row.id} {...lighting(row.id, light)}>
          <td role="cell" data-column={columns[0]}>{row.from}</td>
          <td role="cell" data-column={columns[1]}>
            {#if row.struck}<s>{row.says}</s>{:else}{row.says}{/if}
          </td>
          <td role="cell" data-column={columns[2]}>{row.to}</td>
          <td role="cell" data-column={columns[3]}>{row.kind}</td>
          <td role="cell" data-column={columns[4]}>
            {#each row.rules as rule (rule.sentence)}
              <button
                type="button"
                data-rule-control={rule.sentence}
                onclick={() => {
                  onrule(rule.sentence);
                }}>{rule.label}</button
              >
            {/each}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
{#if more !== null}
  <button
    type="button"
    class="more"
    data-action="network-table-more"
    onclick={() => {
      shown += PAGE;
    }}>{more}</button
  >
{/if}

<style>
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
  }

  th,
  td {
    border-bottom: 1px solid var(--border);
    padding: 0.35rem 0.6rem 0.35rem 0;
    text-align: left;
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  th {
    color: var(--text-muted);
    font-weight: 700;
  }

  /* Five columns leave a phone no room for a word: each row reads as a block, its cells named. */
  @media (max-width: 40rem) {
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    table,
    tbody,
    tr,
    td {
      display: block;
    }

    tr {
      border-bottom: 1px solid var(--border);
      padding-block: 0.5rem;
    }

    td {
      display: grid;
      grid-template-columns: 7rem minmax(0, 1fr);
      gap: 0 0.75rem;
      border-bottom: 0;
      padding: 0.1rem 0;
    }

    td::before {
      content: attr(data-column);
      color: var(--text-muted);
      font-weight: 700;
    }

    td button {
      grid-column: 2;
    }
  }

  td button {
    display: block;
    border: 0;
    padding: 0;
    background: none;
    color: var(--action);
    font: inherit;
    text-align: left;
    text-decoration: underline;
    overflow-wrap: anywhere;
    cursor: pointer;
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

  button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }
</style>
