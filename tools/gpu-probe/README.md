# TUO GPU Probe — real hardware-accelerated headless Chromium for ARENA2 video probes

Built 2026-10-26 to replace SwiftShader (software rendering) with the host's real RTX 4070 Ti for
`tools/chargenRealBootProbe.mjs`, `tools/chargenVideoProbe.mjs`, `tools/firstHourProbe.mjs` and any
future Playwright probe that needs to render the real ARENA2-backed game, not just drive its DOM.

## Why this exists

SwiftShader (CPU WebGL) is ~10-50x slower than the user's actual GPU. A real-ARENA2 chargen probe
run through it routinely hit the 500-900s tool timeout before even finishing character creation.
The same probe through this image finishes end-to-end (race → ... → post-chargen handoff + 8
position samples) in under 3 minutes, with real painted frames (confirmed by extracting a video
frame and vision-checking it: full province map, UI panels, fonts all correctly rendered — not a
WebGL micro-benchmark, the actual game).

## Quick start

```bash
# One-time: build the image (run FROM INSIDE the WSL VM, not Windows git-bash — podman's
# Containerfile path lookup breaks on git-bash /c/ paths)
podman machine ssh podman-machine-default
cd /mnt/d/Daggerfall-Project/daggerfall-js-source-gh
podman build -t tuo-gpu-probe -f Containerfile .

# Smoke test (confirms real GPU, not SwiftShader/llvmpipe, before trusting a probe run)
bash tools/gpu-probe/run-gpu-probe.sh tools/gpu-probe/smoke-test.sh
# Expect: WEBGL_INFO: {"webgl":true,...,"renderer":"ANGLE (Microsoft Corporation,
#          D3D12 (NVIDIA GeForce RTX 4070 Ti), OpenGL ES 3.1)"}

# Run a real probe with GPU acceleration
GPU=1 bash tools/gpu-probe/run-gpu-probe.sh tools/chargenRealBootProbe.mjs
# Output lands in tools/out/ on the HOST (tools/ is the one live-mounted subtree).
```

Run everything from inside `podman machine ssh podman-machine-default`, cd'd to the `/mnt/d/...`
mirror of this repo — not from the Windows-side git-bash terminal.

## What actually made GPU passthrough work (so nobody re-discovers this the hard way)

1. **`nvidia-container-toolkit` + a generated CDI spec**, installed ONCE on the podman machine:
   ```bash
   sudo curl -s -L https://nvidia.github.io/libnvidia-container/stable/rpm/nvidia-container-toolkit.repo \
     -o /etc/yum.repos.d/nvidia-container-toolkit.repo
   sudo dnf install -y nvidia-container-toolkit
   sudo nvidia-ctk cdi generate --output=/etc/cdi/nvidia.yaml
   ```
   This is a one-time setup step on `podman-machine-default` — it does NOT need repeating per
   image build or per probe run, but a fresh `podman machine init` elsewhere would need it again.

2. **Mount the WHOLE `/usr/lib/wsl` directory, not just `/usr/lib/wsl/lib`.** The generic WSL2
   D3D12 bridge libs (`libd3d12.so`, `libdxcore.so`) live in `.../lib`, but the actual NVIDIA
   DXCore driver DLLs Mesa's d3d12 Gallium driver loads at runtime live in a SIBLING directory,
   `/usr/lib/wsl/drivers/nv_dispi.*/`. `LD_LIBRARY_PATH` must include both:
   `/usr/lib/wsl/lib:/usr/lib/wsl/drivers`. Mounting only `.../lib` leaves EGL unable to
   initialize ANY platform (GBM/Wayland/X11/Surfaceless/Device all fail `EGL_NOT_INITIALIZED`)
   even with every Mesa env var set correctly — this was the single biggest time sink this
   session and looks like a Mesa/driver bug, not a flag you forgot.

3. **`--device /dev/dxg`, not `/dev/dri/renderD128`.** The generic DRM render node WSL2 exposes
   reports `DRIVER=faux_driver` under `/sys/class/drm/*/device/uevent` and Mesa's ordinary DRI2
   loader can't use it. The real paravirtualized D3D12 device is `/dev/dxg`. Pass both — `/dev/dri`
   doesn't hurt and is needed for VA-API — but `/dev/dxg` is the one that actually matters.

4. **Mesa env vars, all together:** `GALLIUM_DRIVER=d3d12`, `MESA_LOADER_DRIVER_OVERRIDE=d3d12`,
   `MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA`, `LIBGL_ALWAYS_SOFTWARE=0`.

5. **Chromium flags:** `--use-gl=angle --use-angle=gl-egl` (NOT `--use-angle=vulkan` — Mesa's
   Vulkan-on-D3D12 driver, "dzn"/Dozen, isn't packaged in Debian bookworm and is documented
   elsewhere to SIGSEGV under WSLg+NVIDIA at `vkCreateDevice`; the GL-over-D3D12 path is the
   stable one). `--disable-gpu-sandbox --ignore-gpu-blocklist` round it out.

6. **Don't bind-mount the whole Windows-checked-out project over `/app`.** `node_modules` built on
   Windows carries Windows-native binary addons (vite's `rolldown` dependency in particular); a
   Linux container loading them fails with `Cannot find native binding ... binding-linux-x64-gnu`.
   The image's own `COPY . .` + an `npm install` run INSIDE the Linux container builds the right
   native bindings; only `tools/` (the probe scripts + their `tools/out/` output dir) is live
   bind-mounted on top, so editing a probe doesn't need an image rebuild but changing game SOURCE
   under `src/` does.

## Files

- `Containerfile` (project root) — `node:22-bookworm-slim` + Mesa/Vulkan/Chromium runtime deps +
  Playwright's own Chromium download; `COPY . .` + `npm install` bake in a Linux-native
  `node_modules`.
- `.dockerignore` (project root) — excludes `node_modules`, `.git`, ARENA2 data, build output.
- `run-gpu-probe.sh` — the one script to actually launch a probe; wires every mount/device/env
  item above. `GPU=1` is read by `chargenRealBootProbe.mjs` itself (its own three-way branch:
  `HEADED` / `GPU` / default-swiftshader) and must be forwarded into the container, which this
  script does via `-e GPU="${GPU:-}"`.
- `smoke-test.sh` — minimal WebGL renderer-string check; run this FIRST after any image rebuild
  or host driver update, before trusting a full probe run's timing/results.

## Known gaps / next steps

- ~~`overlayKind()` returned "Object"~~ — RESOLVED 2026-10-26: added `window.__topWindow` (sibling
  to `window.__overlayWindow`) to `src/scenes/worldModes.js` and dumped the live object's keys. It
  IS a real plain-object window (`src/systems/chargenSession.js`'s intentional `levelingPrompt`
  marker object for the post-chargen "HOW WILL YOU GROW?" leveling-method picker) — not a probe
  bug, not a stray overlay. The check already correctly passes since "Object" isn't in its
  forbidden-name regex; this was just unverified until the `__topWindow` dump proved it.
- The image has not yet been run against `tools/firstHourProbe.mjs` or `tools/chargenVideoProbe.mjs`
  (the ARENA2-free synthetic probe needs no GPU at all and should keep running on the plain
  Node/Playwright path for quick iteration — see the top-level skill's "three coverage levels"
  guidance).
- `nvidia-container-toolkit` + the CDI spec are installed on THIS machine's `podman-machine-default`
  only. A fresh machine or a different dev box needs the one-time setup in step 1 above repeated.
- Full `node tools/testShards.mjs 1/1` run confirmed the `worldModes.js` addition caused ZERO new
  failures (`git stash` comparison showed the 715 pre-existing `not ok` lines are baseline doc-audit
  / manifest-consistency checks unrelated to probe surfaces). The suite only runs reliably in a
  REAL foreground terminal call — any background invocation of this specific command fails
  immediately with "stdin is not a tty" regardless of `< /dev/null` redirection; it needs an actual
  TTY, not just non-interactive stdin.
