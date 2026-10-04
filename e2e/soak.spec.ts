import { expect, test } from "./fixtures";

// A minute of someone idly playing with the card, compressed: the fake clock
// lets this run at render speed rather than in real time.
test("a minute of play stays smooth and error-free", async ({ globe }) => {
  test.slow();
  await globe.openAndFinishIntro();

  for (let round = 0; round < 6; round++) {
    await globe.shakeButton.click();
    await globe.simulate(3000);
    await globe.viewButton.click();
    await globe.simulate(3000);
    if (round === 2) {
      await globe.soundButton.click();
    }
    await globe.drag(120, 0);
    await globe.simulate(3000);
  }

  const state = await globe.state();
  for (const v of [state.camera.x, state.camera.y, state.camera.z]) {
    expect(Number.isFinite(v)).toBe(true);
  }
  // Six toggles from street: back on street.
  expect(state.view).toBe("street");
  const stats = await globe.snowStats();
  expect(stats.invalid).toBe(0);
  expect(stats.outsideGlass).toBe(0);
});
