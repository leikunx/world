// Model positions for the three closed Lingyun courtyard gates. The
// detours use existing terrain around the walls without opening the gates.
export const lingyunGateApproaches = {
  371: {
    center: { x: -349.005, z: -353 },
    street: { x: -355, z: -354.7 },
    inside: { x: -336.21, z: -350.19 },
    detour: { x: -360, z: -315 },
    direction: "南",
  },
  372: {
    center: { x: -335.365, z: -384.25 },
    street: { x: -340.2, z: -385.29 },
    inside: { x: -333.4, z: -383.8 },
    detour: { x: -330.4, z: -437.4 },
    direction: "北",
  },
  373: {
    center: { x: -307.275, z: -553.375 },
    street: { x: -302.3, z: -553.15 },
    inside: { x: -312.6, z: -553.615 },
    detour: { x: -310, z: -585 },
    direction: "北",
  },
} as const;

// The stand in the inner courtyard is nearly three metres back from
// the top tread, before the descent to the closed north-road gate.
export const lingyunNorthStairApproach = { x: -329.48, z: -347.57 } as const;
export const lingyunNorthStairTop = { x: -331.336, z: -349.684 } as const;
