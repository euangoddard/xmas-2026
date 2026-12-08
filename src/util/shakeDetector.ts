// Detects a phone being shaken via the devicemotion API.
//
// iOS 13+ gates motion events behind a permission prompt that must be
// requested from a user gesture, so `enableOnGesture` hooks the first tap.
// Android / other browsers deliver events without a prompt.

type MotionEventCtor = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

const THRESHOLD = 18; // m/s² of acceleration change (gravity excluded by delta)
const COOLDOWN_MS = 1500;

export function createShakeDetector(onShake: () => void): void {
  if (typeof DeviceMotionEvent === "undefined") return;

  let last: { x: number; y: number; z: number } | null = null;
  let lastShake = 0;
  let listening = false;

  const onMotion = (e: DeviceMotionEvent): void => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    if (last) {
      const delta =
        Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
      const now = performance.now();
      if (delta > THRESHOLD && now - lastShake > COOLDOWN_MS) {
        lastShake = now;
        onShake();
      }
    }
    last = { x: a.x, y: a.y, z: a.z };
  };

  const start = (): void => {
    if (listening) return;
    listening = true;
    window.addEventListener("devicemotion", onMotion);
  };

  const needsPermission =
    typeof (DeviceMotionEvent as MotionEventCtor).requestPermission ===
    "function";

  if (!needsPermission) {
    start();
    return;
  }

  // iOS: ask on the first user gesture, then stop listening for gestures.
  const ask = async (): Promise<void> => {
    window.removeEventListener("pointerup", ask);
    try {
      const result = await (
        DeviceMotionEvent as MotionEventCtor
      ).requestPermission!();
      if (result === "granted") start();
    } catch {
      /* permission unavailable (e.g. insecure context) — button still works */
    }
  };
  window.addEventListener("pointerup", ask);
}
