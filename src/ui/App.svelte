<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { OFFLINE_CAP_MS, TPS } from '../kernel';
  import clockSystem from '../systems/clock';
  import skills, { timeSenseAt } from '../systems/skills';
  import weather from '../systems/weather';
  import world from '../systems/world';
  import { overlays } from '../systems/overlays';
  import { panels } from '../systems/panels';
  import Box from './components/Box.svelte';
  import Button from './components/Button.svelte';
  import CombatStats from './CombatStats.svelte';
  import DebugPanel from './DebugPanel.svelte';
  import DevLog from './DevLog.svelte';
  import Figure from './components/Figure.svelte';
  import { MODE } from './env';
  import { msToTime } from './format';
  import { closeOffline, game, persists, setAsideBrokenSave, stepTicks, stepToLine, togglePause, viewOf } from './game.svelte';
  import Header from './Header.svelte';
  import GlyphText from './icons/GlyphText.svelte';
  import { transportKey } from './keys';
  import LogDrawer from './LogDrawer.svelte';
  import { logPlace } from './logPlace.svelte';
  import LogRail from './LogRail.svelte';
  import LogTicker from './LogTicker.svelte';
  import { navListShown, navSections, onlyPanels, pickPanel, sectionOf } from './nav';
  import NavBar from './NavBar.svelte';
  import OfflineSummary from './OfflineSummary.svelte';
  import { clearPanelRequest, fulfilPanelRequest, panelRequest } from './panelRequest.svelte';
  import Orrery from './Orrery.svelte';
  import { reveal } from './reveal';
  import { footerSaveLine, STORAGE_REFUSED_LINE } from './saveWords';
  import { readSky } from './sky';
  import Ticker from './Ticker.svelte';
  import SystemMenu from './SystemMenu.svelte';
  import { screenNow } from './tutorialScreen';
  import { targetPanel } from '../systems/tutorial';
  import Vitals from './Vitals.svelte';
  import Worn from './Worn.svelte';

  const DEV = import.meta.env.DEV;
  /** The debug tools are open (a dev build only; UI port U11). */
  let debugOpen = $state(false);

  /** The save line's clock: the time of day in the page's locale. */
  const clock = (at: number) => new Date(at).toLocaleTimeString();

  /**
   * The footer's save line at its widest (UI port U11): the lines with no
   * time, and the word with a two-digit hour in the morning and in the
   * evening. The line stands in a slot as wide as the widest, in tabular
   * figures, so a save at another time moves nothing after it.
   */
  const SAVE_WIDEST: readonly string[] = [
    'Not saving',
    'Not saved yet',
    ...[10, 22].map((hour) => footerSaveLine({ loadError: null, savedAt: new Date(2000, 0, 1, hour, 58, 58).getTime() }, persists, clock)),
  ];

  /** Ticks since the new game, as h:mm:ss. The old header showed it as "Game time". */
  function gameTime(tick: number): string {
    const seconds = Math.floor(tick / TPS);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  }

  /**
   * Floor 0 trims the screen to what the current step uses
   * (`systems/tutorial/focus.ts`, the old `tutorialScreen`): panels arrive as
   * the steps name them, the left rail with the first fight, the Combat
   * Stats box, the log's Fold and the Menu after the tutorial. Null outside
   * it. Each part reads a primitive derived from it, so a fight on floor 0
   * redraws nothing here unless the screen changed.
   */
  const screen = $derived(screenNow());
  const during = $derived(screen !== null);
  const target = $derived(screen?.target ?? null);
  const rail = $derived(!screen || screen.rail);
  /** The panels floor 0 lists, as one key, so the navigation is worked out again only when the list changes. */
  const listedKey = $derived(screen ? [...screen.panels].join(' ') : null);
  /** The log keeps its column on floor 0 (the old tutorial showed the log column and no Fold). */
  const folded = $derived(logPlace.folded && !during);

  // The navigation has two levels: a tab per section, and inside the open
  // section a tab per panel (nav.ts). `activeId` is the open panel; a section
  // remembers the last panel opened in it.
  let activeId = $state('');
  let lastIn = $state<Record<string, string>>({});
  const allSections = $derived(navSections(panels, game.view.systems));
  const sections = $derived(listedKey === null ? allSections : onlyPanels(allSections, new Set(listedKey.split(' '))));
  /** One panel is no choice: the section tabs and the panel chips are drawn with the second. */
  const listShown = $derived(navListShown(sections));
  /** Floor 0: the section tabs drawn; the rest keep their places. Null draws every tab. */
  const listedGroups = $derived(listedKey === null ? null : new Set(listShown ? sections.map((s) => s.group.id) : []));
  const active = $derived(pickPanel(sections, activeId));
  const section = $derived(sectionOf(sections, active));

  const sky = $derived.by(() => {
    const ticks = viewOf(clockSystem).totalTicks;
    return readSky(ticks, timeSenseAt(viewOf(skills).chronosense, ticks), viewOf(weather));
  });
  let orreryOpen = $state(false);
  let clockButton = $state<HTMLButtonElement | undefined>();

  function openSection(groupId: string) {
    const target = sections.find((s) => s.group.id === groupId);
    if (!target) return;
    const last = lastIn[groupId];
    activeId = target.panels.some((p) => p.systemId === last) ? last : target.panels[0].systemId;
  }

  function openPanel(groupId: string, systemId: string) {
    activeId = systemId;
    lastIn[groupId] = systemId;
  }

  // A panel asked for by another panel (the map card's bench buttons): now,
  // or when the walk under way ends at the spot asked for. A walk that ends
  // anywhere else drops it.
  $effect(() => {
    const want = panelRequest.panel;
    if (!want) return;
    const w = viewOf(world);
    if (panelRequest.at !== null) {
      if (w.travel) return;
      if (w.spot.id !== panelRequest.at) {
        untrack(clearPanelRequest);
        return;
      }
    }
    untrack(() => {
      const target = sections.find((s) => s.panels.some((p) => p.systemId === want));
      if (!target) {
        clearPanelRequest();
        return;
      }
      // The bench asked for goes to the panel first: the Kitchen reads it when it mounts.
      fulfilPanelRequest();
      openPanel(target.group.id, want);
    });
  });

  /**
   * When the step points somewhere new, open the panel it is drawn on and
   * bring the pointer (`.tutorial-target`) to the middle of the boxes that
   * scroll around it. On a change of target only, so a player who opens
   * another panel is not taken back until the next step (old App.svelte).
   * It opens a panel and scrolls; it never sends a command.
   */
  let pointed: string | null = null;
  $effect(() => {
    const now = target;
    if (now === pointed) return;
    pointed = now;
    if (!now) return;
    const want = targetPanel(now);
    untrack(() => {
      const home = want ? sections.find((s) => s.panels.some((p) => p.systemId === want)) : undefined;
      if (home && want) openPanel(home.group.id, want);
    });
    // After the panel is drawn and laid out (the map measures its width first).
    void tick().then(() =>
      requestAnimationFrame(() => {
        const el = document.querySelector('.tutorial-target');
        if (el) reveal(el);
      }),
    );
  });

  async function closeOrrery() {
    orreryOpen = false;
    await tick();
    clockButton?.focus();
  }


  const percent = $derived(game.catchUp ? Math.floor((game.catchUp.done / game.catchUp.total) * 100) : 0);

  /** The transport keys (`keys.ts`), on every screen and on floor 0. */
  function onKey(ev: KeyboardEvent): void {
    const action = transportKey(ev);
    if (!action) return;
    ev.preventDefault();
    if (action === 'pause') togglePause();
    else if (action === 'tick') stepTicks(1);
    else if (action === 'second') stepTicks(TPS);
    else stepToLine();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="stage" class:folded>
  <div class="area header">
    <Header {sky} open={orreryOpen} onclock={() => (orreryOpen = !orreryOpen)} bind:button={clockButton} />
  </div>

  <!-- Floor 0 with one panel: the navigation is laid out and not drawn (the old list waited for the second screen). -->
  <div class="area nav" class:waits={listedGroups !== null && listedGroups.size === 0} aria-hidden={listedGroups !== null && listedGroups.size === 0 ? 'true' : undefined}>
    <NavBar sections={allSections} listed={listedGroups} active={section?.group.id} onpick={openSection} />
  </div>

  <div class="area ticker">
    <Ticker />
  </div>

  <!-- Floor 0: the column is laid out from the start and its boxes arrive in
       place, Vitals and Worn with the first fight, Combat Stats at the end. -->
  <div class="area vitals">
    {#if rail}
      <div class="stack"><Vitals /></div>
      <div class="stack"><Worn /></div>
    {/if}
    {#if !during}
      <!-- Last: an open group that gains a row grows the column at its foot. -->
      <div class="stack"><CombatStats /></div>
    {/if}
  </div>

  <main class="area main">
    <!-- The banners over the panel, the panel, and the log drawer over its right side. The folded log row stays outside, uncovered. -->
    <div class="panelwrap">
      <!-- Above the panel's box, so they stay in view while only the panel scrolls (the old card stood above the tab body). -->
      <div class="banners">
        {#each overlays.filter((o) => o.place === 'banner') as overlay (overlay.systemId)}
          {@const Banner = overlay.component}
          <Banner />
        {/each}
      </div>
      <Box title={section?.group.label ?? ''} scroll data-testid="main">
        {#snippet bar()}
          {#if section && listShown}
            <div class="chips" role="group" aria-label="Panels of {section.group.label}">
              {#each section.panels as panel (panel.systemId)}
                <button
                  type="button"
                  class="chip"
                  aria-pressed={panel.systemId === active?.systemId}
                  data-testid="panel-{panel.systemId}"
                  onclick={() => openPanel(section.group.id, panel.systemId)}
                >
                  {panel.title}
                </button>
              {/each}
            </div>
          {/if}
        {/snippet}

        <div class="content">
          <!-- The old boot's log line where the browser refuses site data (saveWords.ts). The log is game state here. -->
          {#if !persists}
            <div class="notice danger" role="alert" data-testid="storage-refused"><GlyphText text={STORAGE_REFUSED_LINE} /></div>
          {/if}
          {#if game.loadError}
            <div class="notice danger" role="alert">
              <p><strong>The stored save could not be loaded.</strong> {game.loadError}</p>
              <p>
                A new game is running. It is not being saved, so the stored save is unchanged. Storage key:
                <code>{game.storageKey}</code>.
              </p>
              <Button onclick={setAsideBrokenSave}>Keep a backup of the stored save and save the new game</Button>
            </div>
          {:else if game.problem}
            <div class="notice warn" role="status">{game.problem}</div>
          {/if}
          <!-- Set aside by this button, or by an import or a reset over a save that would not load. -->
          {#if game.backupKey}
            <div class="notice" role="status">The old save text is kept in browser storage under "{game.backupKey}".</div>
          {/if}

          {#if active}
            {@const Panel = active.component}
            <Panel />
          {:else}
            <p>No system has a panel.</p>
          {/if}
        </div>
      </Box>
      {#if logPlace.drawer}
        <LogDrawer />
      {/if}
    </div>
    <!-- The folded log: shown while the player folded it, and on a window too narrow for the log column. -->
    <div class="logrow">
      <LogTicker />
    </div>
  </main>

  {#if !folded}
    <div class="area log">
      <LogRail fold={!during} />
    </div>
  {/if}

  <footer class:dev={DEV}>
    <span>Mode: {MODE}</span>
    <span class="saved"><Figure text={footerSaveLine(game, persists, clock)} widest={SAVE_WIDEST} align="start" testid="footer-saved" /></span>
    <span class="run">Run time <span class="num">{gameTime(game.view.tick)}</span></span>
    <span class="spacer"></span>
    {#if DEV}
      <!-- The debug tools (UI port U11): the old header's 🐞 button, here beside the Forge. -->
      <button type="button" class="link debug" aria-pressed={debugOpen} data-testid="debug-toggle" onclick={() => (debugOpen = !debugOpen)}>
        🐞 Debug
      </button>
      <a class="link" href="/forge/">Forge</a>
    {/if}
    <!-- The old Menu (Save, Export, Import, Reset, the theme), at the footer's right end; it waits for the end of floor 0. -->
    <SystemMenu waits={during} />
  </footer>

  {#if game.catchUp}
    <!-- The old "Catching up" window, with the rebuild's progress bar: the run is in a worker. -->
    <div class="catch-up" role="alertdialog" aria-label="Catching up" data-testid="catch-up">
      <div class="catch-up-box">
        <h2><GlyphText text="⏳ Catching up" /></h2>
        <p class="dim">
          You were away for {msToTime(game.catchUp.awayMs)}. Simulating
          {game.catchUp.awayMs > OFFLINE_CAP_MS ? `the first ${msToTime(OFFLINE_CAP_MS)}` : 'that time'}. This can take a
          while on a long-running save.
        </p>
        <p class="percent">Simulated: <span class="num">{percent}%</span></p>
        <progress max={game.catchUp.total} value={game.catchUp.done}></progress>
      </div>
    </div>
  {/if}

  {#if game.offline && !game.catchUp}
    <OfflineSummary summary={game.offline} onclose={closeOffline} />
  {/if}

  {#if orreryOpen}
    <Orrery {sky} onclose={closeOrrery} />
  {/if}

  {#each overlays.filter((o) => o.place === 'modal') as overlay (overlay.systemId)}
    {@const Modal = overlay.component}
    <Modal />
  {/each}

  {#if DEV}
    <DevLog />
    {#if debugOpen}
      <DebugPanel onclose={() => (debugOpen = false)} />
    {/if}
  {/if}
</div>

<style>
  /* Desktop: header, navigation and ticker across the top; the vitals, the
     open panel and the log under them; a status line at the bottom. The page
     does not scroll: the open panel scrolls inside its frame. Narrower than
     1280px the log goes; phone (640px and narrower): one column, navigation as
     a bar at the bottom. */
  .stage {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 20.5rem minmax(0, 1fr) 22.5rem;
    grid-template-rows: auto auto auto minmax(0, 1fr) auto;
    grid-template-areas:
      'header header header'
      'nav nav nav'
      'ticker ticker ticker'
      'vitals main log'
      'footer footer footer';
    gap: var(--space-2);
    height: 100vh;
    height: 100dvh;
    padding: var(--space-2);
    overflow: hidden;
  }

  .area {
    display: grid;
    min-width: 0;
    min-height: 0;
  }

  .header {
    grid-area: header;
  }

  .nav {
    grid-area: nav;
  }

  .nav.waits {
    visibility: hidden;
  }

  .ticker {
    grid-area: ticker;
  }

  /* The left column: the boxes keep their own height and the column scrolls if they do not fit. */
  .vitals {
    grid-area: vitals;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow-y: auto;
    /* Focus scrolls a control into view with room for its ring (docs/UI.md, U9b). */
    scroll-padding-block: var(--ring-reach);
  }

  .stack {
    display: grid;
    flex: none;
  }

  main {
    grid-area: main;
    grid-template-rows: minmax(0, 1fr);
  }

  .panelwrap {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
  }

  /* Empty while no banner shows: no height, no gap. */
  .banners {
    display: grid;
    min-width: 0;
  }

  .log {
    grid-area: log;
  }

  .logrow {
    display: none;
  }

  /* The log folded (a player choice, never per tick): the panel takes the
     log's column and the log is one row under it. */
  @media (min-width: 641px) {
    .stage.folded {
      grid-template-columns: 20.5rem minmax(0, 1fr);
      grid-template-areas:
        'header header'
        'nav nav'
        'ticker ticker'
        'vitals main'
        'footer footer';
    }

    .stage.folded main {
      grid-template-rows: minmax(0, 1fr) auto;
      gap: var(--space-2);
    }

    .stage.folded .logrow {
      display: grid;
    }
  }

  /* No log column: the folded row stands in for it. */
  @media (min-width: 641px) and (max-width: 1279px) {
    main {
      grid-template-rows: minmax(0, 1fr) auto;
      gap: var(--space-2);
    }

    .logrow {
      display: grid;
    }
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .chip {
    height: 1.25rem;
    padding: 0 var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text-dim);
    font-family: var(--font-ui);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .chip:hover {
    color: var(--color-text);
  }

  .chip[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  .chip:focus-visible,
  .link:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  footer {
    grid-area: footer;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-5);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* The dev log button sits in the bottom right corner of the page. */
  footer.dev {
    padding-right: 9rem;
  }

  /* The time of the last save and the run time change as the game runs: boxes of fixed width, so the footer does not
     move. The save line's slot is as wide as its widest line (SAVE_WIDEST, "Kept in memory" where the browser refuses
     site data), its figures of one width (UI port U11). */
  .saved {
    font-variant-numeric: tabular-nums;
  }

  .run .num {
    display: inline-block;
    min-width: 7ch;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .spacer {
    flex: 1;
  }

  .link {
    color: var(--color-accent);
  }

  /* The debug tools' switch (a dev build only, UI port U11): drawn as the Forge link, underlined while the tools are
     open; the same size either way, so the footer does not move. */
  button.debug {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    cursor: pointer;
  }

  button.debug[aria-pressed='true'] {
    text-decoration: underline;
  }

  .notice {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    overflow-wrap: anywhere;
  }

  .notice p {
    margin: 0 0 var(--space-2);
  }

  .notice.danger {
    border-color: var(--color-danger);
  }

  .notice.warn {
    border-color: var(--color-warn);
  }

  code {
    font-family: var(--font-mono);
  }

  .catch-up {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--color-overlay);
  }

  .catch-up-box {
    box-sizing: border-box;
    width: min(24rem, calc(100vw - 2 * var(--space-4)));
    padding: var(--space-4);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow);
  }

  .catch-up-box h2 {
    margin: 0 0 var(--space-2);
    font-family: var(--font-display);
    font-size: var(--text-lg);
  }

  .catch-up-box p {
    margin: 0 0 var(--space-2);
  }

  .catch-up-box .dim {
    color: var(--color-text-dim);
  }

  /* "100%" is the widest figure: the line does not move as it counts. */
  .percent .num {
    display: inline-block;
    min-width: 4ch;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  progress {
    width: 100%;
  }

  @media (max-width: 1279px) {
    .stage {
      grid-template-columns: 20.5rem minmax(0, 1fr);
      grid-template-areas:
        'header header'
        'nav nav'
        'ticker ticker'
        'vitals main'
        'footer footer';
    }

    .log {
      display: none;
    }
  }

  @media (max-width: 640px) {
    .stage {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(0, 1fr) auto auto;
      grid-template-areas:
        'header'
        'ticker'
        'main'
        'footer'
        'nav';
    }

    .vitals {
      display: none;
    }

    .chip {
      height: var(--tap);
    }
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .vitals:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
