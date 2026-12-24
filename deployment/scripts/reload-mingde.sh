#!/bin/sh
set -eu
if [ "${RENEWED_LINEAGE:-}" = /etc/letsencrypt/live/world-changsha-mingde.leikunx.com ]; then
  nginx -t
  systemctl reload nginx
fi
