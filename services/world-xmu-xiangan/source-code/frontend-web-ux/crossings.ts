export type Crossing = {
  id: string;
  from: number[];
  to: number[];
  width: number;
  rise: number;
  spans: number;
  start: number;
  end: number;
  road: number;
};
export const crossings: Crossing[] = [
  {
    id: "Furong",
    from: [50, -150],
    to: [50, -13],
    width: 12,
    rise: 3.85,
    spans: 1,
    start: 27,
    end: 87,
    road: 0.56,
  },
  {
    id: "Plaza",
    from: [140, -301.5],
    to: [350, -301.5],
    width: 14,
    rise: 1.85,
    spans: 3,
    start: 43,
    end: 106,
    road: 0.56,
  },
  {
    id: "Qunxian",
    from: [140, -495],
    to: [228, -505],
    width: 15,
    rise: 1.6,
    spans: 3,
    start: 3,
    end: 84,
    road: 0.22,
  },
  {
    id: "North",
    from: [112, -652],
    to: [170, -666],
    width: 14,
    rise: 0.48,
    spans: 1,
    start: 15,
    end: 48,
    road: 0.22,
  },
];
