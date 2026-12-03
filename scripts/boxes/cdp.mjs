/**
 * Headless Edge through the DevTools protocol, for the box-sampling harness (`run.mjs`, `docs/BOXES.md`).
 *
 * One browser with one page at 1,440 x 900, a profile of its own in the system's temp folder (deleted at the end), so
 * the harness never reads or writes the storage of a browser a person uses. Needs Node 22 or later (the global
 * WebSocket and fetch). Any Chromium browser takes the same switches (`--edge` names its program).
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Windows: end every process whose command line holds the profile's path (a browser process Browser.close left). */
function endByProfile(profile) {
  const path = profile.replace(/'/g, "''");
  spawnSync(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${path}') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`],
    { stdio: 'ignore' },
  );
}

export const WIDTH = 1440;
export const HEIGHT = 900;

/** In-page helper: a short path of tag names, test ids and classes, for a press that found another element on top. */
export const DESCRIBE = `const describe = (e) => { if (!e) return 'nothing'; const path = []; for (let n = e; n && n !== document.body && path.length < 6; n = n.parentElement) { const cls = (n.className?.baseVal ?? n.className ?? '') + ''; path.unshift(n.tagName.toLowerCase() + (n.dataset?.testid ? '[' + n.dataset.testid + ']' : '') + (cls ? '.' + cls.trim().split(/\\s+/).slice(0, 2).join('.') : '')); } return path.join('>'); };`;

/**
 * Start the browser and connect to its page. `log` takes one line of the run's log.
 * The returned object: `send` (a protocol call), `ev` (an expression's value in the page), `until`, `pressAt`,
 * `press`, `pressSel`, `key`, `errors` (the page's exceptions and console errors) and `stop`.
 */
export async function launch({ edge, port, log }) {
  const profile = mkdtempSync(join(tmpdir(), 'ksgb-boxes-'));
  // Site data allowed. Edge on Windows writes "block" into a fresh profile's cookie setting about 10 s after start (a
  // downloaded configuration) unless background networking, component updates and sync are off: the second page
  // loaded would then have no localStorage.
  mkdirSync(join(profile, 'Default'), { recursive: true });
  writeFileSync(join(profile, 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 1 } } }));
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    // The sampler compares boxes; a drawn scrollbar that comes and goes would move them. A box that scrolls keeps
    // `scrollbar-gutter: stable` (docs/UI.md, still boxes), which this switch cannot show.
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    'about:blank',
  ];
  const proc = spawn(edge, args, { stdio: 'ignore' });
  let spawnError = null;
  proc.on('error', (e) => (spawnError = e));

  let ws = null;
  let stopped = false;
  /** Close the browser, end what is left of it, delete the profile. */
  async function stop() {
    if (stopped) return;
    stopped = true;
    try {
      ws?.close();
    } catch {
      // Closed already.
    }
    // Browser.close ends every process of the browser. The program started (`proc`) is not one of them on Windows:
    // Edge's msedge.exe starts the browser process and exits, so ChildProcess.kill() and `taskkill /T` reach nothing.
    try {
      const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      await new Promise((done) => {
        const b = new WebSocket(webSocketDebuggerUrl);
        b.onopen = () => b.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
        b.onclose = done;
        b.onerror = done;
        setTimeout(done, 5000);
      });
    } catch {
      // The browser is not listening: it never started, or it ended.
    }
    for (let i = 0; i < 50; i++) {
      try {
        await fetch(`http://127.0.0.1:${port}/json/version`);
        await sleep(200);
      } catch {
        break;
      }
    }
    if (process.platform === 'win32') endByProfile(profile);
    else proc.kill();
    for (let i = 0; i < 20; i++) {
      try {
        rmSync(profile, { recursive: true, force: true });
        return;
      } catch {
        await sleep(500);
      }
    }
    log(`NOTE the browser profile ${profile} could not be deleted`);
  }

  let page = null;
  for (let i = 0; i < 300 && !spawnError && !page; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = targets.find((t) => t.type === 'page') ?? null;
    } catch {
      // Not listening yet.
    }
    if (!page) await sleep(200);
  }
  if (!page) {
    await stop();
    throw new Error(spawnError ? `cannot start ${edge}: ${spawnError.message}` : `no page on DevTools port ${port} after 60 s`);
  }

  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = () => rej(new Error('the DevTools socket did not open'));
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails);
      log(`PAGE EXCEPTION ${JSON.stringify(msg.params.exceptionDetails).slice(0, 600)}`);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
      errors.push(msg.params);
      log(`PAGE ${msg.params.type} ${JSON.stringify(msg.params.args.map((a) => a.value ?? a.description)).slice(0, 600)}`);
    }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.rej(new Error(msg.error.message));
      else p.res(msg.result);
    }
  };
  const send = (method, params = {}) => {
    const n = ++id;
    ws.send(JSON.stringify({ id: n, method, params }));
    return new Promise((res, rej) => pending.set(n, { res, rej }));
  };
  /** An expression's value in the page (promises awaited); a thrown exception throws here. */
  async function ev(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.text}: ${JSON.stringify(r.exceptionDetails.exception?.description ?? '')}`);
    return r.result.value;
  }
  /** Ask `expression` every 100 ms until it is truthy (true) or `ms` pass (false). A throw counts as false. */
  async function until(expression, ms = 30000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try {
        if (await ev(expression)) return true;
      } catch {
        // The page is between documents.
      }
      await sleep(100);
    }
    return false;
  }
  /** A left click at a viewport point, then 250 ms. */
  async function pressAt(x, y) {
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await sleep(250);
  }
  /** A click at the element's centre; throws when it is missing or another element is on top there. */
  async function press(selector) {
    const c = await ev(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const h = document.elementFromPoint(x, y); return [x, y, !!h && (h === e || e.contains(h))]; })()`);
    if (!c) throw new Error('no ' + selector);
    if (!c[2]) throw new Error('not on top: ' + selector);
    await pressAt(c[0], c[1]);
  }
  /**
   * A click at the element's centre, checked on top first; the element scrolled to the view's centre unless
   * `scroll` is false. `closest` takes the element's nearest ancestor that matches it instead (a button around a
   * marked span). The result: 'pressed', 'no <selector>' or 'covered by <path>' ('covered by nothing at x,y in
   * w x h': the centre outside the view).
   *
   * Not on top, it scrolls and measures again 150 ms later, up to five tries, and logs a `RETRY` line. U11b's
   * full run had five map-row presses fail in 510 windows, each after the Ascent panel's Show in map; one,
   * measured on a rerun, was 775 px above the view right after its scroll (docs/BOXES.md section 6).
   */
  async function pressSel(selector, { scroll = true, closest = null } = {}) {
    const find = closest ? `document.querySelector(${JSON.stringify(selector)})?.closest(${JSON.stringify(closest)})` : `document.querySelector(${JSON.stringify(selector)})`;
    const measure = `(() => { ${DESCRIBE} const e = ${find}; if (!e || e.disabled || !e.getClientRects().length) return null; ${scroll ? "e.scrollIntoView({ block: 'center' });" : ''} const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const h = document.elementFromPoint(x, y); return { x, y, top: !!h && (h === e || e.contains(h)), hit: h ? describe(h) : 'nothing at ' + Math.round(x) + ',' + Math.round(y) + ' in ' + innerWidth + ' x ' + innerHeight }; })()`;
    let at = await ev(measure);
    for (let tries = 1; at && !at.top && tries < 5; tries++) {
      log(`  RETRY ${selector}: covered by ${at.hit}`);
      await sleep(150);
      at = await ev(measure);
    }
    if (!at) return 'no ' + selector;
    if (!at.top) return 'covered by ' + at.hit;
    await pressAt(at.x, at.y);
    return 'pressed';
  }
  /** A key press and release. */
  async function key(name, code = name, keyCode = 0) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: keyCode });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  return { send, ev, until, pressAt, press, pressSel, key, errors, stop };
}
