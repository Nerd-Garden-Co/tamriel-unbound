#!/usr/bin/env bash
# Run a TUO video probe (chargenVideoProbe.mjs / chargenRealBootProbe.mjs / firstHourProbe.mjs)
# inside the tuo-gpu-probe image with REAL GPU passthrough - no SwiftShader. Run this from INSIDE
# the podman-machine-default WSL VM (podman machine ssh podman-machine-default), not from Windows
# git-bash - podman's bind-mount source paths need to be real Linux paths (/mnt/d/..., /dev/dri),
# which git-bash's path translation breaks.
#
# Usage: ./tools/gpu-probe/run-gpu-probe.sh tools/chargenRealBootProbe.mjs
#
# CONFIRMED WORKING 2026-10-26: inside this exact container, with these exact mounts/env, Chromium's
# ANGLE backend reports `renderer: ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 4070 Ti),
# OpenGL ES 3.1)` for a real WebGL2 context - genuine hardware acceleration, not SwiftShader.
set -euo pipefail

PROBE="${1:?usage: run-gpu-probe.sh <tools/someProbe.mjs>}"
IMAGE=tuo-gpu-probe
# The player's real ARENA2 install, same env var every existing probe already reads.
ARENA2_HOST="${ARENA2_PATH:-/mnt/e/GOG Galaxy/Daggerfall/arena2}"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# THE MOUNT THAT MATTERS: -v /usr/lib/wsl:/usr/lib/wsl (the WHOLE directory, not just .../lib) -
# confirmed this session that mounting only /usr/lib/wsl/lib leaves EGL/ANGLE unable to initialize
# ANY platform (GBM/Wayland/X11/Surfaceless/Device all fail with EGL_NOT_INITIALIZED) even with every
# GALLIUM_DRIVER/MESA_LOADER_DRIVER_OVERRIDE env var set correctly. The actual NVIDIA DXCore driver
# DLLs Mesa's d3d12 Gallium driver loads at runtime live under /usr/lib/wsl/drivers/nv_dispi.*/, a
# SIBLING of /usr/lib/wsl/lib, not inside it - LD_LIBRARY_PATH must include BOTH.
#
# --device /dev/dxg: the actual DXCore/D3D12 paravirtualized GPU device WSL2 exposes (NOT
#   /dev/dri/renderD128 - that DRM node reports DRIVER=faux_driver and Mesa's generic DRI2 loader
#   can't use it; /dev/dri is still passed for completeness/VA-API but /dev/dxg is the one that
#   actually matters for the D3D12 Gallium driver).
# -v "$PROJECT_DIR/tools":/app/tools: ONLY the tools/ subtree is bind-mounted live (probe scripts,
#   so editing one doesn't need an image rebuild, and tools/out/ so the webm/screenshots land back
#   on the host). The rest of /app comes from the image's own COPY . . snapshot and its own
#   `npm install` run INSIDE the Linux container - confirmed 2026-10-26 that mounting the WHOLE
#   Windows-checked-out project over /app shadows that Linux-native node_modules with the
#   Windows-built one, and vite's rolldown dependency ships platform-specific native bindings
#   (fails with "Cannot find native binding ... @rolldown/binding-linux-x64-gnu" on Windows'
#   binding-wasm32-wasi instead) - src/, vite.config.js etc. are read-only at build time and don't
#   need live-editing for a probe to see them; re-run `podman build` after changing game SOURCE, not
#   after changing a tools/*.mjs probe.
# ARENA2 itself is NOT copied anywhere - vite.config.js reads ARENA2_PATH directly as its serve
#   root (confirmed: `const root = process.env.ARENA2_PATH || ...`), so the mounted real install is
#   pointed to straight away; no public/arena2 junction trick needed inside the container (that
#   trick exists elsewhere only for a browser that can't drive a native file picker).
#
# ENTRYPOINT is `node`, so a .mjs probe runs directly; a .sh helper (e.g. smoke-test.sh) needs
# `bash` as the explicit entrypoint override - detected here by file extension.
ENTRYPOINT_ARGS=()
case "$PROBE" in
  *.sh) ENTRYPOINT_ARGS=(--entrypoint bash) ;;
esac

podman run --rm \
  --device /dev/dxg \
  --device /dev/dri \
  -v /usr/lib/wsl:/usr/lib/wsl:ro \
  -e LD_LIBRARY_PATH=/usr/lib/wsl/lib:/usr/lib/wsl/drivers \
  -e GALLIUM_DRIVER=d3d12 \
  -e MESA_LOADER_DRIVER_OVERRIDE=d3d12 \
  -e MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA \
  -e LIBGL_ALWAYS_SOFTWARE=0 \
  -e GPU="${GPU:-}" \
  -e HEADED="${HEADED:-}" \
  -e LAPS="${LAPS:-}" \
  -e SCENES="${SCENES:-}" \
  -e SECONDS="${SECONDS:-}" \
  -e PROBE_SECONDS="${PROBE_SECONDS:-}" \
  -v "$PROJECT_DIR/tools":/app/tools \
  -v "$ARENA2_HOST":/arena2-data:ro \
  -e ARENA2_PATH=/arena2-data \
  -w /app \
  "${ENTRYPOINT_ARGS[@]}" \
  "$IMAGE" \
  "$PROBE"
