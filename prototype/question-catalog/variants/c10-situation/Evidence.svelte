<script lang="ts">
  import { gradeText, KIND_LABEL, pdfHref } from '../../shared/data.js';
  import type { Item } from './shape.js';

  let { item, close }: { item: Item; close: () => void } = $props();
  const { s, p } = $derived(item);
  const count = (n: number, one: string) => String(n) + ' ' + one + (n === 1 ? '' : 's');
  const took = $derived(s.run.ms < 1000 ? String(s.run.ms) + ' ms' : (s.run.ms / 1000).toFixed(1) + ' s');
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="evidence" id="evidence" role="region" aria-labelledby="evidence-title" onkeydown={(e) => e.key === 'Escape' && close()}>
  <p class="whole" id="evidence-title" tabindex="-1"><span class="vh">{'Evidence for: '}</span>{#if s.superseded === null}{s.text}{:else}<s>{s.text}</s>{/if}</p>
  <div class="proof">
    <figure>
      <figcaption>The guideline’s own words</figcaption>
      <blockquote>{p.source}</blockquote>
    </figure>
    <dl>
      <div><dt>Kind</dt><dd>{KIND_LABEL[p.kind]}{p.rec === null ? '' : p.kind === 'recommendation' ? ' ' + String(p.rec) : ', under recommendation ' + String(p.rec)}</dd></div>
      {#if p.grade !== null}<div><dt>Grade</dt><dd>{gradeText(p.grade)}</dd></div>{/if}
      <div><dt>Section</dt><dd>{p.section.split(' > ').join(', ')}</dd></div>
      <div><dt>Page</dt><dd><a href={pdfHref(p)} target="_blank" rel="noopener">Open page {p.page} of the guideline (PDF)</a></dd></div>
      <div>
        <dt>Recorded run</dt>
        <dd>
          {#if s.run.derived}
            Prolog derived this statement from {count(s.run.clauses, 'clause')} and {count(s.run.premises, 'premise')} in {took}.
            {#if s.run.example !== undefined}The run used {s.run.example} as an example amount{s.run.computed?.length ? ' and calculated ' + s.run.computed.join(', ') : ''}.{/if}
          {:else}
            The run did not prove this statement{s.superseded === null ? '' : ', because a later law supersedes it'}.
          {/if}
        </dd>
      </div>
    </dl>
  </div>
  <p class="ace"><span>The knowledge base’s sentence</span><code>{s.ace}</code></p>
  <button class="link" onclick={close}>Close the evidence</button>
</div>
