// Campus-independent animation input in metres, seconds and radians.
// The supplied Zhangzhou rig, two-bone IK and bicycle share one moving frame.
export type Journey = {
  mode: "walk" | "car" | "bike" | "fly";
  eye: { x: number; z: number; yaw: number };
  feet: number;
  altitude: number;
  heading: number;
  inAir: boolean;
  speed: number;
  canopy?: number;
  boosted?: boolean;
  dusk?: boolean;
  // Optional powered rig. Steering and clearance are resolved by the host's
  // flight controller, independently of the chase camera and ground vehicles.
  flight?: { tilt: number; falling: boolean; clearance: number; throttle: number };
  glideRight?: number;
  glideForward?: number;
  travelled: number;
  bikeSteer: number;
  wheelAngle: number;
  crankAngle: number;
};
