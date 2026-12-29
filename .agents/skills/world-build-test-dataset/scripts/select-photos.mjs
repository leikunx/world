// Only confirmed, locally decoded photos enter this pass. Direction is a
// reviewed camera position, never a guess based on a filename or subject.
export const photoLimit = 10;

const aliases = new Map([
  ["左侧面", "左侧"], ["右侧面", "右侧"], ["正面图", "正面"], ["背面图", "背面"],
  ["正上方", "俯视"], ["俯视图", "俯视"], ["正俯视", "俯视"],
  ["未知", ""], ["待核", ""], ["方位待核", ""],
]);

export function bearing(value) {
  const name = value?.trim() || "";
  return aliases.get(name) ?? name;
}

// The input order breaks ties, so a curator can put the best cover first.
// A same-station frame cannot occupy two slots by having two labels.
export function selectPhotos(photos) {
  const ordered = photos.slice().sort((a, b) =>
    Number(!!b.view) - Number(!!a.view) ||
    Number(!!b.direction) - Number(!!a.direction) ||
    Number(b.framing === "主体") - Number(a.framing === "主体") ||
    Number(a.framing === "局部") - Number(b.framing === "局部") ||
    Object.keys(b.caption).length - Object.keys(a.caption).length);
  const stations = new Set();
  const groups = new Map();
  const unknown = [];
  for (const image of ordered) {
    if (image.view && stations.has(image.view)) continue;
    if (image.view) stations.add(image.view);
    if (!image.direction || !image.view) {
      unknown.push(image);
      continue;
    }
    if (!groups.has(image.direction)) groups.set(image.direction, []);
    groups.get(image.direction).push(image);
  }

  const selected = [];
  // Each confirmed bearing gets one photo before any gets a second. Stop
  // when a sparse bearing would fall more than one photo behind the rest.
  for (let pass = 0; groups.size && selected.length < photoLimit; pass++) {
    const start = selected.length;
    for (const group of groups.values()) {
      if (group[pass]) selected.push(group[pass]);
      if (selected.length === photoLimit) return selected;
    }
    if (selected.length - start < groups.size) break;
  }
  // Old records may have independent camera groups but no bearing yet.
  // They must never displace a verified direction or masquerade as one.
  return selected.concat(unknown.slice(0, groups.size ? 1 : photoLimit));
}
