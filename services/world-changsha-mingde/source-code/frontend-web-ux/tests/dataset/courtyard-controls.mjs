// Independent controls for the playable revision, in MD-XZ-1 metres.
// ad330a4c531a and 76f289611266 show the aisle north of the two beds.
// 9c8fc605229c puts the low steps at the hall, not the clock arch.
// All metric values are design estimates. Keep the signed survey intact.
export function aroundPlanting(route) {
  const { 编号, 路点: path, 标高与楼层偏移米: levels } = route;
  function revised(points, heights, distance, sections) {
    if (points.length !== heights.length || sections.length !== route.路段.length)
      throw Error("Unexpected section count " + 编号);
    return {
      ...route,
      坐标版本: "MD-XZ-1 · 北院改线",
      路点: points,
      标高与楼层偏移米: heights,
      起点: points[0],
      终点: points.at(-1),
      里程米: distance,
      路段: route.路段.map((part, i) => ({ ...part, 路点下标闭区间: sections[i] })),
    };
  }
  const paving = [0.114, 0];
  switch (编号) {
    case "R01":
      return revised(
        [...path.slice(0, 7), [62, -50.5], [49.6, -50.5], [49.6, -66], [24, -66]],
        [...levels.slice(0, 7), paving, paving, paving, paving],
        183.064,
        [
          [0, 1],
          [1, 2],
          [2, 5],
          [5, 6],
          [6, 10],
        ],
      );
    case "R02":
      return revised(
        [[24, -66], [29.75, -66], [29.75, -41], [32.87955, -41], ...path.slice(1)],
        [paving, paving, paving, paving, ...levels.slice(1)],
        68.26,
        [
          [0, 4],
          [4, 11],
        ],
      );
    case "R07":
      return revised(path.slice(0, 7), [...levels.slice(0, 6), paving], 124.083, [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 6],
      ]);
    default:
      return route;
  }
}

export const lowLobby = [
  [110, 7.6, 0.585],
  [104, 10, 0.585],
];
// An additional journey from the north arcade to the west road. It earns
// no extra points and cannot replace an unwalkable original waypoint.
export const courtCrossing = {
  编号: "N014",
  名称: "北院硬地绕行",
  里程米: 34.137,
  超时秒: 60,
  路点: [
    [23, -71],
    [23, -67.1],
    [24, -66],
    [8, -66],
    [-4.75, -66],
  ],
  标高与楼层偏移米: [
    [0.265, 0],
    [0.114, 0],
    [0.114, 0],
    [0.114, 0],
    [0.095, 0],
  ],
};
