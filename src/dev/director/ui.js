// Play windows open through the host's own makers (never a second construction site), so the dump is the player's window.
// The studio's overlay (cinematic bars, a title card) is DOM over the canvas and dev only.

import { fail } from './errors.js';

/** The letterbox the bars cut when a call names none. */
export const BARS_RATIO = 2.39;

export function createUi(ctx) {
  const h = ctx.host;
  const doc = ctx.win?.document;
  const needWorld = (what) => { if (h.kind !== 'world') fail('E_HOST', `${what} is the world host's`, { fix: 'session.load world' }); };
  const overlay = () => {
    let el = doc.getElementById('director-overlay');
    if (!el) { el = doc.createElement('div'); el.id = 'director-overlay'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:39;overflow:hidden'; doc.body.append(el); }
    return el;
  };
  let titleFrames = 0;
  ctx.clock.onFoot(() => { if (titleFrames > 0 && --titleFrames === 0) doc?.getElementById('director-title')?.remove(); });
  const open = async (name) => {
    needWorld('ui.window');
    const tt = h.townTalk;
    if (name === 'inventory') { const w = h.makeInventoryWindow(); if (w) tt.showOverlay(w); return !!w; }
    if (name === 'spellbook') { const w = h.makeSpellbookWindow(); if (w) tt.showOverlay(w); return !!w; }
    if (name === 'charsheet') { h.openPauseFlow((w) => tt.showOverlay(w), { at: 'stats', ...h.pauseDoorHooks() }); return true; }
    if (name === 'rest') { h.toggleRest(); return true; }
    if (name === 'death') { tt.showOverlay(new h.DeathScreen({ eyeHeight: h.player.eye[1] - h.player.pos[1], capsuleHeight: h.player.height, onReset: () => {}, rises: () => false })); return true; }
    if (name === 'levelup') {
      const [{ mountEnhancedLevelUp }, { viewOnlyScreen }] = await Promise.all([import('../../ui/enhanced/enhancedLevelUp.js'), import('../../ui/levelUp/levelUpView.js')]);
      const host = doc.createElement('div');
      host.id = 'enhanced-levelup';
      host.style.cssText = 'position:fixed;inset:0;z-index:14;background:transparent;overflow:hidden';
      doc.body.append(host);
      mountEnhancedLevelUp(host, { screen: viewOnlyScreen(h.playerEntity), entity: h.playerEntity, onExit: () => host.remove() });
      return true;
    }
    if (name === 'journal') { h.openPauseFlow((w) => tt.showOverlay(w), { at: 'quests', ...h.pauseDoorHooks() }); return true; }
    if (name === 'tracker') { const { drawQuestTracker } = await import('../../ui/quest/questTracker.js'); const v = h.questTracker.views[0] ?? null; if (v && !h.questTracker.isPinned(v.id)) h.questTracker.toggle(v.id); drawQuestTracker({ hidden: false }); return !!h.questTracker.frame(); }
    return false;
  };
  const model = async (name) => {
    needWorld('ui.model');
    const e = h.playerEntity;
    if (name === 'inventory') {
      const [inv, ac, eq, lr, tc] = await Promise.all([import('../../ui/enhanced/enhancedInventory.js'), import('../../ui/armourCard.js'), import('../../systems/equip.js'), import('../../systems/loot/lootRarity.js'), import('../../ui/temperatureCard.js')]);
      const items = e.items ?? [];
      const deps = { entity: e, items: () => items };
      const line = (it) => {
        const l = inv.itemLine(it, e);
        return { key: `i${items.indexOf(it)}`, name: l.name, weight: l.weight, condition: l.condition, word: l.word, material: l.material, damage: l.damage, armour: l.armour, hands: l.hands,
          survival: l.survival, recipe: l.recipe, stack: l.stack, equipped: l.equipped, lit: l.lit, broken: l.broken, image: l.image ? [l.image.archive, l.image.record] : null,
          wear_pct: inv.wearPct(it), enchanted: Array.isArray(it.enchantments) && it.enchantments.length > 0,
          doll: { group: it.group, template: it.templateIndex, material: it.material ?? null, variant: it.variant ?? 0, dye: it.dye ?? null, slot: it.equipSlot ?? -1 } };
      };
      const pm = inv.packModel(deps), worn = inv.equippedModel(e), rm = inv.remoteModel(deps, {});
      const armour = ac.dollArmour(e);
      const felt = tc.packTemperature(e);
      const dollArt = !!doc.querySelector('#enhanced-inventory .wornmap-doll.hasart');
      return { name: e.name ?? '', felt: felt ? { side: String(felt.side), level: String(felt.level), text: String(felt.text) } : null, doll_art: dollArt, tabs: pm.tabs.map((t) => ({ tab: t.tab, label: t.label, items: t.items.map(line) })),
        identity: { race: e.race ?? 'Breton', female: e.gender === 'female', face_index: e.faceIndex ?? 0 },
        worn: worn.rows.map((r) => ({ slot: r.slot, label: r.label, item: r.item ? line(r.item) : null, part: eq.bodyPartForSlot(r.slot) })),
        gold: pm.gold, encumbrance: [pm.encumbrance.now, pm.encumbrance.max], count: pm.count,
        remote: { kind: rm.kind, title: rm.title ?? null, items: rm.items.map(line), weight: rm.weight, capacity: rm.capacity ?? null, pile: [] },
        armour_total: ac.tenth(ac.overallArmour(armour)), armour, has_cart: false, has_horse: false, mount: null, cart: null,
        loot_rarity_on: lr.lootRarityOn(), bag_door: false, purse: pm.gold, cards: [] };
    }
    if (name === 'charsheet') {
      const [{ sheetModel }, { SKILL_NAMES }] = await Promise.all([import('../../ui/enhanced/enhancedCharSheet.js'), import('../../systems/skills.js')]);
      const m = sheetModel(e), hk = h.pauseDoorHooks(), reps = e.sGroupReputations ?? [];
      return { name: m.name, race: m.race, career: m.career, level: m.level, gold: m.gold, health: m.health, magicka: m.magicka, fatigue: m.fatigue, encumbrance: m.encumbrance,
        attributes: m.attributes, specials: m.specials, groups: m.groups,
        skills: SKILL_NAMES.map((n, id) => ({ id, name: n, value: m.skill(id), base: m.skillBase(id), text: m.skillText(id), mastered: !!m.master?.isMastered?.(id) })),
        mentor: m.mentor ?? null, arena: m.arena ?? null,
        master: m.master ? { on: !!m.master.on, switchable: !!m.master.switchable, blocked: m.master.blocked ?? null, candidates: m.master.candidates?.length ?? 0, path_choices: m.master.pathChoices?.length ?? 0,
          groups: (m.master.groups ?? []).map((g) => ({ group: g.group, label: g.label, used: g.used ?? 0, max: g.max ?? 0, skills: g.skills.map((s) => ({ id: s.id, name: s.name, value: s.value, mastered: s.mastered, candidate: s.candidate, why: s.why ?? null })) })) } : null,
        hand_to_hand: [m.handToHandDamage.min, m.handToHandDamage.max],
        reputations: ['Commoners', 'Merchants', 'Scholars', 'Nobility', 'Underworld'].map((n, i) => ({ name: n, rep: reps[i] ?? 0 })),
        dress: null, law: [], guilds: [], effects: [], boons: [], doors: ['pack', 'spellbook', 'chronicle', ...(hk.arenaJoined?.() ? ['arena'] : [])],
        ascend: true, firmament: typeof hk.openFirmament === 'function' };
    }
    if (name === 'spellbook') {
      const [{ bookModel }, { hotbarMode }] = await Promise.all([import('../../ui/enhanced/enhancedSpellbook.js'), import('../../ui/enhanced/enhancedHotbar.js')]);
      const rows = bookModel(e.spells ?? [], (sp) => h.calculateCastCost(sp, e).sp);
      return { rows: rows.map((r) => ({ name: r.name, cost: r.cost, undeletable: r.undeletable ?? null, effects: r.effects, target: r.frame.target ?? null, element: r.frame.element ?? null, icon: r.spell?.icon ?? 0, no_icon: !!r.spell?.noIcon, index: r.i })),
        magicka: Number.isFinite(e.magicka) ? e.magicka : null, hotbar_mode: hotbarMode(), quickslot: null, hotbar_slots: rows.map(() => -1), icon_count: 69 };
    }
    if (name === 'levelup') {
      const lv = await import('../../ui/levelUp/levelUpView.js');
      const m = lv.levelUpModel(e, lv.viewOnlyScreen(e));
      return { lane: m.lane, crown: { name: m.crown.name, race: m.crown.race, career: m.crown.career, lane: m.crown.lane, view_only: !!m.crown.viewOnly, from: m.crown.from, to: m.crown.to },
        progress: m.progress, pool: m.pool, pool_label: m.poolLabel,
        rows: m.rows.map((r) => ({ key: r.key, label: r.label, base: r.base, value: r.value, delta: r.delta, live: r.live, capped: !!r.capped, cost: r.cost, can_raise: !!r.canRaise, can_lower: !!r.canLower })),
        focus: m.focus, can_ascend: !!m.canAscend, refusal: m.refusal ?? null, cornered: m.cornered ?? null, ribbon: m.ribbon, vitals: m.vitals, ribbon_at: 0 };
    }
    if (name === 'journal') {
      const [{ questRail, shelvedRail, questTitleOf }, { entryTarget, targetWords }, { followOn, trackerOn }] = await Promise.all([import('../../ui/quest/questRail.js'), import('../../ui/quest/questLens.js'), import('../../ui/quest/questTracker.js')]);
      const hk = h.pauseDoorHooks();
      const log = hk.questLog?.() ?? { active: [], finished: [] };
      const { active, finished, hidden } = questRail(log);
      const clean = hk.journalClean?.() ?? null;
      const where = { canFindPlace: hk.canFindPlace, currentLocationName: hk.currentLocationName };
      const said = (m) => targetWords(entryTarget(m, where));
      const row = (q, shelved) => ({ key: q.key, id: q.id == null ? null : String(q.id), title: questTitleOf(q.name), main: !!q.main, clockSeconds: q.clockSeconds, entries: q.entries,
        entry_where: q.written.map((w, i) => (i === q.written.length - 1 ? null : (() => { const s = said(w.message); return s && s.find ? s : null; })())), where: said(q.written.at(-1)?.message), shelved, lines: [], success: null, when: null,
        can_abandon: !!clean?.canAbandon?.(q.id), can_restart: !!clean?.canRestart?.(q.id) });
      const filed = (q) => ({ key: q.key, id: null, title: questTitleOf(q.name), main: false, clockSeconds: null, entries: [], entry_where: [], where: null, shelved: false, lines: q.lines, success: q.success, when: q.when, can_abandon: false, can_restart: false });
      return { wired: true, active: active.map((q) => row(q, false)), hidden: hidden.map((q) => row(q, false)), shelved: shelvedRail(log).map((q) => row(q, true)), finished: finished.map(filed),
        clean: !!clean, follow_on: followOn(), tracker_on: trackerOn(), pinned: h.questTracker.pinned, hud_quest: followOn() ? (h.questTracker.tracked()?.id ?? null) : null, has_map: typeof hk.showQuestPlace === 'function', shelf_said: null };
    }
    if (name === 'tracker') return h.questTracker.frame();
    if (name === 'death') return { hint: 'ENTER end   F11 load', online: false, rises: false, last_save: true, ironman: false, gold_loss: 0, gold_loss_line: '', respawn_in: null, wild: [], wild_claim: false, fade: 1 };
    return null;
  };
  const close = () => {
    needWorld('ui.close');
    const tt = h.townTalk;
    for (let n = 0; n < 16 && tt.overlayActive; n++) { const ov = tt.overlay; if (ov instanceof h.DeathScreen) { ov.restoreView?.(); tt.closeOverlay(ov); } else tt.closeOverlay?.(); }
    doc.getElementById('enhanced-levelup')?.remove();
    return !tt.overlayActive;
  };
  return {
    commands: {
      'ui.hud': ({ on }) => { h.hudHeld = !on; return { hud: !h.hudHeld }; },
      'ui.window': async ({ name }) => ({ opened: await open(name) }),
      'ui.model': ({ name }) => model(name),
      'ui.close': () => ({ closed: close() }),
      'ui.bars': ({ on, ratio }) => {
        const el = overlay();
        el.querySelectorAll('.director-bar').forEach((b) => b.remove());
        if (on) {
          const c = h.canvas, r = c.clientWidth / (c.clientHeight || 1), cut = Math.max(0, (1 - r / ratio) / 2) * 100;
          for (const side of ['top', 'bottom']) { const b = doc.createElement('div'); b.className = 'director-bar'; b.style.cssText = `position:absolute;left:0;right:0;${side}:0;height:${cut}%;background:#000`; el.append(b); }
        }
        return { ok: true };
      },
      'ui.title': ({ text, sub, frames }) => {
        doc.getElementById('director-title')?.remove();
        if (text) {
          const t = doc.createElement('div');
          t.id = 'director-title';
          t.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f2e8c8;text-shadow:0 2px 8px #000;font-family:Georgia,serif;text-align:center';
          const main = doc.createElement('div'); main.style.cssText = 'font-size:6vh;letter-spacing:.3em'; main.textContent = text;
          const under = doc.createElement('div'); under.style.cssText = 'font-size:2.4vh;margin-top:1.2vh;opacity:.85'; under.textContent = sub ?? '';
          t.append(main, under);
          overlay().append(t);
          titleFrames = frames ?? 0;
        }
        return { ok: true };
      },
    },
  };
}
