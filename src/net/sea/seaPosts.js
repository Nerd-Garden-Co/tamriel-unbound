// @ts-check
// The posts a real player may hold on a convoy, and what a player at a post is worth: a rank from their own skills, never a flat rank.
// The AI fallback is the same roster with the post's NPC stood down and the player's hand stood in.
import { JOBS, JOB_KEYS } from '../../systems/naval/v2/crewJobs.js';
import { VETERANCY } from '../../systems/naval/shipCrew.js';
import { SEA_PAY } from './seaContractLaw.js';
import { t } from '../../systems/textManager.js';

export const SEA_POST_TUNABLES = Object.freeze({
  'seaPosts.skill.tiers': Object.freeze([0, 30, 50, 70]),   // a skill at least this high stands the rank (Green..Old Salt)
});
export const SEA_PLAYER_POSTS = Object.freeze({ marine: 'Marine', escort: 'EscortCaptain', master: 'ConvoyMaster' });
/** Q2: the skill each post reads (systems/skills.js keys); `flagged` where no skill fits and the nearest was taken. */
export const SEA_POST_SKILL = Object.freeze({
  [JOB_KEYS.mate]: Object.freeze({ skills: ['etiquette'], flagged: true }),
  [JOB_KEYS.bosun]: Object.freeze({ skills: ['climbing'], flagged: true }),
  [JOB_KEYS.gunner]: Object.freeze({ skills: ['archery'], flagged: true }),
  [JOB_KEYS.carpenter]: Object.freeze({ skills: ['mercantile'], craft: 'carpentry', flagged: true }),
  [JOB_KEYS.lookout]: Object.freeze({ skills: ['streetwise'], flagged: true }),
  [JOB_KEYS.cook]: Object.freeze({ skills: ['mercantile'], flagged: true }),
  [JOB_KEYS.quartermaster]: Object.freeze({ skills: ['mercantile'], flagged: false }),
  [JOB_KEYS.navigator]: Object.freeze({ skills: ['streetwise', 'lore'], flagged: false }),
  [JOB_KEYS.surgeon]: Object.freeze({ skills: ['medical'], flagged: false }),
  [JOB_KEYS.seamage]: Object.freeze({ skills: ['destruction'], flagged: false }),
  [SEA_PLAYER_POSTS.marine]: Object.freeze({ skills: ['longBlade', 'axe', 'bluntWeapon', 'shortBlade', 'handToHand'], flagged: false }),
});
/** The posts a player may be offered, in the chooser's order: the crew jobs that count, then the player-only three. */
export const SEA_POST_ROWS = Object.freeze([
  ...JOBS.filter((j) => j.key !== JOB_KEYS.deckhand && j.key !== JOB_KEYS.bard).map((j) => Object.freeze({ key: j.key, kind: 'crew_post', where: 'aboard', pays: Object.freeze([SEA_PAY.wage, SEA_PAY.shares]), get label() { return j.label; } })),
  Object.freeze({ key: SEA_PLAYER_POSTS.marine, kind: 'marine', where: 'aboard', pays: Object.freeze([SEA_PAY.shares]), get label() { return t('sea.post.marine', 'Marine'); } }),
  Object.freeze({ key: SEA_PLAYER_POSTS.escort, kind: 'escort', where: 'helm', pays: Object.freeze([SEA_PAY.flat]), get label() { return t('sea.post.escort', 'Escort captain'); } }),
  Object.freeze({ key: SEA_PLAYER_POSTS.master, kind: 'convoy_master', where: 'owner', pays: Object.freeze([SEA_PAY.flat]), get label() { return t('sea.post.master', 'Convoy master'); } }),
]);
export const seaPostRow = (key) => SEA_POST_ROWS.find((r) => r.key === key) ?? null;
export const seaPostOk = (key) => !!seaPostRow(key);

/** The rank a skill value stands (VETERANCY's tier), by the tier table. */
export function seaTierOfSkill(value, tiers = SEA_POST_TUNABLES['seaPosts.skill.tiers']) {
  const v = Number.isFinite(value) ? value : 0;
  let tier = 0;
  tiers.forEach((at, i) => { if (v >= at) tier = i; });
  return Math.min(tier, VETERANCY.length - 1);
}

/** Q2: a player's rank at `post` from `skills` (`{ [key]: value }`): the best of the post's skills; a post with no
 *  skill row (a Deckhand, the master, an escort captain) reads Green. */
export function seaPlayerTier(post, skills = {}) {
  const row = SEA_POST_SKILL[post];
  if (!row) return { tier: 0, skill: null, value: 0, flagged: false, label: VETERANCY[0].label };
  let best = { skill: row.skills[0], value: -Infinity };
  for (const k of row.skills) { const v = Number(skills?.[k]); if (Number.isFinite(v) && v > best.value) best = { skill: k, value: v }; }
  const value = Number.isFinite(best.value) ? best.value : 0;
  const tier = seaTierOfSkill(value);
  return { tier, skill: best.skill, value, flagged: !!row.flagged, craft: row.craft ?? null, label: VETERANCY[tier].label };
}

/**
 * THE HANDS NAVAL-B READS while players hold posts: `held` `[{ post, holder: '<account>:<character>', name, skills |
 * tier }]` (a peer's rank came with their sign-on; my own is read off my skills).
 * Each held post's NPC holder (the best aboard) is stood down to a Deckhand in the view and the player's hand stood in
 * at the rank their skill grants (`prior` the service the rank starts at, so veteranOf answers it). No held post: the
 * roster itself, the same reference - the composition is invisible when nobody holds a post.
 */
export function seaHandsOf(hands, held = [], { on = true } = {}) {
  if (!on || !Array.isArray(held) || !held.length || !Array.isArray(hands)) return hands;
  const out = hands.map((h) => ({ ...h }));
  for (const h of held) {
    if (!h || !seaPostOk(h.post) || seaPostRow(h.post)?.kind !== 'crew_post') continue;
    for (const hand of out) if (hand.role === h.post && !hand.holder?.id) hand.role = JOB_KEYS.deckhand;
    const tier = Number.isInteger(h.tier) ? Math.max(0, Math.min(VETERANCY.length - 1, h.tier)) : seaPlayerTier(h.post, h.skills).tier;
    out.push({ name: h.name ?? h.holder, role: h.post, fights: 0, boardings: 0, prior: VETERANCY[tier].at, holder: { kind: 'account', id: h.holder } });
  }
  return out;
}

/** The AI fallback: a hand's post given back the frame the player leaves - the view without them. */
export const seaHandsWithout = (hands, held, holder, opts) => seaHandsOf(hands, (held ?? []).filter((h) => h.holder !== holder), opts);

/** The chooser's rows for a master offering a peer a post: each post, its pay forms, the rank the peer would stand it at. */
export function seaPostOffers(skills = {}, { aboard = true, atHelm = false } = {}) {
  return SEA_POST_ROWS.filter((r) => (r.where === 'aboard' ? aboard : r.where === 'helm' ? atHelm : false)).map((r) => ({ key: r.key, kind: r.kind, label: r.label, pays: r.pays, rank: seaPlayerTier(r.key, skills) }));
}
