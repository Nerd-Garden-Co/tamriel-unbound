#!/bin/sh
# Run by the nginx image's entrypoint before nginx starts. The backup's routes name relay, account, voice and livekit,
# which resolve only while the backup profile runs, and nginx refuses to start on an upstream it cannot resolve - so
# they are switched in only when TUO_BACKUP=1.
set -eu
if [ "${TUO_BACKUP:-0}" = 1 ]; then
    cp /etc/nginx/tuo-backup.available/backup.conf /etc/nginx/tuo-backup.d/backup.conf
else
    rm -f /etc/nginx/tuo-backup.d/backup.conf
fi
