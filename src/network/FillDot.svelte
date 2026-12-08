<script lang="ts">
  // A concept's class fill as a dot. The token arrives as data and the rules below name every
  // token the palette declares, so no asset value ever reaches a style.
  interface Props {
    fill: string;
  }
  let { fill }: Props = $props();
</script>

<span class="dot" data-fill={fill} aria-hidden="true"></span>

<style>
  .dot {
    display: inline-block;
    flex: none;
    width: 0.62rem;
    height: 0.62rem;
    border-radius: 50%;
    background: var(--concept-other);
  }

  .dot[data-fill='--concept-condition'] {
    background: var(--concept-condition);
  }

  .dot[data-fill='--concept-opioid'] {
    background: var(--concept-opioid);
  }

  .dot[data-fill='--concept-nonopioid'] {
    background: var(--concept-nonopioid);
  }

  .dot[data-fill='--concept-substance'] {
    background: var(--concept-substance);
  }

  .dot[data-fill='--concept-weighing'] {
    background: var(--concept-weighing);
  }

  .dot[data-fill='--concept-safeguard'] {
    background: var(--concept-safeguard);
  }

  .dot[data-fill='--concept-care'] {
    background: var(--concept-care);
  }
</style>
