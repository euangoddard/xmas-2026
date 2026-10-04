import * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLOBE_CENTER_Y, GLOBE_RADIUS } from "./scene/constants";
import { lerp, tween } from "./util/tween";

export type ViewName = "street" | "aerial";

interface Preset {
  /** How far out the camera orbits, measured on the ground plane. */
  radius: number;
  y: number;
  targetY: number;
  next: string;
}

// Two framings the viewer toggles between: down at street level inside the
// globe, and pulled back to see the whole globe on its base.
//
// The inside view orbits in the lane the layout leaves between the backs of
// the high street and the glass, with the eye just over the shop roofs: down
// at pavement level the terrace is now dense enough that most bearings look
// straight into a wall, and from here the rooflines layer back to the spires
// and the Camera's dome instead.
//
// Radius is deliberately the horizontal one. Given as a straight-line distance
// it shrinks as the eye is raised, which quietly walks the orbit back inside
// the terrace it is supposed to clear.
const PRESETS: Record<ViewName, Preset> = {
  street: { radius: 9.3, y: 5.2, targetY: 2.4, next: "Zoom out" },
  aerial: {
    radius: GLOBE_RADIUS * 2.6,
    y: GLOBE_CENTER_Y + 7,
    targetY: GLOBE_CENTER_Y,
    next: "Go inside",
  },
};

export interface CameraModes {
  toggle: () => string;
  goTo: (name: ViewName, onComplete?: () => void) => void;
  snapTo: (name: ViewName) => void;
  nextLabel: () => string;
  readonly current: ViewName;
}

export function createCameraModes(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
): CameraModes {
  let current: ViewName = "aerial";
  let cancel: (() => void) | null = null;
  // Whether to idle-spin once the camera arrives. Captured only when no move
  // is in flight: mid-move autoRotate is off, and an interrupted move never
  // reaches onComplete to restore it.
  let resumeAutoRotate = controls.autoRotate;

  const azimuth = (): number =>
    Math.atan2(
      camera.position.x - controls.target.x,
      camera.position.z - controls.target.z,
    );

  function destinationFor(name: ViewName): {
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } {
    const p = PRESETS[name];
    const az = azimuth();
    return {
      pos: new THREE.Vector3(
        Math.sin(az) * p.radius,
        p.y,
        Math.cos(az) * p.radius,
      ),
      target: new THREE.Vector3(0, p.targetY, 0),
    };
  }

  function snapTo(name: ViewName): void {
    current = name;
    const dest = destinationFor(name);
    camera.position.copy(dest.pos);
    controls.target.copy(dest.target);
    controls.update();
  }

  function goTo(name: ViewName, onComplete?: () => void): void {
    if (cancel) {
      cancel();
    } else {
      resumeAutoRotate = controls.autoRotate;
    }
    current = name;
    const fromPos = camera.position.clone();
    const fromTarget = controls.target.clone();
    const dest = destinationFor(name);
    controls.autoRotate = false;

    cancel = tween({
      duration: 1400,
      onUpdate: (e) => {
        camera.position.lerpVectors(fromPos, dest.pos, e);
        controls.target.set(
          lerp(fromTarget.x, dest.target.x, e),
          lerp(fromTarget.y, dest.target.y, e),
          lerp(fromTarget.z, dest.target.z, e),
        );
        controls.update();
      },
      onComplete: () => {
        controls.autoRotate = resumeAutoRotate;
        cancel = null;
        onComplete?.();
      },
    });
  }

  function toggle(): string {
    goTo(current === "street" ? "aerial" : "street");
    return PRESETS[current].next; // label for the *other* state after this toggle
  }

  // Label to show on the button for the next action.
  const nextLabel = (): string => PRESETS[current].next;

  return {
    toggle,
    goTo,
    snapTo,
    nextLabel,
    get current(): ViewName {
      return current;
    },
  };
}
