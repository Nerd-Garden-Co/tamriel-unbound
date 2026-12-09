// @ts-check
// REV-1 (the owner: "Make Revenants 50 times harder to attain, use it like runescape in an anti botting or
// breaking up multi hour long gaming sessions with the ability for it to happen."). Every number of the attain roll, the
// return's pacing, the human-response window and the bot-fail ladder lives here; the Rust twin declares the same names
// in tuo_tunables (characters.revenant.*).
export const REVENANT_TUNABLES = Object.freeze({
  // ── attain: the chance before, divided by fifty ──
  'revenant.attain.slew': 0.02,            // was 1 (every killer): one death in fifty makes a revenant
  'revenant.attain.flee': 0.001,           // was 0.05 (REVENANT_FLEE_CHANCE)
  'revenant.attain.fleeYoung': 0.8,        // a revenant already, under its will's rank - growth, not attainment (FLIGHT-FIRST stands)
  'revenant.attain.fleeRevenant': 0.15,    // a revenant already, its will's rank reached - growth, not attainment
  'revenant.return.chance': 0.008,         // was 0.4 (REVENANT_RETURN_CHANCE) a roll, times the session weight
  // ── the session clock (RuneScape's random events: due a long while after the last, checked every five minutes) ──
  'revenant.session.breakMs': 600000,      // ten minutes without input is a break - the clock starts over
  'revenant.session.minMinutes': 120,      // nothing may come before two unbroken hours
  'revenant.session.fullMinutes': 480,     // the weight reaches 1 at eight hours - and the roll still has to pass
  'revenant.session.curve': 1.5,           // weight = ((m - min) / (full - min)) ^ curve
  'revenant.session.checkMinutes': 5,      // one return roll at most every five wall minutes
  'revenant.session.afterMinutes': 60,     // after a stand (passed or failed) nothing comes for an hour
  'revenant.session.graceMs': 180000,      // a relog within three minutes continues the session - never resets it
  // ── the human response ──
  'revenant.challenge.windowMs': 25000,
  'revenant.challenge.options': 4,
  'revenant.challenge.gestureSteps': 3,
  'revenant.challenge.gestureChance': 0,      // the gesture form's share of draws - 0 until a host feeds the acts it sees (REV-1 report, world.js queue); the rest pick the one true line
  // ── the bot-fail path ──
  'revenant.fail.delayMinutes': 1440,      // a stand refused: due again a day on, no revenant now
  'revenant.fail.windowDays': 7,           // fails are counted over a week
  'revenant.fail.warnAt': 2,               // staff see a warning
  'revenant.fail.holdAt': 4,               // the account's revenants are held, staff told
  'revenant.fail.reviewAt': 6,             // a case for a human reviewer - never a ban from here
});
export const REVENANT_SESSION_PREF = 'revenantSession';
