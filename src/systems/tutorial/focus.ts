/**
 * What the screen shows while floor 0's tutorial runs: what the step points
 * at, which panels the navigation lists, and when the left rail and the gold
 * arrive. Port of the old `ui/lib/tutorialFocus.ts` (old docs/TUTORIAL.md
 * section 5; UI port U8).
 *
 * Presentation only. Every answer is read off the current step, which is
 * read off the world, so nothing here is stored and a reload lands on the
 * same screen. Hiding a panel or a box changes what is drawn, never what the
 * game allows: the roads, fights and commands underneath are the same.
 *
 * Pure: the caller passes the step and three facts from the published views
 * (the world view's spot and activity, the combat view's `inFight`). The
 * index re-exports it; it reads the step list from the content file, so it
 * does not import the index back.
 */
import stepsData from './content/tutorial_steps.json';

/** The steps in order, with the spot each is done at (`tutorial_steps.json`, the index's `TUTORIAL_STEP_LIST`). */
const TUTORIAL_STEP_LIST = stepsData as readonly { id: string; spot: string }[];

/** What a step points at. `activity` is an activity id at the step's own spot. */
type Pointer = 'choice' | { spot: string } | { exit: string } | { activity: string };

interface StepScreen {
  point: Pointer;
  /**
   * Panels (their system ids) this step adds to the navigation. Panels stay
   * once added; the Location panel is always there.
   */
  panels?: readonly string[];
  /** The left rail (the pools, the level, the attributes) from this step on. */
  rail?: boolean;
  /** The gold in the header from this step on. */
  gold?: boolean;
}

/** The panel the Location screen of the old build became: the map, the activities, the place. */
export const LOCATION_PANEL = 'world';
/** The panel the old Combat screen became: the battle stage. */
export const COMBAT_PANEL = 'combat';

/**
 * The panels of the old Equipment screen: the gear (Equipment), the pack and
 * the materials (Inventory) and the provisions (Provisions). The step that
 * names the Equipment tab says items and materials go there; in the rebuild
 * the pack and the materials are in the Inventory panel (UI port U5).
 */
export const EQUIPMENT_PANELS = ['items', 'materials', 'consumables'] as const;

/**
 * One entry per step id in the step list. A panel is added by the step whose
 * text first names it; the rail arrives with the first fight, the gold with
 * the first kill.
 */
const SCREENS: Record<string, StepScreen> = {
  arm: { point: 'choice' },
  stance: { point: 'choice' },
  cellblock: { point: { spot: 'f0_cellblock' } },
  fight: { point: { activity: 'hunt' }, panels: [COMBAT_PANEL], rail: true },
  field: { point: { spot: 'f0_field' }, panels: EQUIPMENT_PANELS, gold: true },
  spell: { point: 'choice' },
  cast: { point: { activity: 'hunt' } },
  gate: { point: { spot: 'f0_gate' } },
  leave: { point: { exit: 'ascent_foot' } },
};

/** The step ids SCREENS covers, for the test that keeps it in step with the content. */
export const SCREEN_STEP_IDS = Object.keys(SCREENS);

export interface TutorialScreen {
  stepId: string;
  /**
   * What the step points at, as a key the components compare against:
   * `choice` (the card's own control), `spot:<id>` (a map pin), `exit:<id>`
   * (a map exit label), `activity:<id>` (an activity button), `stage` (the
   * fight on the Combat panel). Null when the step points at nothing.
   */
  target: string | null;
  /** The panels the navigation lists, by system id. */
  panels: ReadonlySet<string>;
  /** The left rail: the Vitals and the Worn boxes. The Combat Stats box waits for the end. */
  rail: boolean;
  /** The gold in the header. */
  gold: boolean;
}

/** What the focus reads besides the step: the spot underfoot, the activity under way, an open fight. */
export interface FocusFacts {
  spot: string;
  activity: string | null;
  inFight: boolean;
}

function targetOf(facts: FocusFacts, point: Pointer, stepSpot: string): string {
  if (point === 'choice') return 'choice';
  if ('spot' in point) return `spot:${point.spot}`;
  if ('exit' in point) return `exit:${point.exit}`;
  // Standing elsewhere: the button is not on screen, so point at the place.
  if (facts.spot !== stepSpot) return `spot:${stepSpot}`;
  // Once the hunt is chosen the step is about the fight, between swings and
  // between fights alike, so the pointer does not flicker back to the button.
  if (facts.inFight || facts.activity === point.activity) return 'stage';
  return `activity:${point.activity}`;
}

/** The screen for a step (the tutorial view's `step.id`); null for no step, which is the tutorial over. */
export function tutorialScreen(stepId: string | null, facts: FocusFacts): TutorialScreen | null {
  const step = stepId === null ? undefined : TUTORIAL_STEP_LIST.find((s) => s.id === stepId);
  if (!step) return null;
  const panels = new Set<string>([LOCATION_PANEL]);
  let rail = false;
  let gold = false;
  for (const s of TUTORIAL_STEP_LIST) {
    const screen = SCREENS[s.id];
    for (const p of screen?.panels ?? []) panels.add(p);
    rail ||= !!screen?.rail;
    gold ||= !!screen?.gold;
    if (s === step) break;
  }
  const screen = SCREENS[step.id];
  return {
    stepId: step.id,
    target: screen ? targetOf(facts, screen.point, step.spot) : null,
    panels,
    rail,
    gold,
  };
}

/** The panel a target is drawn on (its system id); null for the card's own control, which stands above every panel. */
export function targetPanel(target: string): string | null {
  if (target === 'stage') return COMBAT_PANEL;
  if (target === 'choice') return null;
  return LOCATION_PANEL;
}
