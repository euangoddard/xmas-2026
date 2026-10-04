import { GLOBE_CENTER_Y, GLOBE_RADIUS } from "../src/scene/constants";

// Mirrors PRESETS in src/cameraModes.ts: where each view should leave the camera.
export const STREET = { radius: 9.3, y: 5.2, targetY: 2.4, label: "Zoom out" };
export const AERIAL = {
  radius: GLOBE_RADIUS * 2.6,
  y: GLOBE_CENTER_Y + 7,
  targetY: GLOBE_CENTER_Y,
  label: "Go inside",
};
