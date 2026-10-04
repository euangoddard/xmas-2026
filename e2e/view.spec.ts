import { expect, TWEEN_MS, test } from "./fixtures";
import { AERIAL, STREET } from "./presets";

test.describe("view toggle", () => {
  test.beforeEach(async ({ globe }) => {
    await globe.openAndFinishIntro();
  });

  test("zooms out to the whole globe and back inside", async ({ globe }) => {
    await globe.viewButton.click();
    await expect(globe.viewButton).toContainText(AERIAL.label);
    await globe.skip(TWEEN_MS);

    let state = await globe.state();
    expect(state.view).toBe("aerial");
    expect(state.horizontalRadius).toBeCloseTo(AERIAL.radius, 1);
    expect(state.camera.y).toBeCloseTo(AERIAL.y, 1);
    expect(state.target.y).toBeCloseTo(AERIAL.targetY, 2);

    await globe.viewButton.click();
    await expect(globe.viewButton).toContainText(STREET.label);
    await globe.skip(TWEEN_MS);

    state = await globe.state();
    expect(state.view).toBe("street");
    expect(state.horizontalRadius).toBeCloseTo(STREET.radius, 1);
    expect(state.camera.y).toBeCloseTo(STREET.y, 1);
  });

  test("keeps facing the same way when changing view", async ({ globe }) => {
    // Turn to an arbitrary bearing first so this isn't the default angle.
    await globe.drag(180, 0);
    await globe.simulate(1500); // let damping settle
    const before = (await globe.state()).azimuth;

    await globe.viewButton.click();
    await globe.skip(TWEEN_MS);
    expect((await globe.state()).azimuth).toBeCloseTo(before, 1);
  });

  test("keeps idly spinning after a view change", async ({ globe }) => {
    await globe.viewButton.click();
    await globe.skip(TWEEN_MS);
    expect((await globe.state()).autoRotate).toBe(true);
  });

  test("a quick double tap ends up back inside", async ({ globe }) => {
    await globe.viewButton.click();
    await globe.play(TWEEN_MS / 3); // part-way out
    await globe.viewButton.click();
    await globe.skip(TWEEN_MS);

    const state = await globe.state();
    expect(state.view).toBe("street");
    await expect(globe.viewButton).toContainText(STREET.label);
    expect(state.horizontalRadius).toBeCloseTo(STREET.radius, 1);
    expect(state.camera.y).toBeCloseTo(STREET.y, 1);
  });

  test("a quick double tap keeps the idle spin", async ({ globe }) => {
    await globe.viewButton.click();
    await globe.play(TWEEN_MS / 3); // part-way out
    await globe.viewButton.click();
    await globe.skip(TWEEN_MS);

    expect((await globe.state()).autoRotate).toBe(true);
  });

  test("survives many toggles in a row", async ({ globe }) => {
    for (let i = 0; i < 8; i++) {
      await globe.viewButton.click();
      await globe.play(200);
    }
    await globe.skip(TWEEN_MS);
    const state = await globe.state();
    // Eight toggles from street lands back on street.
    expect(state.view).toBe("street");
    await expect(globe.viewButton).toContainText(STREET.label);
    expect(state.horizontalRadius).toBeCloseTo(STREET.radius, 1);
  });
});
