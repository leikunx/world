import { courtyardGateAt, courtyardGatePlaces } from "./courtyard-gates";
import { laneFrontAt, laneFronts } from "./lane-front";
import { lingfengFrontAt, lingfengFronts } from "./lingfeng-front";
import {
  dananKindergartenKey,
  kindergartenApproach,
  kindergartenForecourt,
} from "./kindergarten-approach";
import { policeApproach, policeKey, policeName, policeWalk } from "./police-approach";

// Read the porch schedule when the district or its directory is loaded.
// The gate-only HUD needs neither the full fences nor the porch geometry.
export const districtFronts = {
  homes: { ...laneFronts, ...lingfengFronts },
  gates: courtyardGatePlaces,
  name(key: string) {
    if (key === policeKey) return policeName;
    if (key === dananKindergartenKey) return "厦大幼儿园（大南）";
    return this.gates.find((gate) => gate.key === key)?.name;
  },
  at(x: number, z: number) {
    if (x < -602 || x > -350 || z < -850 || z > -490) return;
    if (Math.hypot(x - kindergartenForecourt.x, z - kindergartenForecourt.z) < 6.9)
      return dananKindergartenKey;
    return (
      policeApproach(x, z) ??
      laneFrontAt(x, z)?.key ??
      lingfengFrontAt(x, z)?.key ??
      courtyardGateAt(x, z)?.key
    );
  },
  hint(key: string) {
    if (key === policeKey) return "大学路派出所 · 挡墙旁为校图位置标识，游戏内仅可查看外观";
    if (key === dananKindergartenKey) return "园门外 · 沿浅色铺地穿过红柱回到街边";
    return this.gates.find((gate) => gate.key === key)?.access?.hint;
  },
  visit(key: string) {
    return policeWalk(key) ?? kindergartenApproach(key);
  },
};
