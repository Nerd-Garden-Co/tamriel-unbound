# One Go command of the backend (tuo-server, tuo-account, tuo-migrate, tuo-admin) from the private backend-go tree,
# CGO off. The partition daemon is the Rust tuo-partd-rs, whose image is built outside this file (compose profile
# partd-rs); until it runs, tuo-server serves its in-process world (TUO_SIMULATE=1).
ARG GO_IMAGE=docker.io/library/golang:1.27-alpine
FROM ${GO_IMAGE} AS build
ARG TUO_CMD=tuo-server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOFLAGS=-trimpath go build -ldflags="-s -w" -o /out/${TUO_CMD} ./cmd/${TUO_CMD}

FROM docker.io/library/alpine:3.21
ARG TUO_CMD=tuo-server
# The state directories exist in the image owned by uid 9000, so a fresh named volume mounted over each starts out
# writable by the service and nobody else (the identity key's directory 0700).
RUN apk add --no-cache ca-certificates wget tini && adduser -D -u 9000 tuo \
    && mkdir -p /var/lib/tuo/blobs /var/lib/tuo/identity /run/tuo/partd \
    && chown -R tuo:tuo /var/lib/tuo /run/tuo && chmod 0700 /var/lib/tuo/identity
COPY --from=build /out/${TUO_CMD} /usr/local/bin/tuo-service
COPY --from=build /src/db/migrations /db/migrations
USER tuo
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/tuo-service"]
