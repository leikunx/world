// 099. Local +z runs straight out of the signed porch. Use the normal of
// way 479151598, whose junction with 479151596 is opposite the door.
export const secondHall = {
  name: "学生公寓第二餐厅",
  x: 1271,
  z: -456,
  sourceX: 1154,
  sourceZ: -342,
};
export const diningYaw = Math.atan2(86.3, 146.6) - Math.PI;
export const diningCos = Math.cos(diningYaw);
export const diningSin = Math.sin(diningYaw);

export function diningPoint(u: number, v: number) {
  return {
    x: secondHall.x + u * diningCos + v * diningSin,
    z: secondHall.z - u * diningSin + v * diningCos,
  };
}

export function diningLocal(x: number, z: number): [number, number] {
  const a = x - secondHall.x,
    b = z - secondHall.z;
  return [a * diningCos - b * diningSin, a * diningSin + b * diningCos];
}

export const diningDoor = diningPoint(0, 12);
export const diningWalk = diningPoint(0, 20.91);
export const diningRoad = diningLocal(1161.2, -425.8)[1];
export const diningJunction = diningPoint(0, diningRoad);
