// Pure and in its own module, so session.load and the bench's compiler (which runs under node for the CLI) write one link.
// Door order is fixed here so the two writers cannot drift apart.

export function sessionUrl(p, path = '/play/') {
  const q = new URLSearchParams();
  q.set(p.scene, '');
  q.set('shot', ''); q.set('director', ''); q.set('nomenu', ''); q.set('novideo', '');
  if (p.play) q.set('play', '');
  if (p.still) q.set('still', '');
  if (p.region) q.set('region', p.region);
  if (p.loc) q.set('loc', p.loc);
  if (p.class != null) q.set('class', String(p.class));
  if (p.tod) q.set('tod', p.tod);
  if (p.weather) q.set('weather', p.weather);
  if (p.season) q.set('season', p.season);
  if (p.online) { q.set('online', '1'); q.set('vsLocalRelay', '1'); if (p.relay) q.set('server', p.relay); }
  for (const [k, v] of Object.entries(p.extra ?? {})) q.set(k, String(v));
  return `${path}?${q.toString().replace(/=(?=&|$)/g, '')}`;
}
