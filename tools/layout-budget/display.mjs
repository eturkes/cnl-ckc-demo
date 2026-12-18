// The own-screen probe's display read (`.agent/contracts/scr.md` `## Display verification`): which screen a headed
// Chrome window sits on, read without the page's emulation, whether it is the one a run names, and how many
// screen-sharing viewers are attached. The readers are pure; `readScreens` + `readViewers` run on macOS alone.
import { execFileSync } from 'node:child_process';

/**
 * @typedef {{ id: number, name: string, builtin: boolean, x: number, y: number, width: number, height: number,
 *   scale: number, fps: number }} Screen
 */

// AppKit through JXA: every online screen in `NSScreen.screens` order (the menu-bar screen first, its origin 0,0).
const JXA = [
  "ObjC.import('AppKit'); ObjC.import('CoreGraphics');",
  'var out = []; var ss = $.NSScreen.screens;',
  'for (var i = 0; i < ss.count; i++) { var s = ss.objectAtIndex(i);',
  "var id = ObjC.unwrap(s.deviceDescription.objectForKey('NSScreenNumber')); var f = s.frame;",
  'out.push({ id: Number(id), name: ObjC.unwrap(s.localizedName), builtin: Boolean($.CGDisplayIsBuiltin(id)),',
  'x: f.origin.x, y: f.origin.y, width: f.size.width, height: f.size.height, scale: s.backingScaleFactor,',
  'fps: s.maximumFramesPerSecond }); }',
  'JSON.stringify(out);',
].join(' ');

/**
 * @param {string} text the JXA read's JSON
 * @returns {Screen[]}
 */
export const parseScreens = (text) => {
  const raw = /** @type {unknown} */ (JSON.parse(text));
  if (!Array.isArray(raw)) throw new Error('display: the screen read is no list');
  return raw.map((/** @type {Record<string, unknown>} */ s, i) => {
    const screen = {
      id: Number(s['id']),
      name: typeof s['name'] === 'string' ? s['name'] : '',
      builtin: s['builtin'] === true,
      x: Number(s['x']),
      y: Number(s['y']),
      width: Number(s['width']),
      height: Number(s['height']),
      scale: Number(s['scale']),
      fps: Number(s['fps']),
    };
    for (const [k, v] of Object.entries(screen))
      if (typeof v === 'number' && !Number.isFinite(v))
        throw new Error(`display: screen ${String(i)} has no number ${k}`);
    return screen;
  });
};

/**
 * The screen holding a window's centre. Chrome's window bounds run from the menu-bar screen's top-left, y down; AppKit's
 * frames from its bottom-left, y up — so a centre at Chrome y sits at AppKit y = that screen's height − y.
 *
 * @param {readonly Screen[]} screens
 * @param {{ left: number, top: number, width: number, height: number }} bounds
 * @returns {Screen | null}
 */
export const windowScreen = (screens, bounds) => {
  const primary = screens[0];
  if (primary === undefined) return null;
  const x = bounds.left + bounds.width / 2;
  const y = primary.height - (bounds.top + bounds.height / 2);
  return (
    screens.find((s) => x >= s.x && x < s.x + s.width && y >= s.y && y < s.y + s.height) ?? null
  );
};

/** @param {Screen} s */
const named = (s) => `screen ${String(s.id)} "${s.name}" ${String(s.width)} × ${String(s.height)}`;

/**
 * Why a window's screen is not the one a run names, or null: `builtin` = the built-in panel at 60 Hz; `virtual` = a
 * 60 Hz screen with no built-in panel online (the lid closed).
 *
 * @param {'builtin' | 'virtual'} expected
 * @param {readonly Screen[]} screens
 * @param {Screen | null} screen
 * @returns {string | null}
 */
export const displayFault = (expected, screens, screen) => {
  if (screen === null) return 'the window lies on no online screen';
  if (screen.fps !== 60)
    return `the window's ${named(screen)} runs at ${String(screen.fps)} fps, not 60`;
  if (expected === 'builtin')
    return screen.builtin ? null : `the window is on ${named(screen)}, not the built-in panel`;
  const panel = screens.find((s) => s.builtin);
  return panel === undefined ? null : `the built-in panel is online (${named(panel)})`;
};

/**
 * Established TCP connections whose local port is the screen-sharing port, from `netstat -an -p tcp`: a count alone,
 * never the peers.
 *
 * @param {string} text
 */
export const viewerCount = (text) =>
  text
    .split('\n')
    .map((line) => line.trim().split(/\s+/u))
    .filter((cols) => cols.at(-1) === 'ESTABLISHED' && (cols[3] ?? '').endsWith('.5900')).length;

/** @returns {Screen[]} */
export const readScreens = () =>
  parseScreens(
    execFileSync('osascript', ['-l', 'JavaScript', '-e', JXA], {
      encoding: 'utf8',
      timeout: 10_000,
    }),
  );

export const readViewers = () =>
  viewerCount(execFileSync('netstat', ['-an', '-p', 'tcp'], { encoding: 'utf8', timeout: 10_000 }));
