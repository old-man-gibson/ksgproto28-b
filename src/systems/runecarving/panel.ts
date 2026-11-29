import type { PanelDef } from '../../ui/panel';
import type { RunecarvingView } from './index';
import RunesPanel from './RunesPanel.svelte';

// The Rune Table. After the Anvil (-8.05) and the Chromosome panel (-8.02),
// before Equipment (-8). The old room left the Rune Table out while the
// runecarving shutter was shut (old `visibleBenches`): listed only while the
// view says it is open (UI port U7b).
const panel: PanelDef = {
  systemId: 'runecarving',
  group: 'craft',
  title: 'Runes',
  component: RunesPanel,
  order: -8.01,
  shown: (view) => (view.runecarving as RunecarvingView | undefined)?.unlocked === true,
};

export default panel;
