import {
  expect,
  FRAME_MS,
  HINT_HIDE_MS,
  INTRO_DELAY_MS,
  test,
} from "./fixtures";
import { AERIAL, STREET } from "./presets";

test.describe("intro fly-in", () => {
  test("starts on the aerial view, then drifts down to street level", async ({
    globe,
  }) => {
    await globe.open();
    await globe.play(FRAME_MS * 6);

    let state = await globe.state();
    expect(state.view).toBe("aerial");
    expect(state.horizontalRadius).toBeCloseTo(AERIAL.radius, 1);
    expect(state.camera.y).toBeCloseTo(AERIAL.y, 1);
    await expect(globe.viewButton).toContainText(AERIAL.label);

    // Still holding the establishing shot just before the fly-in starts.
    await globe.play(INTRO_DELAY_MS - 500);
    expect((await globe.state()).view).toBe("aerial");

    // Play the fly-in frame by frame and check it descends smoothly.
    await globe.play(500 + FRAME_MS);
    const heights: number[] = [];
    for (let i = 0; i < 12; i++) {
      await globe.play(125);
      heights.push((await globe.state()).camera.y);
    }
    for (let i = 1; i < heights.length; i++) {
      expect(heights[i]).toBeLessThanOrEqual((heights[i - 1] as number) + 1e-6);
    }

    await globe.play(400);
    state = await globe.state();
    expect(state.view).toBe("street");
    expect(state.horizontalRadius).toBeCloseTo(STREET.radius, 1);
    expect(state.camera.y).toBeCloseTo(STREET.y, 1);
    expect(state.target.y).toBeCloseTo(STREET.targetY, 2);
    await expect(globe.viewButton).toContainText(STREET.label);
  });

  test("keeps idly spinning after the fly-in", async ({ globe }) => {
    await globe.openAndFinishIntro();
    const before = await globe.state();
    expect(before.autoRotate).toBe(true);
    await globe.simulate(3000);
    const after = await globe.state();
    expect(after.azimuth).not.toBeCloseTo(before.azimuth, 2);
    expect(after.horizontalRadius).toBeCloseTo(STREET.radius, 1);
  });

  test("fades the drag hint out after a while", async ({ globe }) => {
    await globe.open();
    await globe.play(FRAME_MS * 6);
    const hint = globe.page.locator("#hint");
    await expect(hint).not.toHaveCSS("opacity", "0");
    await globe.skip(HINT_HIDE_MS);
    await expect(hint).toHaveCSS("opacity", "0");
  });
});
