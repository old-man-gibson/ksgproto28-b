import type { PanelDef } from '../../ui/panel';
import SkillsPanel from './SkillsPanel.svelte';

// The skill tree and the attributes' training (the old Skills tab).
const panel: PanelDef = { systemId: 'skills', group: 'character', title: 'Skills', component: SkillsPanel, order: -9.9 };

export default panel;
