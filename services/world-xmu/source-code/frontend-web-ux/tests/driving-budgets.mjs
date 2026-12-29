import assert from "node:assert/strict";

// Siming driving only. The whitebox and sandbox have separate transfer limits.
export function checkTouchInitial({ initial }) {
  assert.ok(initial > 0 && initial < 700000, "Critical transfer, including renderer and models");
}

// The 3.3 s sample already includes the transfers before the first playable frame.
export function checkTouchTotal({ bytes }) {
  assert.ok(bytes < 2100000, "Critical and streamed assets while driving");
}

export function checkDesktopMaterials({ entered, materialTime }) {
  assert.ok(
    materialTime > entered && materialTime < 13000,
    "should have entered car before optional detail loaded",
  );
}
