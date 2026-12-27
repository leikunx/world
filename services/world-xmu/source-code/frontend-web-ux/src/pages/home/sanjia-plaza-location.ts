import { stops } from "../../../../backend-service/landmarks";

const plaza = stops[12]!;
export const sanjiaPlazaName = plaza.name;

// The paved plaza surrounding the stone in districts.ts.
const axis = 0.18;
const cos = Math.cos(axis);
const sin = Math.sin(axis);

export function atSanjiaPlaza(x: number, z: number) {
  const dx = x - plaza.x;
  const dz = z - plaza.z;
  const across = (dx * cos - dz * sin) / 13.25;
  const along = (dx * sin + dz * cos) / 10.17;
  return across * across + along * along <= 1;
}
