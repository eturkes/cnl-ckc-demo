// Probe: Playwright's pinned full Chromium in new headless mode with GPU flags → GPU feature status.
import { chromium } from 'playwright';
const variants = {
  default: [],
  eglAngle: ['--use-angle=gl-egl', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  vulkan: ['--use-angle=vulkan', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  egl: ['--use-gl=egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
};
const pick = process.argv.slice(2);
for (const [name, args] of Object.entries(variants)) {
  if (pick.length && !pick.includes(name)) continue;
  try {
    const browser = await chromium.launch({ headless: true, channel: 'chromium', args });
    const cdp = await browser.newBrowserCDPSession();
    const info = await cdp.send('SystemInfo.getInfo');
    const aux = info.gpu.auxAttributes ?? {};
    const page = await browser.newPage();
    // rAF interval: does the headless frame source tick at a display rate?
    const ticks = await page.evaluate(() => new Promise((res) => { const t = []; const f = (ts) => { t.push(ts); if (t.length < 61) requestAnimationFrame(f); else res(t); }; requestAnimationFrame(f); }));
    const iv = ticks.slice(1).map((v, i) => v - ticks[i]).sort((a, b) => a - b);
    console.log(JSON.stringify({ name, version: browser.version(), fs: Object.fromEntries(['gpu_compositing','rasterization','2d_canvas','webgl'].map((k) => [k, info.gpu.featureStatus?.[k]])), dev: info.gpu.devices?.map((d) => [d.vendorString || d.vendorId, d.deviceString || d.deviceId, d.driverVendor]), gl: aux.glRenderer, angle: aux.glImplementationParts ?? aux.displayType, rafMedian: iv[30] }));
    await browser.close();
  } catch (e) { console.log(JSON.stringify({ name, error: String(e).slice(-1500) })); }
}
