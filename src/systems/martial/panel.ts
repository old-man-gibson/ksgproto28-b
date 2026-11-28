import type { PanelDef } from '../../ui/panel';
import MartialPanel from './MartialPanel.svelte';

// The martial panel holds the teachers' lessons at the player's spot. The
// stance, the position planner and the loadouts stand on the Combat panel,
// the techniques under their skills in the Skills panel, as in the old build
// (UI port U6).
const panel: PanelDef = { systemId: 'martial', group: 'combat', title: 'Martial', component: MartialPanel, order: -8.5 };

export default panel;
