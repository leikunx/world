// Generated passport names identify an OSM outline while its name is unverified.
export function isUnverifiedBuildingName({ key, name }: { key: string; name: string }) {
  return (
    /^osm-\d+$/.test(key) &&
    /^(思明|演武|凌云|海韵)建筑 · \d{5}$/.test(name) &&
    name.endsWith(key.slice(-5))
  );
}
