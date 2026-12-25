<script lang="ts">
  let { name }: { name: string } = $props();
</script>

<svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  {#if name === 'acute-pain'}
    <path d="m18 3-12 15h9l-1 11 12-16h-9zM7 5l2 3m-6 3 3 1m17 12 2 3m1-7 3 1"/>
  {:else if name === 'chronic-pain'}
    <rect x="4" y="6" width="24" height="22" rx="3"/><path d="M10 3v6m12-6v6M4 13h24M10 18h2m4 0h2m4 0h1m-13 5h2m4 0h2"/>
  {:else if name === 'deciding'}
    <path d="M16 4v23m-6 1h12M4 9l12-2 12 2M3 19l5-10 5 10a5 5 0 0 1-10 0h10m6 0 5-10 5 10a5 5 0 0 1-10 0h10"/>
  {:else if name === 'talking'}
    <path d="M8 19H4V5h19v14h-9l-6 5zM27 12h2v12h-4v5l-6-5h-3M9 10h9m-9 4h5"/>
  {:else if name === 'starting'}
    <path d="M5 18 18 5a6.4 6.4 0 0 1 9 9L14 27a6.4 6.4 0 0 1-9-9ZM11 12l9 9M7 22l3-3"/>
  {:else if name === 'duration-follow-up'}
    <circle cx="16" cy="16" r="12"/><path d="M16 8v9l6 3"/>
  {:else if name === 'tapering'}
    <path d="M4 5v22h24M5 9h7v5h7v5h7m-3-3 3 3-3 3"/>
  {:else if name === 'safety'}
    <path d="M16 3Q20 7 27 7v7q0 9-11 15Q5 23 5 14V7q7 0 11-4ZM10 16l4 4 8-9"/>
  {:else if name === 'particular-patients'}
    <circle cx="12" cy="10" r="5"/><path d="M3 27v-2a9 8 0 0 1 18 0v2M21 6a5 5 0 0 1 0 9m2 3q6 2 6 9"/>
  {:else if name === 'oud'}
    <path d="M16 15C9 11 8 8 9 6Q11 2 16 6q5-4 7 0c1 2 0 5-7 9ZM3 20l7-3 7 3a2 2 0 0 1-1 4l-5-1m7-2 8-4q4-1 3 3l-12 8q-2 1-5 0l-9-3"/>
  {:else if name === 'access'}
    <path d="M4 28h24M7 28V4h17v24M7 4l12 4v20L7 25m8-9v2"/>
  {:else if name === 'about-guideline'}
    <path d="M16 8Q11 4 3 6v19q8-2 13 2 5-4 13-2V6q-8-2-13 2v19M8 12h3m-3 5h3m10-5h3m-3 5h3"/>
  {:else if name === 'filter'}
    <circle cx="13" cy="13" r="9" stroke-width="3"/><path d="m20 20 8 8" stroke-width="3"/>
  {:else if name === 'evidence'}
    <path d="M6 4h14l6 6v18H6zM19 4v7h7M11 16h10m-10 5h7" stroke-width="2.5"/>
  {/if}
</svg>
