// A shared save carries progress, not a replacement for the receiver's quest script.
// Every field is immutable unless explicitly listed below. New actions therefore fail closed.
const finite = (v) => Number.isFinite(v);
const count = (v) => Number.isSafeInteger(v) && v >= 0;
const bool = (v) => typeof v === 'boolean';
const location = (v) => Number.isInteger(v) && v >= 0 && v <= 0xffff;
// QV1 shape: SPELLS.STD's three effect records of a `cast X spell do` - the sender's live world read them at parse
// (actions.js CastSpellDo createNew), the receiver's headless parse holds null and can only take the sender's; small
// integers throughout, at most the record's three
const classicEffects = (v) => Array.isArray(v) && v.length <= 3
  && v.every((e) => e && typeof e === 'object' && !Array.isArray(e) && Object.keys(e).length <= 16 && Object.values(e).every(Number.isSafeInteger));
const progress = {
  DailyFrom: { guardAnchor: (v) => v === null || finite(v), guardAway: bool },
  PlaySound: { lastTimePlayed: finite },
  PcAt: { textShown: bool },
  DroppedItemAtPlace: { textShown: bool },
  CreateFoe: {
    lastSpawnTime: finite, spawnCounter: count,
    msgMessageID: (v, own) => v === own || v === -1,
  },
  WhenPcEntersExits: { currentLocationType: location, previousLocationType: location },
  RunQuest: { questStarted: bool, questUId: (v) => v === null || count(v) },
  CastSpellDo: { classicEffects: (v, own) => (own === null ? v === null || classicEffects(v) : same(v, own)) },
};

/** QV1 size: the progress fields an action of this type may carry - the only actionSpecific the slim envelope sends. */
export const shareProgressKeys = (type) => Object.keys(progress[type] ?? {});

// Save fields may be absent rather than undefined after JSON transport. Key order is irrelevant.
const canonical = (value) => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
const same = (a, b) => canonical(a) === canonical(b);

/** Validate definitions against the local parse, allowing only bounded runtime progress. */
export function sharedActionMatches(own, incoming) {
  if (!incoming || incoming.type !== own.type || !bool(incoming.isComplete)
    || incoming.isTriggerCondition !== own.isTriggerCondition
    || incoming.isAlwaysOnTriggerCondition !== own.isAlwaysOnTriggerCondition) return false;
  const expected = own.actionSpecific, got = incoming.actionSpecific;
  if (expected == null) return got == null;
  if (!got || typeof got !== 'object' || Array.isArray(got)) return false;
  if (Object.keys(got).some((k) => !Object.hasOwn(expected, k))) return false;
  for (const [key, value] of Object.entries(expected)) {
    const received = got[key];
    if (same(value, received)) continue;
    // These two actions normalize a script argument once executed; accept only that exact result.
    if (own.type === 'StartQuest' && key === 'questName' && value === '' && expected.questIndex1 > 0
      && received === `S${String(expected.questIndex1).padStart(7, '0')}`) continue;
    if (own.type === 'WorldUpdate' && key === 'variant' && value === '-' && received === '') continue;
    const validate = progress[own.type]?.[key];
    if (!validate || !validate(received, value)) return false;
  }
  return true;
}

/** Copy the checked progress over locally authored action definitions and diagnostic source. */
export function takeLocalActions(local, data) {
  const ref = local.getSaveData();
  return { ...data, tasks: data.tasks.map((task, i) => ({ ...task, actions: task.actions.map((action, j) => {
    const own = ref.tasks[i].actions[j];
    const specific = own.actionSpecific == null ? null : { ...own.actionSpecific };
    if (specific) for (const key of Object.keys(progress[own.type] ?? {})) {
      if (Object.hasOwn(action.actionSpecific, key)) specific[key] = action.actionSpecific[key];
    }
    return { ...own, isComplete: action.isComplete, actionSpecific: specific };
  }) })) };
}
