// @ts-check
// The maker window: one window drawn at every crafting station over the one machine, with every line of its words in the model.
// Under the machine Space feeds, Enter finishes and Escape lets it cool; a field's keys and a button's are their own.
import { makerModel, makerAsk } from './makerModel.js';
import { createCraft } from '../../systems/craftMinigame.js';
import { heatDiscipline, bandIndexOf } from '../../net/craft/heat.js';
import { stationTier } from '../../net/craft/stations.js';
import { bookSaveAct } from '../../net/craft/acts.js';
import { bookOfItem, writeBookPages } from '../../systems/professions/recipeBookItems.js';
import { mintItemId } from '../../systems/item/itemIds.js';
import { isTextEntryTarget, isDomControlTarget } from '../input.js';
import { getPref } from '../../systems/uiPrefs.js';
import { craftRefusalWord } from './craftWords.js';
import { t } from '../../systems/textManager.js';
import * as W from './makerWords.js';

/**
 * The host a station page hands the window: the pages' provider (profPages.js ProfPagesProvider - `book`, `name`, and the
 * optional doors `craftFill`, `bookUse`, `packItems`, `stations`, `saved`), the profession the station works, and
 * whether a town station stands here (`here`: the station the player stands at, or null away from one).
 * @typedef {{ provider: any, profession: string, here: () => ({ kind: string, fee: number }|null) }} MakerHost
 */
/** @typedef {{ open: boolean, pattern: string|null, fill: Record<string, any>|null, station: string|null, finish: string, machine: any, els: any, off: (() => void)|null,
 *   answer: any, word: string|null, busy: boolean, book: { book: number|null, page: string|null }, fee: number, ledger: string|null, feed: boolean }} MakerState */

/** @type {Map<string, MakerState>} */
const STATES = new Map();
const stateOf = (/** @type {string} */ profession) => {
  let s = STATES.get(profession);
  if (!s) { s = { open: false, pattern: null, fill: null, station: null, finish: 'clean', machine: null, els: null, off: null, answer: null, word: null, busy: false, book: { book: null, page: null }, fee: 0, ledger: null, feed: false }; STATES.set(profession, s); }
  return s;
};
/** The window's state for a profession, for the tests. */
export const _makerForTests = (/** @type {string} */ profession) => stateOf(profession);
/** Every window shut and its machine put out (the pages reset, the host gone). */
export function resetMakerWindows() {
  for (const s of STATES.values()) endMachine(s);
  STATES.clear();
}
/** Whether a machine is lit at any window (one act a page - profPages.js handsAt counts it). */
export const makerUnderWay = () => [...STATES.values()].some((s) => !!s.machine || s.busy);
/** Put the machine out - nothing spent (the page shut, Escape, Let it cool). */
export function endMachine(/** @type {MakerState} */ s) {
  s.off?.();
  s.off = null; s.machine = null; s.els = null; s.feed = false;
}

/** The pure model's state off the host and the window's own. */
function modelState(/** @type {MakerHost} */ host, /** @type {MakerState} */ s) {
  const p = host.provider;
  const book = p?.book;
  const here = host.here();
  const track = book?.track?.(host.profession) ?? null;
  const stores = /** @type {Record<string, number>} */ ({});
  for (const [k] of book?.state?.stores ?? []) stores[k] = typeof book.workable === 'function' ? book.workable(k) : book.held(k);
  const ms = s.machine?.state() ?? null;
  return {
    profession: host.profession, pattern: s.pattern, fill: s.fill, station: s.station, stations: p?.stations?.() ?? [], town: !!here, stores,
    held: (/** @type {string} */ k) => (typeof book?.workable === 'function' ? book.workable(k) : book?.held?.(k) ?? 0),
    pack: p?.packItems?.() ?? [], ranks: { [host.profession]: track?.rank ?? 0 }, specs: track?.specs ?? {}, depth: p?.depth?.(host.profession, s.pattern) ?? 0,
    spec: null, halls: 0, finish: s.finish, heat: ms ? { heat: ms.heat, peak: ms.peak, band: ms.band } : null, answer: s.answer, book: s.book,
    found: p?.found?.() ?? null, name: p?.maker?.() ?? null, nameOf: (/** @type {string} */ k) => p?.name?.(k) ?? k, craftCount: p?.craftCount?.(host.profession, s.pattern) ?? 0,
    skillLevel: Math.max(1, Math.min(10, Math.round((track?.rank ?? 0) / 10))), owner: p?.owner?.() ?? null,
  };
}

/**
 * DRAW THE WINDOW into a station's page. `kit` the page's (`el`, `divider`); `rerender` redraws the page.
 * @param {HTMLElement} detail @param {() => void} rerender @param {{ el: Function, divider: (w: string) => HTMLElement }} kit @param {MakerHost} host
 */
export function drawMakerWindow(detail, rerender, { el, divider }, host) {
  const s = stateOf(host.profession);
  const p = host.provider;
  const state = modelState(host, s);
  const view = makerModel(state);
  detail.append(divider(view.head));
  const toggle = el('button', 'act maker-toggle', s.open ? W.closeWord() : W.openWord());
  toggle.type = 'button';
  toggle.onclick = () => { s.open = !s.open; if (!s.open) endMachine(s); rerender(); };
  detail.append(toggle);
  if (!s.open) return;
  const box = el('div', `prof-craft maker-window maker-${view.skin}`);
  box.setAttribute('data-skin', view.skin);
  PACKS.set(s, p?.packItems?.() ?? []);
  drawPatterns(box, el, view, s, rerender);
  if (view.pattern) {
    drawSlots(box, el, view, s, rerender);
    drawStation(box, el, view, s, host, rerender);
    drawPreview(box, el, view, s, rerender);
    drawWork(box, el, view, s, host, state, rerender);
  }
  drawResult(box, el, view, s, host, rerender);
  drawBooks(box, el, view, s, host, state, rerender);
  if (s.word) box.append(el('p', 'prof-word maker-word', s.word));
  detail.append(box);
}

function drawPatterns(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {() => void} */ rerender) {
  box.append(el('b', 'maker-head', W.patternsHead()));
  const list = el('div', 'prof-families maker-patterns');
  list.setAttribute('role', 'listbox');
  for (const pt of view.patterns) {
    const b = el('button', `prof-family maker-pattern${pt.picked ? ' on' : ''}${pt.locked ? ' locked' : ''}${pt.open ? '' : ' shut'}`, pt.line);
    b.type = 'button';
    b.setAttribute('data-pattern', pt.id);
    if (pt.hint) b.title = pt.hint;
    b.disabled = !!s.machine;
    b.onclick = () => { s.pattern = pt.id; s.fill = null; s.answer = null; s.word = pt.locked ? pt.hint : null; rerender(); };
    list.append(b);
  }
  box.append(list);
}
function drawSlots(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {() => void} */ rerender) {
  box.append(el('b', 'maker-head', W.slotsHead()));
  const lit = !!s.machine;
  const setSlot = (/** @type {string} */ id, /** @type {any} */ unit) => { s.fill = { ...(s.fill ?? view.fill), [id]: unit }; if (unit == null) delete s.fill[id]; s.answer = null; rerender(); };
  for (const sl of view.slots) {
    const row = el('div', `maker-slot${sl.filled ? ' filled' : sl.optional ? ' optional' : ' empty'}`);
    row.setAttribute('data-slot', sl.id);
    row.append(el('span', 'maker-slothead', sl.line));
    const now = el('span', 'maker-slotnow', sl.filled ? sl.filled.line : W.emptyWord());
    row.append(now);
    if (sl.filled && !lit) {
      const out = el('button', 'act maker-takeout', W.takeOutWord());
      out.type = 'button';
      out.onclick = () => setSlot(sl.id, null);
      row.append(out);
    }
    const cands = el('div', 'maker-cands');
    for (const c of sl.candidates) {
      const b = el('button', `maker-cand grade-${c.grade}${sl.filled?.key === c.key ? ' on' : ''}${c.enough ? '' : ' short'}`, c.line);
      b.type = 'button';
      b.setAttribute('data-key', c.key);
      b.setAttribute('draggable', 'true');
      b.disabled = lit;
      b.onclick = () => setSlot(sl.id, { key: c.key, n: Math.max(1, sl.need) });
      b.ondragstart = (/** @type {any} */ e) => { e.dataTransfer?.setData?.('text/plain', `key:${c.key}`); };
      cands.append(b);
    }
    for (const f of sl.found) {
      const b = el('button', `maker-cand maker-found grade-${f.grade}${sl.filled?.found && sl.filled.key === f.key ? ' on' : ''}`, f.line);
      b.type = 'button';
      b.setAttribute('data-found', String(f.index));
      b.setAttribute('draggable', 'true');
      b.disabled = lit;
      b.onclick = () => setSlot(sl.id, { item: packItemAt(s, f.index) });
      b.ondragstart = (/** @type {any} */ e) => { e.dataTransfer?.setData?.('text/plain', `found:${f.index}`); };
      cands.append(b);
    }
    row.append(cands);
    row.ondragover = (/** @type {any} */ e) => { e.preventDefault?.(); };
    row.ondrop = (/** @type {any} */ e) => {
      e.preventDefault?.();
      const got = String(e.dataTransfer?.getData?.('text/plain') ?? '');
      if (lit) return;
      if (got.startsWith('key:')) { const key = got.slice(4); if (sl.candidates.some((c) => c.key === key)) setSlot(sl.id, { key, n: Math.max(1, sl.need) }); }
      else if (got.startsWith('found:')) { const i = Number(got.slice(6)); if (sl.found.some((f) => f.index === i)) setSlot(sl.id, { item: packItemAt(s, i) }); }
    };
    box.append(row);
  }
}
/** @type {WeakMap<MakerState, readonly any[]>} */
const PACKS = new WeakMap();
const packItemAt = (/** @type {MakerState} */ s, /** @type {number} */ i) => PACKS.get(s)?.[i] ?? null;

function drawStation(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {MakerHost} */ host, /** @type {() => void} */ rerender) {
  const st = view.station;
  const book = host.provider?.book;
  box.append(el('b', 'maker-head', W.stationHead()));
  box.append(el('p', 'px-note maker-stationline', st.line));
  const opts = el('div', 'prof-families maker-stations');
  for (const o of st.options) {
    const b = el('button', `prof-family maker-station${o.sid === st.sid ? ' on' : ''}${o.usable ? '' : ' spent'}`, o.word);
    b.type = 'button';
    b.setAttribute('data-sid', o.sid);
    b.disabled = !!s.machine;
    b.onclick = () => { s.station = o.sid; s.answer = null; rerender(); };
    opts.append(b);
  }
  box.append(opts);
  const say = (/** @type {any} */ r) => { s.word = r?.ok ? r.text ?? null : r?.text ?? craftRefusalWord(r?.error ?? 'offline'); s.busy = false; rerender(); };
  if (st.rebuild && st.mine && typeof book?.stationRebuild === 'function') {
    const b = el('button', 'act maker-rebuild', `${W.rebuildWord()}: ${st.rebuild.map((/** @type {any} */ c) => `${c.n} ${c.name} (${c.held})`).join(', ')}`);
    b.type = 'button';
    b.disabled = s.busy || st.rebuild.some((/** @type {any} */ c) => c.held < c.n);
    b.onclick = async () => { s.busy = true; rerender(); say(await book.stationRebuild(st.sid)); };
    box.append(b);
  }
  if (st.mine && typeof book?.stationFee === 'function') {
    const line = el('div', 'maker-feerow');
    const input = el('input', 'maker-fee');
    input.type = 'number'; input.min = '0'; input.value = String(st.fee);
    input.setAttribute('aria-label', W.setFeeWord());
    const b = el('button', 'act maker-setfee', W.setFeeWord());
    b.type = 'button';
    b.disabled = s.busy;
    b.onclick = async () => { s.busy = true; rerender(); say(await book.stationFee(st.sid, Number(input.value) || 0)); };
    line.append(input, b);
    box.append(line);
  }
  if (typeof book?.stationLedger === 'function') {
    const b = el('button', 'act maker-ledger', W.ledgerWord());
    b.type = 'button';
    b.disabled = s.busy;
    b.onclick = async () => { s.busy = true; rerender(); const r = await book.stationLedger(); s.ledger = r?.ok ? t('prof.maker.station.owed', 'Owed to you at your stations: {gold} gold over {n} uses', { gold: r.data?.owed ?? 0, n: r.data?.rows?.length ?? 0 }) : null; say(r); };
    box.append(b);
    if (s.ledger) box.append(el('p', 'px-note maker-ledgerline', s.ledger));
  }
  if (typeof book?.stationBuild === 'function') {
    for (const bl of st.builds) {
      const b = el('button', `act maker-build${bl.check ? ' shut' : ''}`, `${W.buildWord()} ${bl.word}: ${bl.cost.map((/** @type {any} */ c) => `${c.n} ${c.name} (${c.held})`).join(', ')}`);
      b.type = 'button';
      b.setAttribute('data-build', bl.id);
      b.disabled = s.busy || !!bl.check || !!s.machine;
      if (bl.check) b.title = craftRefusalWord(bl.check.error);
      b.onclick = async () => { s.busy = true; rerender(); say(await book.stationBuild(bl.id, s.fee, host.here()?.kind ?? null)); };
      box.append(b);
    }
  }
}
function drawPreview(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {() => void} */ rerender) {
  const pv = view.preview;
  box.append(el('b', 'maker-head', W.previewHead()));
  box.append(el('p', 'px-note maker-assembly', pv.line));
  box.append(el('p', 'px-note maker-depth', view.pattern.depthLine));
  const fins = el('div', 'prof-families maker-finishes');
  for (const f of Object.values(pv.atFinish)) {
    const b = el('button', `prof-family maker-finish${view.finish === f.finish ? ' on' : ''}`, f.line);
    b.type = 'button';
    b.setAttribute('data-finish', f.finish);
    b.disabled = !!s.machine;
    b.onclick = () => { s.finish = f.finish; rerender(); };
    fins.append(b);
  }
  box.append(fins);
  box.append(el('p', 'px-note maker-odds', pv.atFinish[view.finish]?.gradeLine ?? ''));
  if (pv.stats) {
    const ul = el('ul', 'maker-stats');
    for (const st of pv.stats) ul.append(el('li', `maker-stat${st.mine >= st.found ? ' up' : ' down'}`, st.line));
    box.append(ul);
  }
  if (view.refusal) box.append(el('p', 'px-note prof-short maker-refusal', view.refusal.short?.length ? `${view.refusal.word} ${view.refusal.short.map((/** @type {any} */ x) => `${x.n} ${x.name}`).join(', ')}` : view.refusal.word));
}
function drawWork(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {MakerHost} */ host, /** @type {any} */ state, /** @type {() => void} */ rerender) {
  const p = host.provider;
  box.append(el('b', 'maker-head', W.workHead()));
  const ask = async (/** @type {unknown} */ precision) => {
    const body = makerAsk(state, view, precision);
    if (!body) return;
    s.busy = true; s.answer = null; rerender();
    if (typeof p?.craftFill !== 'function') { s.busy = false; s.word = W.noDoorLine(); endMachine(s); rerender(); return; }
    const r = await p.craftFill(body);
    s.answer = r?.data ?? (r?.ok ? null : { error: r?.error ?? 'offline' });
    s.word = r?.text ?? null;
    s.busy = false;
    endMachine(s);
    rerender();
  };
  if (s.machine) {
    const ms = s.machine.state();
    const panel = el('div', 'prof-heat maker-heat');
    const bar = el('div', 'prof-heatbar');
    const band = el('div', 'prof-heatband');
    band.style.left = `${(ms.bandLo * 100).toFixed(1)}%`;
    band.style.width = `${((ms.bandHi - ms.bandLo) * 100).toFixed(1)}%`;
    const marker = el('div', 'prof-heatmark');
    bar.append(band, marker);
    const reading = el('span', 'prof-heatword maker-reading', view.work.line ?? '');
    const dice = el('span', 'px-note maker-dice', view.work.dice?.line ?? '');
    const feed = el('button', 'act maker-feed', W.feedWord());
    feed.type = 'button';
    feed.onmousedown = () => { s.feed = true; };
    feed.onmouseup = () => { s.feed = false; };
    feed.onmouseleave = () => { s.feed = false; };
    const fin = el('button', 'act primary maker-finishact', W.finishActWord());
    fin.type = 'button';
    const cool = el('button', 'act maker-cool', W.coolWord());
    cool.type = 'button';
    cool.onclick = () => { endMachine(s); s.word = t('prof.maker.cooled', 'You let it cool; nothing is spent.'); rerender(); };
    panel.append(reading, bar, dice, feed, fin, cool);
    box.append(panel);
    s.els = { bar, marker, reading, dice, fin };
    const finish = () => {
      const m = s.machine;
      if (!m) return;
      const st = m.state();
      const res = m.finish();
      const precision = { heat: st.heat, peak: st.peak, band: st.band };
      if (res.kind === 'cold') { m.retry(); s.word = W.retryWord(); reading.textContent = t('prof.maker.work.cold', 'Cold - the heat fell short; feed it and finish again.'); return; }
      void ask(precision);
    };
    fin.onclick = finish;
    if (!s.off) machineLoop(s, host, state, finish, rerender);
  } else {
    const go = el('button', 'act primary maker-make', s.busy ? W.workingWord() : W.makeWord());
    go.type = 'button';
    go.disabled = !view.canMake || s.busy;
    go.onclick = () => {
      if (getPref('gentleActs') === true) { void ask('plain'); return; }   // read at the press: the pref may turn while the page stands
      const tier = stationTier(view.station.id);
      s.machine = createCraft({ discipline: heatDiscipline(host.profession), tierIndex: bandIndexOf(view.preview.reach), skillLevel: state.skillLevel, stationTier: Math.max(0, tier), craftCount: state.craftCount });
      s.answer = null; s.word = null;
      rerender();
    };
    const quick = el('button', 'act maker-quick', W.quickWord());
    quick.type = 'button';
    quick.disabled = !view.canMake || s.busy;
    quick.onclick = () => { void ask('plain'); };
    box.append(go, quick);
  }
}
/** The machine's frame: the heat ticked by the feed held, the bar and the reading drawn, the keys (Space feeds, Enter
 *  finishes, Escape cools), the act put out when the page is gone. */
function machineLoop(/** @type {MakerState} */ s, /** @type {MakerHost} */ host, /** @type {any} */ state, /** @type {() => void} */ finish, /** @type {() => void} */ rerender) {
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((/** @type {Function} */ fn) => { const id = setTimeout(() => fn(Date.now()), 16); /** @type {any} */ (id)?.unref?.(); return id; });
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) ?? clearTimeout;
  const clock = () => globalThis.performance?.now?.() ?? Date.now();
  const reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  let last = /** @type {number|null} */ (null), id = /** @type {any} */ (0), live = true, inStep = false;
  const next = () => { id = raf(() => { if (inStep) { const t = setTimeout(step, 16); /** @type {any} */ (t)?.unref?.(); } else step(); }); };
  const step = () => {
    if (!live || !s.machine) return;
    inStep = true;
    try {
      const els = s.els;
      if (!els?.bar || els.bar.isConnected === false) { endMachine(s); return; }
      const now = clock();
      const dt = last == null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      s.machine.tick(dt, s.feed);
      const ms = s.machine.state();
      els.marker.style.left = `${(ms.heat * 100).toFixed(1)}%`;
      if (!reduced) els.bar.style.setProperty?.('--heat', ms.heat.toFixed(3));
      els.bar.classList.toggle('prof-inband', ms.inBand);
      const v = makerModel({ ...state, heat: { heat: ms.heat, peak: ms.peak, band: ms.band } }).work;
      els.reading.textContent = v.line ?? '';
      els.dice.textContent = v.dice?.line ?? '';
      next();
    } finally { inStep = false; }
  };
  const down = (/** @type {any} */ e) => {
    if (!s.machine || isTextEntryTarget(e.target)) return;
    if (e.key === ' ' || e.code === 'Space') { if (isDomControlTarget(e.target) && e.target !== s.els?.feed) return; s.feed = true; e.preventDefault?.(); }
    else if (e.key === 'Enter') { if (e.repeat) return; e.preventDefault?.(); e.stopPropagation?.(); finish(); }
    else if (e.key === 'Escape') { e.preventDefault?.(); e.stopPropagation?.(); endMachine(s); s.word = t('prof.maker.cooled', 'You let it cool; nothing is spent.'); rerender(); }
  };
  const up = (/** @type {any} */ e) => { if (e.key === ' ' || e.code === 'Space') s.feed = false; };
  globalThis.document?.addEventListener?.('keydown', down, true);
  globalThis.document?.addEventListener?.('keyup', up, true);
  Promise.resolve().then(() => { if (live) next(); });
  s.off = () => { live = false; caf(id); globalThis.document?.removeEventListener?.('keydown', down, true); globalThis.document?.removeEventListener?.('keyup', up, true); };
}
function drawResult(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {MakerHost} */ host, /** @type {() => void} */ rerender) {
  const r = view.result;
  if (!r) return;
  box.append(el('b', 'maker-head', W.resultHead()));
  const card = el('div', `maker-result maker-${r.kind}${r.rung ? ` rung-${r.rung}` : ''}`);
  card.append(el('p', 'maker-resultline', r.kind === 'made' ? r.line : r.word));
  if (r.kind === 'made') {
    if (r.stats) { const ul = el('ul', 'maker-stats'); for (const st of r.stats) ul.append(el('li', `maker-stat${st.mine >= st.found ? ' up' : ' down'}`, st.line)); card.append(ul); }
    for (const line of r.substituted) card.append(el('p', 'px-note maker-substituted', line));
    const pack = host.provider?.packItems?.() ?? null;
    if (view.books.savable && pack) {
      for (const idx of view.books.saveInto) {
        const b = el('button', 'act maker-save', `${W.saveWord()}: ${view.books.books.find((/** @type {any} */ x) => x.index === idx)?.word ?? idx}`);
        b.type = 'button';
        b.setAttribute('data-book', String(idx));
        b.onclick = () => {
          const item = pack[idx];
          const out = bookSaveAct({ book: bookOfItem(item), made: s.answer, id: mintItemId() });
          if ('error' in out) { s.word = craftRefusalWord(out.error); rerender(); return; }
          writeBookPages(item, out.pages);
          host.provider?.saved?.();
          s.word = t('prof.maker.book.savedLine', 'The recipe is written in the book.');
          rerender();
        };
        card.append(b);
      }
    }
  } else if (r.kind === 'refusal' && r.short.length) card.append(el('p', 'px-note prof-short', r.short.map((/** @type {any} */ x) => `${x.n} ${x.name}`).join(', ')));
  box.append(card);
}
function drawBooks(/** @type {HTMLElement} */ box, /** @type {Function} */ el, /** @type {any} */ view, /** @type {MakerState} */ s, /** @type {MakerHost} */ host, /** @type {any} */ state, /** @type {() => void} */ rerender) {
  const bk = view.books;
  const p = host.provider;
  const pack = p?.packItems?.() ?? null;
  box.append(el('b', 'maker-head', W.booksHead()));
  if (bk.empty) { box.append(el('p', 'px-note maker-nobooks', bk.emptyLine)); return; }
  const say = (/** @type {any} */ r) => { s.word = r?.ok ? r.text ?? null : r?.text ?? craftRefusalWord(r?.error ?? 'offline'); s.busy = false; rerender(); };
  for (const b of bk.books) {
    const row = el('div', 'maker-book');
    row.append(el('b', null, b.line));
    for (const pg of b.pages) {
      const btn = el('button', `prof-family maker-page${pg.picked ? ' on' : ''}${pg.mine ? ' mine' : ''}`, pg.line);
      btn.type = 'button';
      btn.setAttribute('data-page', pg.id);
      btn.onclick = () => { s.book = { book: b.index, page: pg.id }; rerender(); };
      row.append(btn);
    }
    box.append(row);
  }
  if (bk.page && bk.use) {
    const pane = el('div', 'maker-usepane');
    for (const line of bk.use.substituted) pane.append(el('p', 'px-note maker-substituted', line));
    const use = el('button', 'act primary maker-use', W.useWord());
    use.type = 'button';
    use.disabled = s.busy || !!s.machine || typeof p?.bookUse !== 'function';
    if (typeof p?.bookUse !== 'function') use.title = W.noDoorLine();
    use.onclick = async () => {
      const raw = pack ? bookOfItem(pack[bk.picked ?? -1])?.pages.find((/** @type {any} */ x) => x.id === bk.page.id) ?? null : null;
      if (!raw) return;
      s.busy = true; rerender();
      const r = await p.bookUse({ page: raw, station: s.station ?? view.station.sid, precision: 'plain', name: state.name });
      s.answer = r?.data ?? (r?.ok ? null : { error: r?.error ?? 'offline' });
      say(r);
    };
    pane.append(use);
    if (bk.copy) {
      pane.append(el('span', 'px-note maker-copyline', bk.copy.line));
      for (const other of bk.books.filter((/** @type {any} */ x) => x.index !== bk.picked && x.room > 0)) {
        const c = el('button', 'act maker-copy', `${W.copyWord()}: ${other.word}`);
        c.type = 'button';
        c.setAttribute('data-copy', String(other.index));
        c.disabled = s.busy || !bk.copy.ok || typeof p?.book?.bookCopy !== 'function';
        c.onclick = async () => {
          const raw = pack ? bookOfItem(pack[bk.picked ?? -1])?.pages.find((/** @type {any} */ x) => x.id === bk.page.id) ?? null : null;
          if (!raw || !pack) return;
          s.busy = true; rerender();
          const r = await p.book.bookCopy(raw);
          if (r?.ok) { const to = pack[other.index]; const book = bookOfItem(to); if (book) { writeBookPages(to, [...book.pages, raw]); p?.saved?.(); } }
          say(r);
        };
        pane.append(c);
      }
    }
    box.append(pane);
  }
}
