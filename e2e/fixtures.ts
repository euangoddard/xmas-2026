import { test as base, expect, type Page } from "@playwright/test";
import type { SnowGlobeHook } from "../src/testHook";

// Timings baked into main.ts / cameraModes.ts that the tests step over.
export const INTRO_DELAY_MS = 2600;
export const TWEEN_MS = 1400;
export const HINT_HIDE_MS = 8000;
export const FRAME_MS = 16;
/** The render loop clamps dt to 50 ms, so that's the coarsest useful step. */
export const MAX_STEP_MS = 50;

type HookState = ReturnType<SnowGlobeHook["state"]>;

/**
 * Drives the page on Playwright's fake clock. setTimeout, requestAnimationFrame
 * and performance.now are all virtual, so the render loop only advances when a
 * test says so and a minute of play costs only as long as the frames take to
 * render — nothing waits on the wall clock.
 */
export class Globe {
  readonly errors: string[] = [];

  constructor(readonly page: Page) {
    page.on("pageerror", (err) =>
      this.errors.push(`pageerror: ${err.message}`),
    );
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        this.errors.push(`console.error: ${msg.text()}`);
      }
    });
  }

  async open(): Promise<void> {
    // Install paused, so virtual time only moves when a test advances it.
    await this.page.clock.install({ time: 0 });
    await this.page.clock.pauseAt(1);
    await this.page.goto("/");
    // Poll on a real interval: rAF polling would wait on the paused clock.
    await this.page.waitForFunction(() => "__snowGlobe" in window, null, {
      polling: 50,
    });
  }

  /** Step the simulation frame by frame (runs every rAF and timer due). */
  async play(ms: number): Promise<void> {
    await this.page.clock.runFor(ms);
  }

  /**
   * Fast simulation for long stretches of play: one rendered frame per 50 ms
   * of virtual time, the most the loop will integrate in a single step.
   */
  async simulate(ms: number): Promise<void> {
    for (let elapsed = 0; elapsed < ms; elapsed += MAX_STEP_MS) {
      await this.page.clock.fastForward(MAX_STEP_MS);
    }
  }

  /** Jump the clock, firing due timers once; then render a frame or two. */
  async skip(ms: number): Promise<void> {
    await this.page.clock.fastForward(ms);
    await this.play(FRAME_MS * 2);
  }

  /** Open the page and play through the reveal and the intro fly-in. */
  async openAndFinishIntro(): Promise<void> {
    await this.open();
    await this.play(FRAME_MS * 6);
    await this.skip(INTRO_DELAY_MS);
    await this.skip(TWEEN_MS);
  }

  state(): Promise<HookState> {
    return this.page.evaluate(() => window.__snowGlobe.state());
  }

  snowStats(): Promise<ReturnType<SnowGlobeHook["snowStats"]>> {
    return this.page.evaluate(() => window.__snowGlobe.snowStats());
  }

  sampleFrame(): Promise<ReturnType<SnowGlobeHook["sampleFrame"]>> {
    return this.page.evaluate(() => window.__snowGlobe.sampleFrame());
  }

  get shakeButton() {
    return this.page.locator("#shake");
  }
  get viewButton() {
    return this.page.locator("#view");
  }
  get soundButton() {
    return this.page.locator("#sound");
  }
  get canvas() {
    return this.page.locator("#scene");
  }

  /** Drag across the middle of the canvas with the mouse or a finger. */
  async drag(dx: number, dy: number): Promise<void> {
    const box = await this.canvas.boundingBox();
    if (!box) {
      throw new Error("canvas has no bounding box");
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const steps = 10;
    const isTouch = await this.page.evaluate(
      () => navigator.maxTouchPoints > 0,
    );
    if (isTouch) {
      // Real touch input via CDP, so Chromium derives genuine pointer events.
      const cdp = await this.page.context().newCDPSession(this.page);
      const touch = (
        type: "touchStart" | "touchMove" | "touchEnd",
        px: number,
        py: number,
      ) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py }],
        });
      await touch("touchStart", x, y);
      for (let i = 1; i <= steps; i++) {
        await touch("touchMove", x + (dx * i) / steps, y + (dy * i) / steps);
        await this.play(FRAME_MS);
      }
      await touch("touchEnd", x + dx, y + dy);
      await cdp.detach();
    } else {
      await this.page.mouse.move(x, y);
      await this.page.mouse.down();
      for (let i = 1; i <= steps; i++) {
        await this.page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
        await this.play(FRAME_MS);
      }
      await this.page.mouse.up();
    }
  }
}

declare global {
  interface Window {
    __snowGlobe: SnowGlobeHook;
  }
}

export const test = base.extend<{ globe: Globe }>({
  globe: async ({ page }, use) => {
    const globe = new Globe(page);
    await use(globe);
    // Every happy path should be free of runtime errors.
    expect(globe.errors, "page errors during the test").toEqual([]);
  },
});

export { expect };
