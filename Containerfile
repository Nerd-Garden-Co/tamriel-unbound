# GPU-PROBE IMAGE: real hardware-accelerated headless Chromium for TUO's chargen/world video
# probes (tools/chargenRealBootProbe.mjs, tools/chargenVideoProbe.mjs, tools/firstHourProbe.mjs),
# replacing SwiftShader (software rendering, ~10-50x slower than the user's actual RTX 4070 Ti, and
# the root cause of the long real-ARENA2 probe runs this session). CONFIRMED WORKING 2026-10-26:
# Chromium's ANGLE backend reports a real "D3D12 (NVIDIA GeForce RTX 4070 Ti)" WebGL renderer
# through this image. See tools/gpu-probe/README.md for the full story of what made it work
# (the short version: mount the WHOLE /usr/lib/wsl directory, not just .../lib - the NVIDIA DXCore
# driver DLLs Mesa's d3d12 Gallium driver needs at runtime live in the SIBLING .../drivers/
# directory - and pass --device /dev/dxg, the actual DXCore device, not just /dev/dri which WSL2
# reports as a generic faux_driver DRM node Mesa's loader can't use).
#
# BUILD (from INSIDE the WSL VM, not a Windows git-bash /c/ path - podman's Containerfile lookup
# breaks on git-bash paths per this project's own podman notes):
#   podman machine ssh podman-machine-default
#   cd /mnt/d/Daggerfall-Project/daggerfall-js-source-gh
#   podman build -t tuo-gpu-probe -f Containerfile .
# RUN: see tools/gpu-probe/run-gpu-probe.sh - it wires every mount/device/env item above; do not
#      hand-roll a `podman run` without reading it first.

FROM node:22-bookworm-slim

# Mesa's D3D12/dozen Vulkan-on-D3D12 stack (mesa-vulkan-drivers) plus the GL dispatch libraries
# Chromium's ANGLE backend needs (libgl1, libegl1, libgbm1) and vainfo/glxinfo for diagnostics.
RUN apt-get update && apt-get install -y --no-install-recommends \
    mesa-vulkan-drivers libgl1 libegl1 libgbm1 libglx-mesa0 \
    mesa-utils vainfo \
    # Chromium's own headless runtime deps (the standard Playwright-on-Debian list)
    libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libxss1 libpango-1.0-0 libcairo2 \
    libasound2 fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund \
    && npx playwright install chromium --with-deps || npx playwright install chromium

COPY . .

# MESA-D3D12: force the Mesa D3D12 ICD and point its dxcore loader at WSL's bind-mounted driver
# libs; LIBGL_ALWAYS_SOFTWARE is explicitly OFF here (unlike the swiftshader path the probes use
# today) - this is the whole point of the image. VK_ICD_FILENAMES is set by mesa-vulkan-drivers'
# own postinst; no override needed as long as /dev/dri/renderD128 is passed through at `podman run`.
ENV LIBGL_ALWAYS_SOFTWARE=0 \
    MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA \
    GALLIUM_DRIVER=d3d12

ENTRYPOINT ["node"]
