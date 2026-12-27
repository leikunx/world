// Use the forecourt axis to frame the existing kindergarten sign.
// 069 records the campus-map building marker separately from the walk.
export const dananKindergartenKey = "b389862";
export const dananSite = [-534.35, -673.45, -Math.atan2(10.7, 22.8)] as const;
const [x, z, axis] = dananSite;
const cos = Math.cos(axis);
const sin = Math.sin(axis);

export function kindergartenPoint(across: number, front: number) {
  return { x: x + across * cos + front * sin, z: z - across * sin + front * cos };
}

export const kindergartenForecourt = kindergartenPoint(0, 15.5);
export const kindergartenStreet = kindergartenPoint(0, 22);
export const kindergartenSign = kindergartenPoint(0, 8.846);

const approach = {
  walk: [kindergartenForecourt.x, kindergartenForecourt.z],
  look: [kindergartenSign.x, kindergartenSign.z],
  pitch: -0.26,
  access: {
    label: "园门外",
    hint: "沿浅色铺地，从两根红柱之间回到街边。",
  },
};

export function kindergartenApproach(key: string) {
  return key === dananKindergartenKey ? approach : undefined;
}
