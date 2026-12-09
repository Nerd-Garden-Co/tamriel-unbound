// the IL's tails as one HOST [ThePenwickPapersMod::CheckForActivationAction, ::CheckMouseButtonOneShotActions,
// ::StartOneShotMouseAction; ListPickerWindow::OnPush, ::ParentPanel_OnMouseClick; FPSHandWave::DoHandWave, ::OnGUI;
// EncumbranceDetails::CreateEncumbranceText, ::CreateEntry, ::CalculateFontMetrics; Utility::IsShowingHandAnimation,
// ::HasFreeHand, ::IsPlayerThreatened, ::CanSeePlayer]: the mod's frame dispatching an activation down its chain and
// swallowing the vanilla one, the one-shot mouse modes with their three-frame fall-back, a list picker's click beside
// the list, the hand's wave across the screen, the pack's weight text, the free hand and the threat. `deps`: now(),
// player() {sheathed, flipHorizontal, weaponType, spellAnim, weaponAttacking, bootAnim, hookAnim, hasReadySpell,
// cursorActive, mode, openSlots, shieldInHand, relaxFreeHand, gold, items, sdfFont, position}, settings() {enhancedInfo,
// herbalism, trapping, lockpickGame, mouse3Mode, mouse4Mode}, ray(reach) -> null | {distance, hasEntity, isMinion},
// dispatch(name, hit) -> handled, text(id), textWidth(s), blocked(from, to, radius) -> the sphere cast meets something.
import { PENWICK_TUNABLES as T } from '../../systems/penwick/penwickTunables.js';
import { encumbrance } from '../../systems/penwick/advancement.js';

const f = Math.fround;
export const ACTIVATE_ACTION = 30;
export const CANCEL_BINDING = 25;
export const MOUSE3 = 326;
export const MOUSE4 = 327;
/** FPSWeapon.WeaponType the wave reads as flipped the other way. */
export const FLIPPED_WEAPON_TYPE = 14;
export const FREE_HAND_SLOTS = Object.freeze([21, 19]);
export const ENCUMBRANCE_TEXT_IDS = Object.freeze([10, 11, 12, 13, 14]);
/** The weight line's kinds in the IL's order against the text ids. */
export const ENCUMBRANCE_ORDER = Object.freeze(['weapons', 'armor', 'ingredients', 'other', 'gold']);

/** C#'s {0:F} on a single: two decimals, the half rounded away from zero. */
export function fixed2(x) {
  const v = f(x);
  const n = Math.floor(Math.abs(v) * 100 + 0.5);
  const s = `${Math.trunc(n / 100)}.${String(n % 100).padStart(2, '0')}`;
  return v < 0 && n > 0 ? `-${s}` : s;
}

export function createTailsHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { swallowActions: false, storedMode: 0, modeSwitchCountdown: 0, hand: { enabled: false, rightToLeft: false, location: 0 }, picker: null, fontMetrics: null };

  /** [::StartOneShotMouseAction]: the setting 1..4 names a mode; the current one just activates. */
  function oneShot(setting) {
    const mode = setting - 1;
    if (mode < 0 || mode > 3) return null;
    const p = deps.player();
    if (mode !== p.mode) {
      st.storedMode = p.mode;
      st.modeSwitchCountdown = T['penwick.activate.modeSwitchCountdown'];
      emit({ act: 'changeMode', mode, explicit: false });
    }
    emit({ act: 'addAction', action: ACTIVATE_ACTION });
    return mode;
  }

  /** [::CheckMouseButtonOneShotActions]: the countdown, then the two mouse buttons. */
  function oneShots(input) {
    if (st.modeSwitchCountdown > 0) {
      st.modeSwitchCountdown -= 1;
      if (st.modeSwitchCountdown === 1) emit({ act: 'changeMode', mode: st.storedMode, explicit: false });
    }
    const s = deps.settings();
    if (input.mouse3Up) return oneShot(s.mouse3Mode);
    if (input.mouse4Up) return oneShot(s.mouse4Mode);
    return null;
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::CheckForActivationAction]: the frame's activation. input: {actionComplete, actionStarted, mouse3Up, mouse4Up}. */
    frame(input) {
      const oneShotMode = oneShots(input);
      if (st.swallowActions) {
        if (input.actionComplete) {
          st.swallowActions = false;
          emit({ act: 'setClickDelay', delay: T['penwick.activate.clickDelay'] });
        }
        return { why: 'swallowing', oneShotMode, handled: null };
      }
      if (!input.actionStarted) return { why: 'idle', oneShotMode, handled: null };
      const p = deps.player();
      if (p.hasReadySpell) return { why: 'spell', oneShotMode, handled: null };
      if (p.cursorActive) return { why: 'cursor', oneShotMode, handled: null };
      const hit = deps.ray(T['penwick.activate.rayReach']);
      if (!hit) return { why: 'nothing', oneShotMode, handled: null };
      const s = deps.settings();
      const mode = p.mode;
      let handled = null;
      const tryOne = (name) => { if (handled) return; if (deps.dispatch(name, hit)) { handled = name; emit({ act: 'dispatch', name }); } };
      if (s.enhancedInfo && mode === 2) tryOne('info');
      if (s.herbalism && mode === 1) tryOne('remedy');
      if (s.trapping && mode === 0) tryOne('trap');
      tryOne('trick');
      if (mode === 1) tryOne('hook');
      if (hit.hasEntity && hit.isMinion) tryOne('minion');
      if (s.lockpickGame && mode === 0) tryOne('lockpick');
      if (handled) st.swallowActions = true;
      return { why: handled ? null : 'unhandled', oneShotMode, handled };
    },
    /** [ListPickerWindow::OnPush]: the picker shown now. */
    pickerShown() { st.picker = { presentationTime: deps.now() }; },
    /** [ListPickerWindow::OnPop]: the picker gone; the swallowing ends with it [::StopSwallowingActions]. */
    pickerClosed() { st.picker = null; st.swallowActions = false; },
    /** [::ParentPanel_OnMouseClick]: a click beside the list. */
    pickerClick({ overList, cancelKeyHeld, isTop }) {
      if (!st.picker) return 'none';
      if (overList) return 'overList';
      if (f(deps.now() - st.picker.presentationTime) < f(T['penwick.picker.minTimePresented'])) return 'tooSoon';
      if (cancelKeyHeld) return 'cancelHeld';
      if (!isTop) return 'notTop';
      emit({ act: 'cancelWindow' });
      return 'cancel';
    },
    /** [Utility::IsShowingHandAnimation]. */
    showingHandAnimation() {
      const p = deps.player();
      return !!(p.spellAnim || p.weaponAttacking || p.bootAnim || p.hookAnim || st.hand.enabled);
    },
    /** [FPSHandWave::DoHandWave] (both): the wave begins unless a hand is busy; the side by the weapon's flip. */
    handWave(rightToLeft) {
      if (this.showingHandAnimation()) return false;
      let side = rightToLeft;
      if (side === undefined) {
        const p = deps.player();
        side = p.sheathed ? true : (p.flipHorizontal !== (p.weaponType === FLIPPED_WEAPON_TYPE));
      }
      st.hand = { enabled: true, rightToLeft: side, location: 0 };
      emit({ act: 'handWaveStart', rightToLeft: side });
      return true;
    },
    /** [FPSHandWave::OnGUI]: the hand's place this frame; screen {x, y, width, height}, tex {width, height}. */
    handFrame(dt, screen, tex, scaleX, scaleY, offsetHeightForLargeHUD) {
      const h = st.hand;
      if (!h.enabled) return null;
      if (h.location >= 1) { h.enabled = false; emit({ act: 'handWaveEnd' }); return null; }
      // the mod's fields are singles: every input rounds before the arithmetic, as the Rust twin's `as f32` does
      const w = f(f(scaleX) * f(tex.width));
      const ht = f(f(scaleY) * f(tex.height));
      h.location = Math.min(Math.max(f(h.location + f(f(dt) * T['penwick.handWave.speed'])), 0), 1);
      const slide = f(f(h.location * f(screen.width)) / 2);
      let x = f(f(screen.x) - f(w / 2));
      x = h.rightToLeft ? f(x + f(f(screen.width) - slide)) : f(x + slide);
      const y = f(f(f(f(screen.y) + f(screen.height)) - ht) - f(offsetHeightForLargeHUD));
      const r = { rect: [x, y, w, ht], texCoords: h.rightToLeft ? [1, 0, -1, 1] : [0, 0, 1, 1] };
      emit({ act: 'drawHand', ...r });
      return r;
    },
    /** [Utility::HasFreeHand]. */
    hasFreeHand() {
      const p = deps.player();
      if (p.sheathed) return true;
      for (const slot of FREE_HAND_SLOTS) if (p.openSlots.includes(slot)) return true;
      if (p.relaxFreeHand && !p.shieldInHand) return true;
      return false;
    },
    /** [Utility::IsPlayerThreatened]: nearby [{position, hasSenses, hasMotor, targetIsPlayer, team, hostile, distance}]. */
    threatened(nearby) {
      const p = deps.player();
      for (const e of nearby) {
        if (e.distance > T['penwick.threat.nearby']) continue;
        if (!e.hasSenses || !e.hasMotor) continue;
        if (!e.targetIsPlayer || e.team === 1 || !e.hostile) continue;
        // [::CanSeePlayer]: the sphere cast from the foe to the player meets nothing
        if (deps.blocked(e.position, p.position, T['penwick.threat.castRadius'])) continue;
        return true;
      }
      return false;
    },
    /** [EncumbranceDetails::CreateEncumbranceText]: the five lines, each padded to the widest label. */
    encumbranceText() {
      const p = deps.player();
      const w = encumbrance(p.gold, p.items);
      if (!st.fontMetrics) {
        const widths = ENCUMBRANCE_TEXT_IDS.map((id) => deps.textWidth(deps.text(id)));
        st.fontMetrics = { maxTextWidth: Math.max(...widths), spaceWidth: deps.textWidth(' ') };
      }
      const m = st.fontMetrics;
      const lines = ENCUMBRANCE_TEXT_IDS.map((id, k) => {
        const label = deps.text(id);
        let width = deps.textWidth(label);
        let s = label;
        while (width < m.maxTextWidth) { width += m.spaceWidth; s += ' '; }
        s += ' ';
        const kg = w[ENCUMBRANCE_ORDER[k]];
        if (kg >= 0) s += fixed2(kg);
        if (p.sdfFont) s += '  kg';
        return s;
      });
      emit({ act: 'encumbrance', lines });
      return lines;
    },
  };
}
