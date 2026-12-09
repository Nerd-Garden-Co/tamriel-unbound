// @ts-check
// REGION BOSSES B3: THE BOSS BAR, REUSED - the gate's readout (ui/gate/gateBossBar.js drawGateBossBar: one node, updated
// never rebuilt, in every skin) given a region boss's model, the serpent's way (ui/serpentBar.js): its title over its
// epithet line, the one phase mark at the half, the ward through the turn, the mechanic winding up named in its colour
// with its line filling to the landing (MOVE when it is laid on my feet), the drink's cast bar in the callout, the stun,
// the enrage chip in the Wrath's slot (counting down, then the step it stands at, pulsing in its last minute), the adds
// standing and the wave in the host's slot, the fighters in the ring. Pure: the link's state and the clock in, the
// gate bar's model out.
import { RB_ATTACK_BY_ID, RB_ATTACKS } from '../../net/regionBoss/rbMechanics.js';
import { rbTelegraphAt } from '../../net/regionBoss/rbStrike.js';
import { RB_PHASE_AT, RB_ENRAGE_MS, rbEnrageOf, rbRegionName } from '../../net/regionBoss/rbLaw.js';
import { RB_ADD_KIND } from '../../net/regionBoss/rbWaves.js';
import { countdownText } from '../../net/gate/gateLaw.js';
import { RB_TELEGRAPH_COLORS } from '../../render/regionBoss/rbTelegraph.js';
import { LOW_HEALTH } from '../../world/gate/gateBoss.js';
import { t } from '../../systems/textManager.js';

/** The bar's own colours (css): the ring's gold, the stun's pale, the drink's green. */
export const RB_RING_CSS = '#c8a23a';
export const RB_STUN_CSS = '#fff2a6';
/** The enrage chip shows this close to the enrage (the Wrath's own warn), and pulses in its last minute. */
export const RB_ENRAGE_WARN_MS = 120_000;
export const RB_ENRAGE_NEAR_MS = 60_000;
/** After its fall the bar holds a moment, then fades (the gate's spans). */
export const RB_FELL_HOLD_MS = 1200;
export const RB_FELL_FADE_MS = 500;
const css = (c) => `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;

/** The words. */
export const RB_BAR_TEXT = Object.freeze({
  kind: (slot, region) => (slot === 'b' ? t('rboss.bar.lord', 'Terror of {region} - Lord', { region: rbRegionName(region) }) : t('rboss.bar.beast', 'Terror of {region} - Beast', { region: rbRegionName(region) })),
  fighters: (n) => (n === 1 ? t('rboss.bar.fighters.one', '1 in the ring') : t('rboss.bar.fighters.many', '{n} in the ring', { n })),
  enrageIn: (left) => t('rboss.bar.enrageIn', 'Enrage in {left}', { left }),
  enraged: (n, pct) => t('rboss.bar.enraged', 'Enraged x{n} - blows x{pct}', { n, pct }),
  host: (n, wave) => t('rboss.bar.host', 'Wave {wave} - {n} standing', { wave, n }),
  casters: (n) => t('rboss.bar.casters', '{n} casters shield its drink', { n }),
  drinking: (secs) => t('rboss.bar.drinking', 'Draught of Mending - break it! {secs}s', { secs }),
  stunned: (secs) => t('rboss.bar.stunned', 'Stunned - {secs}s', { secs }),
  fallen: () => t('rboss.bar.fallen', 'Slain'),
  reset: (n) => t('rboss.bar.reset', 'Reset {n}', { n }),
});

/**
 * The gate bar's model for a region boss's fight (`s` scenes/regionBoss/rbLink.js RbState), or null.
 * @param {any} s @param {number} now the relay's clock @param {{aimed?: string|null}} [o] `aimed` the name of the blow still to land on my feet
 */
export function rbBarModel(s, now, { aimed = null } = {}) {
  if (!s || s.g === null) return null;
  const frac = s.fell ? 0 : s.max > 0 ? Math.max(0, Math.min(1, s.hp / s.max)) : 1;
  const atk = s.atk, A = atk ? RB_ATTACK_BY_ID[atk.a] : null;
  const tel = A ? rbTelegraphAt(atk, s.phase, now, s.enr) : null;
  let callout = null;
  if (!s.fell && now < (s.stunUntil ?? 0)) callout = { text: RB_BAR_TEXT.stunned(Math.ceil((s.stunUntil - now) / 1000)), color: RB_STUN_CSS, t: null, dagon: false, move: false };
  else if (!s.fell && A === RB_ATTACKS.drink && tel && now < atk.at) {
    const casters = s.ads.filter((a) => a.k === RB_ADD_KIND.caster && a.h > 0).length;
    callout = { text: casters ? RB_BAR_TEXT.casters(casters) : RB_BAR_TEXT.drinking(Math.ceil((atk.at - now) / 1000)), color: css(RB_TELEGRAPH_COLORS.drink), t: tel.t, dagon: false, move: false };
  } else if (!s.fell && A && tel && !tel.over) callout = { text: A.name, color: css(RB_TELEGRAPH_COLORS[A.key] ?? RB_TELEGRAPH_COLORS.heavy), t: now < atk.at ? tel.t : 1, dagon: A === RB_ATTACKS.sig || A === RB_ATTACKS.buster, move: !!aimed && aimed === A.name };
  const toEnrage = Number.isFinite(s.enrageAt) && s.enrageAt > 0 ? s.enrageAt - now : RB_ENRAGE_MS;
  const E = rbEnrageOf(s.enr);
  const since = s.fell ? Math.max(0, now - (Number.isFinite(s.fell.at) ? s.fell.at : now)) : 0;
  const alpha = s.fell ? Math.max(0, Math.min(1, 1 - (since - RB_FELL_HOLD_MS) / RB_FELL_FADE_MS)) : 1;
  const standing = s.ads.filter((a) => a.h > 0).length;
  return {
    theme: 'brass', ringCss: RB_RING_CSS, fallenText: RB_BAR_TEXT.fallen(),
    name: s.title ?? '', title: RB_BAR_TEXT.kind(s.s, s.g), epithet: '', epithetColor: null, marksView: null, trials: '',
    frac, marks: [...RB_PHASE_AT], phase: s.phase, spent: RB_PHASE_AT.map((_, i) => s.phase > i + 1),
    warded: !s.fell && now < s.shieldUntil, fallen: !!s.fell, callout,
    wrath: s.fell ? null : s.enr > 0 ? RB_BAR_TEXT.enraged(s.enr, E.pct) : toEnrage <= RB_ENRAGE_WARN_MS ? RB_BAR_TEXT.enrageIn(countdownText(toEnrage)) : null,
    wrathNear: !s.fell && (s.enr > 0 || toEnrage <= RB_ENRAGE_NEAR_MS),
    fighters: s.fighters | 0, fightersLine: RB_BAR_TEXT.fighters(s.fighters | 0),
    host: !s.fell && standing > 0 ? RB_BAR_TEXT.host(standing, s.waves) : null, hostNear: false,
    reckonIn: !s.fell && s.resets > 0 ? RB_BAR_TEXT.reset(s.resets) : null,
    alpha: Math.round(alpha * 20) / 20, now, low: !s.fell && frac > 0 && frac < LOW_HEALTH,
  };
}
