import { expect, test } from "./fixtures";

test.describe("direct manipulation", () => {
  test.beforeEach(async ({ globe }) => {
    await globe.openAndFinishIntro();
  });

  test("dragging spins the globe and stops the idle spin", async ({
    globe,
  }) => {
    const before = await globe.state();
    await globe.drag(200, 0);
    await globe.simulate(1000);
    const after = await globe.state();
    expect(after.autoRotate).toBe(false);
    const dragged = Math.abs(after.azimuth - before.azimuth);
    expect(dragged).toBeGreaterThan(0.2);

    // With the idle spin off, damping brings the camera to rest.
    await globe.simulate(4000);
    const settled = await globe.state();
    await globe.simulate(1000);
    const drift = Math.abs((await globe.state()).azimuth - settled.azimuth);
    expect(drift).toBeLessThan(dragged * 0.01);
  });

  test("can't drag the camera under the base", async ({ globe }) => {
    await globe.drag(0, -600);
    await globe.drag(0, -600);
    await globe.simulate(1500);
    const { camera, target } = await globe.state();
    // OrbitControls clamps the polar angle at 0.52π: just below the horizon.
    const polar = Math.atan2(
      Math.hypot(camera.x - target.x, camera.z - target.z),
      camera.y - target.y,
    );
    expect(polar).toBeLessThanOrEqual(Math.PI * 0.52 + 1e-3);
  });

  test("scrolling zooms within limits", async ({ globe, isMobile }) => {
    test.skip(isMobile, "no scroll wheel on touch devices");
    const box = await globe.canvas.boundingBox();
    await globe.page.mouse.move(
      (box?.x ?? 0) + (box?.width ?? 0) / 2,
      (box?.y ?? 0) + (box?.height ?? 0) / 2,
    );
    const start = (await globe.state()).distance;

    await globe.page.mouse.wheel(0, 400);
    await globe.simulate(1000);
    const out = (await globe.state()).distance;
    expect(out).toBeGreaterThan(start);

    // Each 1000px notch zooms by roughly a third; a dozen overshoots both ends.
    for (let i = 0; i < 12; i++) {
      await globe.page.mouse.wheel(0, 1000);
      await globe.simulate(50);
    }
    await globe.simulate(1500);
    expect((await globe.state()).distance).toBeLessThanOrEqual(34 + 1e-3);

    for (let i = 0; i < 12; i++) {
      await globe.page.mouse.wheel(0, -1000);
      await globe.simulate(50);
    }
    await globe.simulate(1500);
    expect((await globe.state()).distance).toBeGreaterThanOrEqual(2.2 - 1e-3);
  });

  test("view toggle still works after the viewer has spun the globe", async ({
    globe,
  }) => {
    await globe.drag(-150, 40);
    await globe.simulate(500);
    await globe.viewButton.click();
    await globe.skip(1400);
    expect((await globe.state()).view).toBe("aerial");
    await expect(globe.viewButton).toContainText("Go inside");
  });

  test("resizing the window reframes the scene", async ({ globe }) => {
    const { page } = globe;
    const original = page.viewportSize();
    if (!original) {
      throw new Error("no viewport");
    }
    // Rotate: swap width and height.
    await page.setViewportSize({
      width: original.height,
      height: original.width,
    });
    // Chromium fires `resize` on its next rendering step, so keep frames going.
    await expect
      .poll(async () => {
        await globe.simulate(100);
        return (await globe.state()).aspect;
      })
      .toBeCloseTo(original.height / original.width, 3);
    const box = await globe.canvas.boundingBox();
    expect(box?.width).toBeCloseTo(original.height, 0);
    expect(box?.height).toBeCloseTo(original.width, 0);
  });
});
