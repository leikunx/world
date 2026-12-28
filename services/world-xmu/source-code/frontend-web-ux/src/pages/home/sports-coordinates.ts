// OSM 1587334089. The long, diagonal campus lot runs from the ball
// diamond to the southern bend of the track. Local u goes north-east.
export const sportsAxis = Math.atan2(217.1, 227.6);
const cos = Math.cos(sportsAxis),
  sin = Math.sin(sportsAxis);
export const sportsPoint = (u: number, v: number): [number, number] => [
  1142.5 + u * cos + v * sin,
  -752.1 - u * sin + v * cos,
];
export function sportsLocal(x: number, z: number): [number, number] {
  const a = x - 1142.5,
    b = z + 752.1;
  return [a * cos - b * sin, a * sin + b * cos];
}
