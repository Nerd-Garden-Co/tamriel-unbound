# Self-hosting Tamriel Unbound

One box, one origin, no Cloudflare. `compose.yaml` runs the edge (nginx: TLS, the built client, every service behind
`https://$TUO_DOMAIN`) and the Go backend the game plays on: the gateway at `/ws`, the account service at `/v1/`,
PostgreSQL 18. It is the compose shape of the same services tuo-infra runs as Quadlet units and k3s objects
(tuo-infra `docs/PHASE-7-K8S.md` maps the three side by side); the hardened production path is tuo-infra's.

## First run

```bash
cd selfhost/compose
cp .env.example .env            # TUO_DOMAIN, POSTGRES_PASSWORD, TUO_RULESET_HELD (keep the list), TUO_CHANNEL,
                                # TUO_BACKEND_SRC, TUO_CLIENT_SRC
cp /path/to/fullchain.pem /path/to/privkey.pem tls/      # certbot's, or your CA's
podman compose up --build -d    # or: docker compose up --build -d
```

Set `TUO_BACKEND_SRC` (the backend-go folder the Go services build from) and `TUO_CLIENT_SRC` (the folder of this client
checkout, which holds `selfhost/compose/Containerfile.go`) in `.env` before `up`. `compose.yaml` requires
`TUO_BACKEND_SRC`: with it unset, `docker compose config` (or `podman compose config`) exits non-zero with "set
TUO_BACKEND_SRC to the backend-go folder". That check is the deployer's to run; it has not been run on a box with a
container runtime.

`tuo-migrate` applies the schema to the empty database and exits; `tuo-server` and `tuo-account` start after it.
On its first boot `tuo-account` mints the box's identity key into the `identity` volume. Read the public half and give
it to the gateway, once:

```bash
podman compose exec tuo-account cat /var/lib/tuo/identity/identity.key.pub
# put the value in .env as TUO_IDENTITY_PUBKEY=..., then:
podman compose up -d tuo-server
```

Until then the gateway refuses every relay hello (chat, rooms, parties). Staff handles in `.env`
(`TUO_DEVELOPER_HANDLES`, `TUO_MODERATOR_HANDLES`) are granted by `podman compose run --rm tuo-migrate -dir
/db/migrations seed-staff`.

Then:

```bash
curl -fsS https://$TUO_DOMAIN/healthz            # the edge
curl -fsS https://$TUO_DOMAIN/v1/health          # the Go account service
curl -fsS https://$TUO_DOMAIN/v1/pubkey          # the identity key the gateway verifies against (= TUO_IDENTITY_PUBKEY)
```

Open `https://$TUO_DOMAIN/play/` and point ARENA2 at your own Daggerfall install. The client built by the edge image
dials this origin alone (`VITE_TUO_GATEWAY_URL`, `VITE_TUO_ACCOUNT_URL`, `VITE_TUO_CHANNEL` in `Containerfile.edge`).

## What runs where

| Service | Image | Port (inside) | Path | State | Quadlet unit | k3s object |
|---|---|---|---|---|---|---|
| edge | Containerfile.edge (nginx + the built client) | 80, 443 | `/` | tls/ | `tuo-gateway` (HAProxy) | Deployment + Service `tuo-gateway` |
| tuo-server | Containerfile.go (`cmd/tuo-server`) | 8080 | `/ws` | PostgreSQL | `tuo-backend` | Deployment `tuo-backend`, container `backend` |
| tuo-account | Containerfile.go (`cmd/tuo-account`) | 8787 | `/v1/` | PostgreSQL, `blobs` + `identity` volumes | `tuo-account` | Deployment + Service `tuo-account` |
| tuo-migrate | Containerfile.go (`cmd/tuo-migrate`), runs once | - | - | - | qa-deploy's `tuo-migrate up` run | ptr-deploy / prod-promote's migrate Job |
| postgres | postgres:18-alpine | 5432 | - | `pgdata` volume | `tuo-postgres` | StatefulSet `tuo-postgres` |
| tuo-partd-rs (profile `partd-rs`) | the Rust daemon's image (`TUO_IMAGE_PARTD_RS`) | unix socket `/run/tuo/partd/1.sock` | - | `partdstate` volume | `tuo-partd-rs@1` | component `partd-rs` (container `partd-1`) |
| relay, account, voice, livekit (profile `backup`) | Containerfile.node, livekit-server:v1.13 | 8787, 8788, 7890, 7880 | `/relay/`, `/account/`, `/voice/`, `/livekit/` | `relaystate`, `accountstate` volumes | none | none |

The compose services connect to PostgreSQL as its owner `tuo` - one trust domain on one box. The Quadlet and k3s
units split the roles (`tuo_app`, `tuo_admin`, the partition owner) and can fetch them from OpenBao.

## The partd-rs profile

`tuo-server` serves its in-process world until the Rust partition daemon runs beside it. Build or load its image
(`TUO_IMAGE_PARTD_RS`, never pulled), point `TUO_CONTENT_DIR` at the content it bakes (outside this repository), set
`TUO_PARTD_DIR=/run/tuo/partd` in `.env`, and run `podman compose --profile partd-rs up -d`. `partd/tunables.json`
is `{}` (every default) until the server ruleset's `foes.partd.*` rows are written there; the daemon refuses to start
without the file.

## The backup profile

The Cloudflare Workers are the game's cold standby, and so are their node copies here: `relay`, `account`, `voice`
and `livekit` run only with `--profile backup`, and the edge routes `/relay/`, `/account/`, `/voice/` and
`/livekit/` only with `TUO_BACKUP=1`. To run them on this box (tuo-infra `docs/SELF-HOST.md` "The Cloudflare backup"
is the whole activation):

```bash
node scripts/gen-keys.mjs >> .env          # the backup's own key pairs, once
# fill LIVEKIT_API_KEY / LIVEKIT_API_SECRET / VOICE_RELAY_SECRET, set TUO_BACKUP=1
COMPOSE_PROFILES=backup podman compose up --build -d
curl -fsS https://$TUO_DOMAIN/account/v1/health ; curl -fsS https://$TUO_DOMAIN/relay/health
```

A client plays on the backup only when it was built with `cloudflare-backup` and `peer-foes` lifted (both are on the client's held-mods
list until then); `TUO_BACKUP=1` bakes the backup's names into the edge's build for exactly
that build. The backup's data is its own: nothing the Go backend stored is in it.

## Service bindings (backup)

The Workers reached each other through Cloudflare service bindings (`RELAY`, `ACCOUNTS`). Under node the hosts build
the same bindings from `RELAY_URL` and `ACCOUNT_URL`: a fetch to a public `https://$TUO_DOMAIN/...` address is
rewritten to the service on the compose network, so the law push (`RELAY_LAW_URL`) and the hidden-seen receipt
(`HIDDEN_SEEN_URL`) work without the containers resolving the public name.

## Backups

`pgdata` (every account, character and world row), `blobs` (saves, realm data, POI assets the database indexes) and
`identity` (the box's signing key: losing it mints a new one and signs everyone out) are the Go backend's volumes.
Dump PostgreSQL with `pg_dump` and copy `blobs` and `identity` in the same window, so the blob index and the blobs
agree. The backup profile adds `accountstate` and `relaystate` (sqlite: copy under `sqlite3 .backup` or while the
service is stopped). NVMe-to-NVMe is not off-site.

## Firewall

In: 80/tcp and 443/tcp (the edge). With the backup's LiveKit: 7881/tcp and 50000-50100/udp, straight to the box -
never behind TLS. Nothing else. The services listen only on the compose network.
