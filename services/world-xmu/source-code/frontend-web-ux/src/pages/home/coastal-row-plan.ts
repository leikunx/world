import { haibinRoofByKey } from "./haibin-rows";
import type { Block } from "./east-plan";

// East 01 south through 24 on the older stepped roads. 01 north and 03
// share the N02 roof. The detached 06 block and East 25 use their own kits.
// Select by the stable survey key at the record, never by the list index.
export const ribbonBlocks = [
  ["N11", 504595],
  ["N06", 504606],
  ["N02", 504663],
  ["N12", 504665],
  ["N07", 510622],
  ["N13", 510632],
  ["N08", 510630],
  ["N03", 510628],
  ["A05", 510636],
  ["A01", 510638],
  ["A06", 510640],
  ["A02", 510642],
  ["A09", 510652],
  ["A08", 510649],
  ["A07", 510645],
  ["A03", 510647],
  ["E07", 510655],
  ["E06", 510657],
  ["E04", 510659],
  ["E02", 510661],
  ["E08", 510663],
  ["E05", 510665],
  ["E03", 510668],
  // YW is the adjacent Haiyun survey. Its W codes also occur on the
  // west side of the *Haibin* survey, more than half a kilometre away.
  ["YW02", 510672],
  ["YW03", 510674],
  ["YW04", 510677],
  ["YW05", 510682],
  ["YW06", 510679],
] as const;

export type CourtBlock = { id: string; lot: Block; floors: number; pitched: boolean };

export const coastalRows: CourtBlock[] = ribbonBlocks.map(([id, key]) => ({
  id,
  lot: haibinRoofByKey.get("b" + key)!,
  floors: id.startsWith("Y") ? 5 : id === "E02" ? 6 : 7,
  pitched: ["A01", "A03", "E05"].includes(id),
}));
