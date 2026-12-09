// MB-L4b phase 3 - the motor hook: EnemyMotorEnhancement over the port's foe. The law is motorSpells.js /
// motorGates.js; this driver keeps the classified book and the heal clock per foe, draws from the stream the host
// hands it, and answers ACTS - a spell to cast, a hostility to drop, allies to alert - that the host lands through
// its own cast executor (castEnemySpell), its ai and its pool. DFU's own TakeAction / caster run as they do; this
// runs beside them in the order the IL keeps (Surrenders before, the four TryCasts after).
import { muFeature, tune } from './muTunables.js';
import { classifySpells, canCastRangedSpell, canCastTouchSpell, spellViewOf } from './motorSpells.js';
import { surrenders, takeActionCasts, fallingSpell, freeActionSpell, alertAllies, tryCastRefused, FALLING_CHECK_EVERY_FRAMES } from './motorGates.js';
import { MOBILE_TEAMS } from '../../enemy/enemyTargets.js';

/** The port's team words to MobileTeams numbers (PlayerEnemy 0, PlayerAlly 1, ...). */
export const teamNumberOf = (team) => { const i = MOBILE_TEAMS.indexOf(team); return i < 0 ? 0 : i; };

export class MuMotor {
  /** `spells` = the entity's port records; `next` = the host's draw. */
  constructor(spells, next, { insideDungeon = false } = {}) {
    this.next = next;
    this.nextHealCheck = 0;
    this.classify(spells, insideDungeon);
  }
  /** ClassifySpells, at Start and whenever the book changes. */
  classify(spells, insideDungeon) {
    this.book = classifySpells(this.next, (spells ?? []).map((s) => spellViewOf(s)), { insideDungeon });
    return this.book;
  }
  /** CanCastRangedSpell as the motor's callback: the selected record or null. `view` per motorSpells.js. */
  canCastRangedSpell(view, read = tune) {
    if (!muFeature('Motor', read)) return undefined;
    return canCastRangedSpell(this.next, this.book, view)?.ref ?? null;
  }
  canCastTouchSpell(view, read = tune) {
    if (!muFeature('Motor', read)) return undefined;
    return canCastTouchSpell(this.next, this.book, view)?.ref ?? null;
  }
  /** Update: the falling / free-action casts on their frame, and the ally alert on its. Answers { cast, alert }. [IL_2708] */
  update(v, friends, read = tune) {
    if (!muFeature('Motor', read) || v.paused) return { cast: null, alert: [] };
    let cast = null;
    if (v.frameCount % FALLING_CHECK_EVERY_FRAMES === 0) {
      const refused = tryCastRefused(true, v);
      const fall = fallingSpell(this.book, v);
      if (fall && !refused) cast = fall.ref;
      const free = freeActionSpell(this.next, this.book, v);
      if (free && !refused && !cast) cast = free.ref;
    }
    return { cast, alert: alertAllies(v, friends) };
  }
  /** TakeAction's surrender half, before DFU's own. Answers { surrendered, hostile, escape } with the escape's record. */
  surrenders(v, read = tune) {
    if (!muFeature('Motor', read)) return { surrendered: false, hostile: null, escape: null };
    const s = surrenders(this.next, this.book, v);
    const escape = s.escape && !tryCastRefused(true, v) ? s.escape.ref : null;
    return { ...s, escape };
  }
  /** TakeAction's tail after DFU's own: the first cast of prep, light, heal, levitate. Answers the record or null. */
  takeAction(v, read = tune) {
    if (!muFeature('Motor', read)) return null;
    const r = takeActionCasts(this.next, this.book, { ...v, nextHealCheck: this.nextHealCheck, castRefused: tryCastRefused(true, v) });
    this.nextHealCheck = r.nextHealCheck;
    return r.cast?.ref ?? null;
  }
}
