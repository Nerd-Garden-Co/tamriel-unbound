// @ts-check
// The how-many field: DFU's split popup, on an enhanced card, so a stack can be split in the pack and in shops.
// The enhanced pack and counter never asked, so a partial fit silently took what fit; the field writes the question on the item's own card.

import { HOW_MANY_ITEMS, SPLIT_INPUT_MAX } from '../systems/item/itemTransfer.js';

/**
 * A labelled numeric field: "How many [text] of max". `onInput(text)` hears every keystroke; the window keeps the text
 * and parses it (parseSplitAmount) when the button is pressed, as DFU parses the popup's answer.
 * @param {{max:number, text:string, onInput:(text:string) => void}} opts
 */
export function howManyField({ max, text, onInput }) {
  const doc = globalThis.document;
  const wrap = doc.createElement('label');
  wrap.className = 'qtyfield';
  const lead = doc.createElement('span');
  lead.textContent = 'How many';
  const input = doc.createElement('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.maxLength = SPLIT_INPUT_MAX;
  input.value = text;
  input.setAttribute('aria-label', HOW_MANY_ITEMS(max));
  input.oninput = () => onInput(input.value);
  const of = doc.createElement('span');
  of.className = 'meta';
  of.textContent = `of ${max}`;
  wrap.append(lead, input, of);
  return wrap;
}
