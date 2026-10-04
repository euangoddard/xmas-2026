import { defineConfig, devices } from "@playwright/test";

const PORT = 4174;

// Headless Chromium has no GPU: render WebGL on SwiftShader. Audio is allowed
// to start without a gesture so the sound tests don't depend on click timing.
const launchOptions = {
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--autoplay-policy=no-user-gesture-required",
  ],
};

export default defineConfig({
  testDir: "e2e",
  // Software WebGL is slow; one worker per core is plenty and keeps timings sane.
  fullyParallel: true,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions,
  },
  // Game logic doesn't depend on resolution, but SwiftShader's frame cost
  // does: a quarter pixel ratio makes each frame ~6x cheaper. Specs that care
  // about the picture opt back into the device's native ratio.
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        deviceScaleFactor: 0.25,
        launchOptions,
      },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], deviceScaleFactor: 0.25, launchOptions },
    },
  ],
  webServer: {
    // The e2e mode compiles in the window.__snowGlobe test hook.
    command: `vite build --mode e2e --outDir dist-e2e && vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
