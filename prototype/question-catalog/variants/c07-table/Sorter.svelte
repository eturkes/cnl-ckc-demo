<script lang="ts">
  // 0 = original order. Absolute value = one-based column, sign = direction.
  let {columns, original, sort = $bindable(0)}: {
    columns: string[]; original: string; sort: number;
  } = $props();
  const direction = (column:number) => sort === column ? 'ascending' : sort === -column ? 'descending' : undefined;
</script>

<thead>
  <tr class="column-heads">
    {#each columns as label, i}
      {@const key = i+1}
      <th scope="col" aria-sort={direction(key)}>
        <span class="phone-heading">{label}</span>
        <button onclick={() => sort = sort === key ? -key : sort === -key ? 0 : key}>
          {label}<span class="arrows" aria-hidden="true"></span>
        </button>
      </th>
    {/each}
  </tr>
  <tr class="phone-sort">
    <th colspan={columns.length}>
      <label>Sort by
        <select value={Math.abs(sort)} onchange={event => sort = Number(event.currentTarget.value)}>
          <option value={0}>{original}</option>
          {#each columns as label, i}<option value={i+1}>{label}</option>{/each}
        </select>
      </label>
      {#if sort !== 0}
        <button aria-label={sort>0 ? 'Sort descending' : 'Sort ascending'} onclick={() => sort = -sort}>
          {sort>0 ? '↑' : '↓'}
        </button>
      {/if}
    </th>
  </tr>
</thead>
