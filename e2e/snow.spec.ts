import { expect, test } from "./fixtures";

test.describe("snow", () => {
  test.beforeEach(async ({ globe }) => {
    await globe.openAndFinishIntro();
  });

  test("keeps falling inside the glass", async ({ globe }) => {
    const before = await globe.snowStats();
    await globe.simulate(5000);
    const stats = await globe.snowStats();
    expect(stats.invalid).toBe(0);
    expect(stats.outsideGlass).toBe(0);
    expect(stats.minY).toBeGreaterThanOrEqual(0);
    expect(stats.count).toBe(before.count);
  });

  test("shake swirls the snow, which then settles", async ({ globe }) => {
    expect((await globe.state()).swirl).toBe(0);
    await globe.shakeButton.click();
    await globe.play(32);
    expect((await globe.state()).swirl).toBeGreaterThan(0.9);

    await globe.simulate(1000);
    const mid = (await globe.state()).swirl;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(0.9);

    // Swirl decays at 0.35/s, so it's gone within three seconds.
    await globe.simulate(2000);
    expect((await globe.state()).swirl).toBe(0);

    const stats = await globe.snowStats();
    expect(stats.invalid).toBe(0);
    expect(stats.outsideGlass).toBe(0);
  });

  test("repeated shaking keeps the snow in bounds", async ({ globe }) => {
    for (let i = 0; i < 10; i++) {
      await globe.shakeButton.click();
      await globe.simulate(300);
      const stats = await globe.snowStats();
      expect(stats.invalid).toBe(0);
      expect(stats.outsideGlass).toBe(0);
    }
  });
});
