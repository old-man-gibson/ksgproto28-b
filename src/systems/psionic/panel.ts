import type { PanelDef } from '../../ui/panel';
import type { PsionicView } from './index';
import PsionicPanel from './PsionicPanel.svelte';

// The psionic wheel of the Spellcrafting Table. The old table's tabs ran
// Arcane, Divine, Psionic: after Divine (-8.3), before Alchemy (-8.2). The
// old table showed the Psionic tab only once the shutter was lifted
// (`subsystemUnlocked(gs, 'psionics')`): listed only while the view says so.
const panel: PanelDef = {
  systemId: 'psionic',
  group: 'magic',
  title: 'Psionic',
  component: PsionicPanel,
  order: -8.25,
  shown: (view) => (view.psionic as PsionicView | undefined)?.unlocked === true,
};

export default panel;
