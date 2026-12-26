import { test, expect } from "bun:test";
import { laterBend } from "../src/edition";
import { gym } from "../src/field-plan";
import { courtFace, courtLintel, courtRails } from "../src/gym-court-plan";
import { allowed, surface } from "../src/navigation";
test.skipIf(!laterBend)(
  "the ball fence sits on the court side of the path and leaves the recessed approaches open",
  () => {
    for (const { x, z, top } of courtRails) {
      expect(allowed(x, z)).toBeFalse();
      expect(allowed(x, z, top - 0.22)).toBeFalse();
      expect(allowed(x, 3.58)).toBeTrue();
    }
    for (const dx of [0, 8.1, -8.1]) {
      const x = gym.x + dx;
      for (let j = 0; j <= 120; j++) expect(allowed(x, 1.3 + j * 0.1)).toBeTrue();
      for (const z of [courtFace - 0.42, courtFace, courtFace + 0.42])
        expect(surface(x, z) + 1.8).toBeLessThan(courtLintel);
      expect(allowed(x, courtFace, courtLintel - 1.65)).toBeFalse();
    }
  },
);
