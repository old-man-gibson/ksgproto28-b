/**
 * UI port U4, the leftover of U0: the defeat dialog said "Cause: the fight"
 * for every knockout. The old window (`DefeatModal.svelte`) printed the
 * ledger's cause as its own line, and only when the ledger had one. The
 * defeat dialog and the Combat panel's Last fight both render
 * `FightSummary.svelte`, the port of that window.
 */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { FightLedger } from '../src/systems/combat';
import FightSummary from '../src/systems/combat/FightSummary.svelte';

function ledger(over: Partial<FightLedger> = {}): FightLedger {
  return {
    outcome: 'knocked_out',
    ticks: 125,
    endedAt: 1000,
    spot: 'woods_edge',
    foes: [{ defId: 'forest_rat', name: 'Forest Rat', icon: '🐀', level: 2, count: 2 }],
    incoming: [
      { key: 'forest_rat', label: 'Forest Rat', icon: '🐀', amount: 30, hits: 4 },
      { key: 'cond:bleeding', label: 'Bleeding', icon: '🩸', amount: 10, hits: 12 },
    ],
    stopped: { absorbed: 5, parried: 0, riposted: 0, dodged: 3, parries: 0, dodges: 1 },
    healed: { idle: 2 },
    healRefused: 0,
    outgoing: { damage: 40, hits: 5, kills: 1 },
    afflictions: [],
    transcript: [{ text: 'The Forest Rat bites you for 8.' }],
    ...over,
  };
}

const html = (led: FightLedger) => render(FightSummary, { props: { ledger: led, onclose: () => {} } }).body;

describe('the fight summary window', () => {
  it('prints the cause as its own line when the ledger has one', () => {
    const body = html(ledger({ cause: 'Bled out from the wolf bite' }));
    expect(body).toContain('data-testid="fight-cause"');
    expect(body).toContain('Bled out from the wolf bite');
    expect(body).not.toContain('Cause:');
  });

  it('prints no cause line when the ledger has none', () => {
    const body = html(ledger());
    expect(body).not.toContain('fight-cause');
    expect(body).not.toContain('the fight</');
  });

  it('reads the ledger as the old window did: worst source first with its share, the foes with their count', () => {
    const body = html(ledger());
    expect(body).toContain('💫 You were knocked out');
    expect(body).toContain('Forest Rat ×2 (Lv 2)');
    expect(body).toContain('12.5s');
    expect(body).toMatch(/Most of it was <b>🐀 Forest Rat<\/b>: 30 of 40 \(75%\)/);
    expect(body).toContain('Nothing lingering.');
  });

  it('a won fight is titled as one', () => {
    expect(html(ledger({ outcome: 'won' }))).toContain('⚔️ Fight over');
  });
});
