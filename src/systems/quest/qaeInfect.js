// QAE-2: InfectPlayerWith.cs - `infect player as vampire|werewolf|wereboar`: the stage-one infection bundle
// (PlayerEffectManager.CreateVampirismDisease / CreateLycanthropyDisease, assigned SpecialInfection - the
// disease-resistance roll skipped), which the port's infection.js mints as the bite paths do (startInfection: level
// 2 or more, no racial override standing, not the same strain twice). Prostitutes And Lovers PROST005:310, Witch
// Curses WITCH000-002:89. A host that refreshes its sheet answers `hooks.infectPlayer(key)` with true; otherwise the
// entity is infected here, its day the character's own clock's.
import { ActionTemplate } from './actions.js';
import { INFECTION, startInfection } from '../infection.js';
import { MINUTES_PER_DAY } from '../gameDate.js';
import { firstMatch, playerOf } from './qaeCommon.js';

const INFECT = Object.freeze([
  /infect player as (?<vampire>vampire)/,
  /infect player as (?<werewolf>werewolf)/,
  /infect player as (?<wereboar>wereboar)/,
]);

export function infectPlayer(hooks, key) {
  if (hooks?.infectPlayer?.(key) === true) return;
  const e = playerOf(hooks);
  if (!e) return;
  const day = Math.floor((hooks?.ownMinutes?.() ?? 0) / MINUTES_PER_DAY);
  startInfection(e, key, { day, regionIndex: hooks?.world?.currentRegionIndex?.() ?? -1 });
}

export class InfectPlayerWith extends ActionTemplate {
  static typeName = 'InfectPlayerWith';
  get saveShape() { return [['vampire'], ['werewolf'], ['wereboar']]; }
  constructor(parentQuest) { super(parentQuest); this.vampire = false; this.werewolf = false; this.wereboar = false; }
  get pattern() { return INFECT[0]; }
  test(source) { return firstMatch(INFECT, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new InfectPlayerWith(parentQuest);
    a.vampire = m.groups?.vampire != null;
    a.werewolf = m.groups?.werewolf != null;
    a.wereboar = m.groups?.wereboar != null;
    return a;
  }
  update(_caller) {
    const hooks = this.parentQuest?.hooks;
    if (this.vampire) infectPlayer(hooks, INFECTION.Vampirism);
    else if (this.werewolf) infectPlayer(hooks, INFECTION.Werewolf);
    else if (this.wereboar) infectPlayer(hooks, INFECTION.Wereboar);
    this.setComplete();
  }
}

export const qaeInfectTemplates = () => [new InfectPlayerWith(null)];
