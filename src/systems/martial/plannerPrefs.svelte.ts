/**
 * The position planner's page state: whether it is unfolded and which weapon
 * groups it filters by. The old `ui.plannerOpen` and `ui.plannerFamilies`:
 * kept while the page lives, not saved (a view, never equipment). Folded
 * when the page opens, as the old.
 */
export const plannerPrefs = $state({ open: false, families: [] as string[] });
