import { expect, test } from "./fixtures";

test.describe("sound", () => {
  test.beforeEach(async ({ globe }) => {
    await globe.openAndFinishIntro();
  });

  test("is off until asked for, without creating an AudioContext", async ({
    globe,
  }) => {
    const state = await globe.state();
    expect(state.audioMuted).toBe(true);
    expect(state.audioState).toBeNull();
    await expect(globe.soundButton).toHaveAttribute("aria-pressed", "false");
  });

  test("turns on and starts the music", async ({ globe }) => {
    await globe.soundButton.click();
    await globe.simulate(1000);
    const state = await globe.state();
    expect(state.audioMuted).toBe(false);
    expect(state.audioState).toBe("running");
    await expect(globe.soundButton).toHaveAttribute("aria-pressed", "true");
  });

  test("turns back off again", async ({ globe }) => {
    await globe.soundButton.click();
    await globe.simulate(500);
    await globe.soundButton.click();
    await globe.simulate(500);
    expect((await globe.state()).audioMuted).toBe(true);
    await expect(globe.soundButton).toHaveAttribute("aria-pressed", "false");
  });

  // Like the view button, the label names the action; the icon the state.
  test("the button shows what a tap will do", async ({ globe }) => {
    const icon = globe.soundButton.locator(".btn__icon");
    const label = globe.soundButton.locator(".btn__label");
    await expect(icon).toHaveText("🔇");
    await expect(label).toHaveText("Sound on");

    await globe.soundButton.click();
    await expect(icon).toHaveText("🔊");
    await expect(label).toHaveText("Sound off");
  });

  test("the button reads the same after switching on and off", async ({
    globe,
  }) => {
    const initial = await globe.soundButton.textContent();
    await globe.soundButton.click();
    await globe.soundButton.click();
    await expect(globe.soundButton).toHaveText(initial ?? "");
  });

  test("shake jingles with sound on and keeps playing", async ({ globe }) => {
    await globe.soundButton.click();
    for (let i = 0; i < 3; i++) {
      await globe.shakeButton.click();
      await globe.simulate(400);
    }
    // Long enough for the music scheduler to queue several bars.
    await globe.simulate(10_000);
    expect((await globe.state()).audioState).toBe("running");
  });
});
