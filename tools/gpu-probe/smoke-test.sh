#!/bin/bash
# Standalone GPU smoke test for the tuo-gpu-probe image - confirms Chromium gets a real
# hardware-accelerated WebGL context (not SwiftShader) before trusting a full probe run.
# Run via: ./tools/gpu-probe/run-gpu-probe.sh tools/gpu-probe/smoke-test.sh
# Expect: WEBGL_INFO: {"webgl":true,"vendor":"...Microsoft Corporation...",
#         "renderer":"ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 4070 Ti), ...)"}
# A renderer string containing "SwiftShader" or "llvmpipe" means GPU passthrough did NOT take -
# recheck the /usr/lib/wsl mount (must be the whole dir, see run-gpu-probe.sh's own comment) and
# the --device /dev/dxg flag before trusting any probe run against this image.
set -x
export LD_LIBRARY_PATH=/usr/lib/wsl/lib:/usr/lib/wsl/drivers
export GALLIUM_DRIVER=d3d12
export MESA_LOADER_DRIVER_OVERRIDE=d3d12
export MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA
export LIBGL_ALWAYS_SOFTWARE=0
node -e "
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=gl-egl', '--disable-gpu-sandbox', '--no-sandbox', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage();
  await page.goto('about:blank');
  const info = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { webgl: false };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      webgl: true,
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    };
  });
  console.log('WEBGL_INFO:', JSON.stringify(info));
  await browser.close();
})().catch((e) => { console.error('ERR:', e.message); process.exit(1); });
"
