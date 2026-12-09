// @ts-check
// THE DEV/OPERATOR PANEL on the Mods page - the G and ? keys by mod with the mod's own words,
// the value in force, a stepper that goes to the server's ruleset online (audited under the developer's name) and to
// the dev door offline in a dev build. Drawn only where systems/modRulesPanel.js opens it: a player's build has no panel.
import { modRulesPanelOpen, modRulesPanelModel, modRuleStep, modRuleApply, modRulesAuditLine, modRulesDevBlockText } from '../../systems/modRulesPanel.js';
import { accountModRules } from '../../net/staffModRules.js';
import { ownGlyphs } from '../../systems/ownGlyphs.js';
import { t } from '../../systems/textManager.js';

/** The last read's audit tail and hand rows, kept across repaints. */
let _audit = [];
let _busy = false;
let _word = null;

/**
 * @param {{ el: (tag: string, cls?: string|null, txt?: string) => any, render: () => void, online: boolean, io: { fetch: typeof globalThis.fetch, storage: any } }} at
 * @returns {HTMLElement|null}
 */
export function modRulesPaneNode({ el, render, online, io }) {
  const gate = modRulesPanelOpen({ online, glyphs: ownGlyphs(io.storage) });
  if (!gate.shown) return null;
  const door = online ? accountModRules(io) : null;
  const c = el('div', 'card modrules');
  c.append(el('h3', null, t('mods.rules.title', 'Mod rules (dev controls)')));
  c.append(el('p', 'meta', online
    ? (gate.canEdit ? t('mods.rules.online', 'Every row here changes the game itself, so it is the server’s ruleset for this environment. A change goes to the service and is logged under your name; every player reads it at once.')
      : t('mods.rules.readsOnly', 'The ruleset’s game rules, read-only: a developer changes them.'))
    : t('mods.rules.offline', 'Every row here changes the game itself. Offline a dev build moves it through the dev door for this session; the Rust client writes Tables/tuo/tunables.json. A player’s build has no such door.')));
  if (_word) c.append(el('p', 'meta modrules-word', _word));
  const say = (w) => { _word = w; render(); };
  const press = async (vendor, key, value) => {
    if (_busy || !gate.canEdit) return;
    _busy = true;
    const r = await modRuleApply(vendor, key, value, { online, send: door ? (k, v) => door.set(k, v) : undefined });
    _busy = false;
    say(r.ok ? null : t('mods.rules.refused', 'Not changed: {why}', { why: r.error }));
  };
  for (const mod of modRulesPanelModel()) {
    const d = el('details', 'modrules-mod');
    const s = el('summary', null, `${mod.title} · ${mod.rows.length}`);
    d.append(s);
    for (const row of mod.rows) {
      const r = el('div', 'row modrules-row');
      const main = el('div', 'row-main');
      main.append(el('div', 'row-name', `${row.key}${row.class === '?' ? ' · ?' : ''}${row.held ? ` · ${t('mods.rules.held', 'held')}` : ''}`));
      if (row.description || row.why) main.append(el('div', 'row-note', row.description || row.why));   // MODSET-3: a ceiling row's words are the table's
      main.append(el('div', 'row-note', t('mods.rules.default', 'Default {value}', { value: String(row.default) })));
      r.append(main);
      const ctl = el('div', 'ctl');
      const label = (v) => (row.labels && typeof v === 'number' ? row.labels[v] ?? String(v) : typeof v === 'boolean' ? (v ? t('menu.toggle.on', 'On') : t('menu.toggle.off', 'Off')) : String(v));
      if (row.kind === 'bool') {
        const b = el('button', `act rowact${row.value ? ' primary' : ''}`, label(row.value));
        b.disabled = !gate.canEdit || row.held;
        b.onclick = () => press(mod.vendor, row.key, modRuleStep(row, 1));
        ctl.append(b);
      } else if (row.kind === 'tuple-int' || row.kind === 'tuple-float') {
        for (const slot of [0, 1]) {
          const val = el('span', 'val', String(Array.isArray(row.value) ? row.value[slot] : row.default[slot]));
          const step = (dir, txt) => { const b = el('button', 'step', txt); b.disabled = !gate.canEdit; b.onclick = () => press(mod.vendor, row.key, modRuleStep(row, dir, slot)); return b; };
          ctl.append(step(-1, '‹'), val, step(1, '›'));
        }
      } else {
        const val = el('span', 'val', label(row.value));
        const step = (dir, txt) => { const b = el('button', 'step', txt); b.disabled = !gate.canEdit; b.onclick = () => press(mod.vendor, row.key, modRuleStep(row, dir)); return b; };
        ctl.append(step(-1, '‹'), val, step(1, '›'));
      }
      r.append(ctl);
      d.append(r);
    }
    c.append(d);
  }
  if (online && door) {
    const refresh = el('button', 'act', t('mods.rules.refresh', 'Read the audit'));
    refresh.onclick = async () => { const r = await door.read(); _audit = r.ok && Array.isArray(r.data?.audit) ? r.data.audit : []; say(r.ok ? null : t('mods.rules.refused', 'Not changed: {why}', { why: r.error })); };
    c.append(refresh);
    if (_audit.length) { const ul = el('ul', 'meta modrules-audit'); for (const a of _audit) ul.append(el('li', null, modRulesAuditLine(a))); c.append(ul); }
  } else if (gate.canEdit) {
    const copy = el('button', 'act', t('mods.rules.copy', 'Copy as tunables JSON'));
    copy.onclick = () => { try { navigator.clipboard?.writeText(modRulesDevBlockText()); } catch { /* no clipboard: the text stands in devModRulesBlock */ } };
    c.append(copy);
  }
  return c;
}

/** For tests: forget the last read. */
export function _resetModRulesPane() { _audit = []; _busy = false; _word = null; }
