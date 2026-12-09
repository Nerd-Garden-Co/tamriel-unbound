// @ts-check
import { t } from '../../systems/textManager.js';
import { PRIVACY_URL } from '../../net/legalLaw.js';

// One place for the numbers so the pin can hold them to the operator's table.
export const RETENTION_DAYS = Object.freeze({ counts: 15, logs: 30, security: 365, address: 30 });

// Read when drawn so a language change shows at once.
export function privacyNotice() {
  const days = RETENTION_DAYS;
  return {
    title: t('privacy.obs.title', 'Privacy and data'),
    intro: t('privacy.obs.intro', 'What the servers record to run and protect the game. This adds detail to the Privacy Policy.'),
    sections: [
      {
        id: 'what',
        heading: t('privacy.obs.what.head', 'What is recorded'),
        lines: [
          t('privacy.obs.what.counts', 'Counts and timings of the service, such as how many players are online. No player is attached to them.'),
          t('privacy.obs.what.logs', 'Service logs, with passwords, e-mail addresses and chat text left out.'),
          t('privacy.obs.what.security', 'A security log: sign-ins and failed sign-ins, new accounts, refused connections, requests stopped by a rate limit, and the actions staff take on accounts and the times they look one up.'),
          t('privacy.obs.what.pseudonym', 'In the security log your account is a keyed code, not your name or account number. We can still tell whose code it is, so it is still your personal data.'),
        ],
      },
      {
        id: 'why',
        heading: t('privacy.obs.why.head', 'Why'),
        lines: [
          t('privacy.obs.why.body', 'To run the service and keep it safe: finding faults, abuse, cheating and attacks. That is our legitimate interest in running it. We never sell it.'),
        ],
      },
      {
        id: 'long',
        heading: t('privacy.obs.long.head', 'How long'),
        lines: [
          t('privacy.obs.long.counts', 'Counts and timings: up to {days} days.', { days: days.counts }),
          t('privacy.obs.long.logs', 'Service logs: up to {days} days.', { days: days.logs }),
          t('privacy.obs.long.security', 'The security log: up to {days} days.', { days: days.security }),
          t('privacy.obs.long.address', 'Connection addresses are cut short before they are kept (an IPv4 address loses its last number, an IPv6 address all but its first three groups) and are kept up to {days} days, only to investigate abuse and rate limits.', { days: days.address }),
          t('privacy.obs.long.audit', 'Staff actions on accounts are also written to a tamper-evident audit log that we have to keep. It has no end date.'),
        ],
      },
      {
        id: 'optional',
        heading: t('privacy.obs.optional.head', 'Reports from your game'),
        lines: [
          t('privacy.obs.optional.body', 'The game does not send performance reports today. If we add them, they will be off unless you turn them on.'),
        ],
      },
      {
        id: 'ask',
        heading: t('privacy.obs.ask.head', 'Asking us to erase it'),
        lines: [
          t('privacy.obs.ask.body', 'To see, correct or erase what we hold about you, use the privacy contact in section 13 of the Privacy Policy. We check who you are first, and we answer with what was removed and what was not. The audit log of staff actions stays, because those actions have to remain checkable. Connection addresses cut short cannot be looked up by account and run out by themselves.'),
        ],
      },
    ],
    linkLabel: t('privacy.obs.link', 'Read the Privacy Policy'),
    url: PRIVACY_URL,
  };
}

// Takes the menu's element maker so this file stays free of the menu's DOM helpers.
export function privacyCard(el) {
  const n = privacyNotice();
  const c = el('div', 'card credits privacy-obs');
  c.append(el('h3', null, n.title));
  c.append(el('p', 'meta credits-note', n.intro));
  for (const s of n.sections) {
    c.append(el('h4', 'credits-head', s.heading));
    for (const line of s.lines) c.append(el('p', 'credit-what', line));
  }
  const a = el('a', 'credit-link', n.linkLabel);
  a.href = n.url; a.target = '_blank'; a.rel = 'noopener';
  c.append(a);
  return c;
}
