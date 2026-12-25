<script lang="ts">
  // A stored capture, never a live frame: thirty live designs at once stall a busy machine.
  // Refresh = capture.mjs's 1280 px "start" + "large" images, as webp in shots/.
  let { shot, title, href }: { shot: string; title: string; href: string } = $props();
</script>

<a {href}><img src={new URL('./shots/' + shot + '.webp', import.meta.url).href} alt={title} width="1280" height="900" loading="lazy" /></a>

<style>
  img { display: block; width: 100%; height: auto; border: 1px solid var(--border); }
  a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
</style>
