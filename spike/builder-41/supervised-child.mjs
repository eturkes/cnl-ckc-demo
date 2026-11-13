const mode = process.argv[3] ?? 'normal';
if (mode === 'never-ending-layout') { for (;;) {} }
if (mode === 'held-timer') setInterval(() => {}, 1000);
await import('./layout.mjs');
