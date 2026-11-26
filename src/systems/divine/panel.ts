import type { PanelDef } from '../../ui/panel';
import DivinePanel from './DivinePanel.svelte';

const panel: PanelDef = { systemId: 'divine', group: 'magic', title: 'Divine', component: DivinePanel, order: -8.3 };

export default panel;
