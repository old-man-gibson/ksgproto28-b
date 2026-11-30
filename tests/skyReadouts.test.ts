/**
 * The two sky readouts (UI port U8b), each against what the old build
 * showed: the header weather chip's card (`src/ui/WeatherCard.svelte`, the
 * old header chip's tooltip in `App.svelte`) and the Location panel's Sky
 * readout (`src/systems/weather/SkyReadout.svelte`), which the old desktop
 * did not have: its forecast was in the chip's card alone. Since U2 the
 * readout repeated that card at every width.
 *
 * The parts are rendered on the server with a weather view the test builds.
 * A media rule cannot be evaluated there, so the readout's width rule is read
 * from its style block.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { PROGNOSIS_TOOLTIP_AT, WEATHERSENSE_ID, worldSeedOf, type WeatherView } from '../src/systems/weather';
import SkyReadout from '../src/systems/weather/SkyReadout.svelte';
import WeatherCard from '../src/ui/WeatherCard.svelte';
import { makeGame, patch } from './helpers';

const text = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const SEED = worldSeedOf(1_754_000_000_000);

/** The weather view at the Foot of the Ascent with Weathersense at `level`. */
function weatherAt(level: number): WeatherView {
  const k = makeGame();
  patch(k, (s) => {
    s.skills.skills[WEATHERSENSE_ID] = { level, xp: 0 };
    s.world.spot = 'ascent_foot';
    s.weather.seed = SEED;
  });
  return k.view().systems.weather as WeatherView;
}

describe('the sky readouts each show what the old one showed', () => {
  it('the header chip’s card: the sky and its feel, the prognosis heading in the old words, the rows with the old rough mark', () => {
    const wx = weatherAt(PROGNOSIS_TOOLTIP_AT);
    expect(wx.chip).not.toBeNull();
    const card = text(render(WeatherCard, { props: { chip: wx.chip!, forecast: wx.forecast } }).body);
    expect(card).toContain(`${wx.chip!.kind} · feels ${wx.chip!.band}`);
    expect(card).toContain(`Prognosis — ${wx.forecast!.region}`);
    expect(card).not.toContain('Prognosis:');
    for (const row of wx.forecast!.rows) expect(card).toContain(row.label);
    const rough = wx.forecast!.rows.filter((r) => r.quality === 'rough').length;
    expect(card.split('(?)').length - 1).toBe(rough);
  });

  it('below level 5 the card has no prognosis heading; below level 1 the sky alone', () => {
    const three = weatherAt(3);
    expect(text(render(WeatherCard, { props: { chip: three.chip!, forecast: three.forecast } }).body)).not.toContain('Prognosis');
    const none = weatherAt(0);
    expect(none.forecast).toBeNull();
    const card = text(render(WeatherCard, { props: { chip: none.chip!, forecast: none.forecast } }).body);
    expect(card).toContain(`${none.chip!.kind} · feels ${none.chip!.band}`);
  });

  it('the header draws the chip’s card from that component', () => {
    expect(readFileSync('src/ui/Header.svelte', 'utf8')).toMatch(/\{#snippet tip\(\)\}\s*<WeatherCard \{chip\} \{forecast\} \/>/);
  });

  it('the Location panel’s Sky readout is not drawn wider than the phone, where the old desktop had none; the phone keeps it (U10)', () => {
    const source = readFileSync('src/systems/weather/SkyReadout.svelte', 'utf8');
    const style = source.slice(source.indexOf('<style>'));
    expect(style).toMatch(/@media \(min-width: 641px\) \{\s*\.card \{\s*display: none;\s*\}\s*\}/);
    // The phone layout is 640 px and narrower (docs/KERNEL.md section 11): there the card is drawn as before.
    expect(readFileSync('src/ui/App.svelte', 'utf8')).toContain('@media (max-width: 640px)');
    expect(render(SkyReadout, { props: { forecast: weatherAt(3).forecast } }).body).toContain('data-testid="sky-readout"');
  });
});
