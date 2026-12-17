// Random Little Quests' flavor-only quests (a popup and nothing else) leave RLQinit: their picks and start tasks go.
export const RLQ_FLAVOR = Object.freeze(['flavorfighters', 'flavorknights', 'flavormages', 'flavorthieves', 'nightflavor', 'nightflavorfog']);

/** RLQinit's text without the flavor-only quests: each pick list loses their symbols, each start task block goes. */
export function withoutRlqLetters(text) {
  const out = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const task = /^_(\w+)_ task:$/.exec(line);
    if (task && RLQ_FLAVOR.includes(task[1])) { i += /^\s*start quest /.test(lines[i + 1] ?? '') ? 1 : 0; if (lines[i + 1] === '') i++; continue; }
    const pick = /^(\s*pick one of)((?: _\w+_)+)\s*$/.exec(line);
    if (pick) {
      const names = pick[2].trim().split(' ');
      const kept = names.filter((n) => !RLQ_FLAVOR.includes(n.slice(1, -1)));
      if (kept.length && kept.length < names.length) { out.push(`${pick[1]} ${kept.join(' ')}`); continue; }
    }
    out.push(line);
  }
  return out.join('\n');
}
