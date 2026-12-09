// @ts-check
// The layer that stands the Penwick pages up: one mount at a time, so the mod never shows two of its own windows.
// Presses bind to the nodes themselves, so a page routes the same in the headless DOM the tests mount as in a browser.
import { texPath } from './penwickDom.js';
import { lockpickPlateNode, peepMaskNode } from './lockpickPageDom.js';
import { journalPopupNode, journalNameBoxNode } from './journalPageDom.js';
import { journalPickerNode, soulPickerNode, remedyPickerNode, trapPickerNode } from './pickerPageDom.js';
import { levelButtonNode, levelProgressBoxNode } from './advancementPageDom.js';
import { infoLineNode } from './infoPageDom.js';

/** Which pages are list pickers: those are the ones the IL's tails count. */
const PICKERS = new Set(['journalPick', 'soul', 'remedy', 'trap']);

const BUILDERS = Object.freeze({
  lockpick: lockpickPlateNode,
  peep: peepMaskNode,
  journal: journalPopupNode,
  journalName: journalNameBoxNode,
  journalPick: journalPickerNode,
  soul: soulPickerNode,
  remedy: remedyPickerNode,
  trap: trapPickerNode,
  level: levelProgressBoxNode,
  levelButton: levelButtonNode,
  info: infoLineNode,
});

/** Every node of the tree, the root first. */
function* walk(node) {
  yield node;
  for (const child of node.children ?? []) if (child.children) yield* walk(child);
}

/** The pack's pictures as this module can reach them; the pure builders only carry the pack-relative path. */
function resolvePictures(root) {
  for (const img of walk(root)) {
    if (img.tagName !== 'IMG') continue;
    const src = img.getAttribute('src');
    if (src && src.startsWith('vendor/')) img.setAttribute('src', new URL(`../../../${src}`, import.meta.url).href);
  }
  return root;
}

/**
 * @param {{ parent: () => any, route: (verb: string, arg: string) => void,
 *   tails?: { pickerShown: () => void, pickerClick: (p: any) => void, pickerClosed: () => void } | null,
 *   cancelKeyHeld?: () => boolean }} deps
 */
export function createPenwickPages(deps) {
  /** @type {{ kind: string, node: any, picker: boolean }|null} */
  let open = null;
  const beside = () => deps.tails?.pickerClick({ overList: false, cancelKeyHeld: !!deps.cancelKeyHeld?.(), isTop: true });

  function bind(root, picker) {
    for (const n of walk(root)) {
      const action = n.getAttribute?.('data-action');
      if (!action || !action.startsWith('penwick:')) continue;
      const [, verb, ...rest] = action.split(':');
      n.addEventListener('click', (e) => {
        e.stopPropagation();
        if (picker) deps.tails?.pickerClick({ overList: true, cancelKeyHeld: !!deps.cancelKeyHeld?.(), isTop: true });
        deps.route(verb, rest.join(':'));
      });
    }
    // a press that misses every row is the IL's "beside the list" click; the tails decide whether it cancels
    if (picker) root.addEventListener('click', beside);
  }

  return {
    get kind() { return open?.kind ?? null; },
    get node() { return open?.node ?? null; },
    /** Draw a page; whatever stood before it comes down first. */
    show(kind, model) {
      const build = BUILDERS[kind];
      if (!build) throw new Error(`penwick: no page named ${kind}`);
      this.close();
      const picker = PICKERS.has(kind);
      const node = resolvePictures(build(model));
      bind(node, picker);
      deps.parent().append(node);
      open = { kind, node, picker };
      if (picker) deps.tails?.pickerShown();
      return node;
    },
    close() {
      if (!open) return false;
      const was = open;
      open = null;
      try { was.node.remove(); } catch { /* already gone */ }
      if (was.picker) deps.tails?.pickerClosed();
      return true;
    },
  };
}

export { texPath };
