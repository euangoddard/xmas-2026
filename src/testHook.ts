// Read-only window into the running scene for the Playwright E2E suite.
// Only compiled in for `vite build --mode e2e`; production builds drop it.

import type * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { AudioManager } from "./audio/AudioManager";
import type { CameraModes } from "./cameraModes";
import { GLOBE_CENTER_Y, GLOBE_RADIUS } from "./scene/constants";
import type { Snow } from "./scene/Snow";
import { quality } from "./util/device";

interface HookDeps {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  cameraModes: CameraModes;
  snow: Snow;
  audio: AudioManager;
  render: () => void;
  frames: () => number;
}

function createHook(deps: HookDeps) {
  const { renderer, camera, controls, cameraModes, snow, audio } = deps;

  return {
    quality,
    state() {
      const p = camera.position;
      const t = controls.target;
      return {
        view: cameraModes.current,
        camera: { x: p.x, y: p.y, z: p.z },
        target: { x: t.x, y: t.y, z: t.z },
        horizontalRadius: Math.hypot(p.x - t.x, p.z - t.z),
        distance: p.distanceTo(t),
        azimuth: Math.atan2(p.x - t.x, p.z - t.z),
        aspect: camera.aspect,
        autoRotate: controls.autoRotate,
        swirl: snow.swirl,
        audioMuted: audio.muted,
        audioState: audio.contextState,
        frames: deps.frames(),
        drawingBuffer: {
          width: renderer.domElement.width,
          height: renderer.domElement.height,
        },
      };
    },
    // How well the flakes are behaving: all finite, above ground, inside glass.
    snowStats() {
      const arr = snow.points.geometry.attributes.position?.array ?? [];
      let invalid = 0;
      let outsideGlass = 0;
      let minY = Number.POSITIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < arr.length; i += 3) {
        const x = arr[i] as number;
        const y = arr[i + 1] as number;
        const z = arr[i + 2] as number;
        if (!Number.isFinite(x + y + z)) {
          invalid++;
          continue;
        }
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        if (Math.hypot(x, y - GLOBE_CENTER_Y, z) > GLOBE_RADIUS + 1e-3) {
          outsideGlass++;
        }
      }
      return { count: arr.length / 3, invalid, outsideGlass, minY, maxY };
    },
    // Render a frame and read it back in the same task, before the drawing
    // buffer is cleared, to check the canvas actually shows something.
    sampleFrame() {
      deps.render();
      const gl = renderer.getContext();
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const px = new Uint8Array(4);
      const colours = new Set<number>();
      let lumSum = 0;
      const grid = 24;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const x = Math.floor(((gx + 0.5) / grid) * w);
          const y = Math.floor(((gy + 0.5) / grid) * h);
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const [r, g, b] = px as unknown as [number, number, number];
          lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          colours.add((r >> 3) | ((g >> 3) << 5) | ((b >> 3) << 10));
        }
      }
      return {
        meanLuminance: lumSum / (grid * grid),
        distinctColours: colours.size,
      };
    },
  };
}

export type SnowGlobeHook = ReturnType<typeof createHook>;

export function installTestHook(deps: HookDeps): void {
  (window as unknown as { __snowGlobe: SnowGlobeHook }).__snowGlobe =
    createHook(deps);
}
