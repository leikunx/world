const stationNames = [
  [1, "1-breakfast", "早点", -5.4],
  [1, "1-canteen", "大众菜", 0],
  [1, "1-pastry", "糕点", 5.4],
  [2, "2-hot", "热菜", -5.4],
  [2, "2-noodles", "面食", 0],
  [2, "2-soup", "汤品", 5.4],
] as const;

export type NanguangStation = Readonly<{
  floor: 1 | 2;
  id: (typeof stationNames)[number][1];
  name: (typeof stationNames)[number][2];
  u: number;
  v: number;
  order: Readonly<{ u: number; v: number }>;
  collect: Readonly<{ u: number; v: number }>;
}>;

export const nanguangStations: readonly NanguangStation[] = stationNames.map(
  ([floor, id, name, u]) => ({
    floor,
    id,
    name,
    u,
    v: -40.77,
    order: { u: u - 1.13, v: -39.35 },
    collect: { u: u + 1.13, v: -39.35 },
  }),
);
