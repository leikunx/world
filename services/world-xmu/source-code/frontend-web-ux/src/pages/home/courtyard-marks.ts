import type { Campus } from "./campus";
import { fengtingWestWalk } from "./courtyard-gates";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";

// Pick out the existing gap with low stone strips on the verified path.
// Both approaches lead toward the gap beside the closed gate leaf.
export function markFengtingWestPassage(c: Campus) {
  const paving = new GradedPaving(c);
  const [street, court, building] = fengtingWestWalk;
  function mark(a: Pair, b: Pair, offset: number, count: number) {
    const x = b[0] - a[0];
    const z = b[1] - a[1];
    const length = Math.hypot(x, z);
    const alongX = x / length;
    const alongZ = z / length;
    const corner = (d: number, u: number): Pair => [
      a[0] + alongX * d - alongZ * u,
      a[1] + alongZ * d + alongX * u,
    ];
    for (let i = 0; i < count; i++) {
      const near = offset + i * 1.2;
      const far = near + 0.44;
      paving.quad(
        [corner(near, -0.38), corner(near, 0.38), corner(far, 0.38), corner(far, -0.38)],
        0.066,
        0,
        "#dbd0b9",
      );
    }
  }
  mark(street, court, 0.22, 5);
  mark(court, building, 0.35, 5);
  paving.finish();
}
