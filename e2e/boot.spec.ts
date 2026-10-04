import { expect, FRAME_MS, test } from "./fixtures";

test.describe("first load", () => {
  test("shows a loader, then reveals the card and controls", async ({
    globe,
  }) => {
    await globe.open();
    const { page } = globe;

    // Before any frame renders, only the loader is up.
    await expect(page.locator("#loading")).not.toHaveClass(/hidden/);
    await expect(page.locator("#title")).toBeHidden();
    await expect(page.locator("#hint")).toBeHidden();

    await globe.play(FRAME_MS * 6);

    await expect(page.locator("#loading")).toHaveClass(/hidden/);
    await expect(page.locator("#title")).toHaveText(
      "Season's Greetings from Oxford",
    );
    await expect(page.locator("#hint")).toBeVisible();
    for (const button of [
      globe.shakeButton,
      globe.viewButton,
      globe.soundButton,
    ]) {
      await expect(button).toBeVisible();
      await expect(button).toBeEnabled();
    }
  });

  test("controls stay hidden until the card is revealed", async ({ globe }) => {
    await globe.open();
    await expect(globe.page.locator("#controls")).toBeHidden({ timeout: 1000 });
  });

  test("the canvas fills the viewport", async ({ globe }) => {
    await globe.openAndFinishIntro();
    const viewport = globe.page.viewportSize();
    const box = await globe.canvas.boundingBox();
    expect(box?.width).toBeCloseTo(viewport?.width ?? 0, 0);
    expect(box?.height).toBeCloseTo(viewport?.height ?? 0, 0);
  });

  test("picks the right quality profile for the device", async ({
    globe,
    isMobile,
  }) => {
    await globe.open();
    const quality = await globe.page.evaluate(() => window.__snowGlobe.quality);
    expect(quality.mobile).toBe(isMobile);
    expect(quality.snowCount).toBe(isMobile ? 1400 : 3200);
    expect((await globe.snowStats()).count).toBe(quality.snowCount);
  });
});

test.describe("at native resolution", () => {
  // Opt back into real pixels for the one check that looks at the picture.
  test.use({ deviceScaleFactor: 1 });

  test("renders a lit, detailed scene rather than a blank canvas", async ({
    globe,
  }) => {
    await globe.openAndFinishIntro();
    const frame = await globe.sampleFrame();
    // A black or single-colour canvas would mean WebGL or the scene failed.
    expect(frame.meanLuminance).toBeGreaterThan(10);
    expect(frame.distinctColours).toBeGreaterThan(40);
  });
});
