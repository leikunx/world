import { resolve } from "node:path";
import { services } from "../../nginx-routing/production.json";

export const root = resolve(import.meta.dir, "../..");

export function buildPlan(selection?: string | readonly string[]) {
  const inventory = new Map(Object.entries(services));
  const names = typeof selection === "string" ? [selection] : (selection ?? [...inventory.keys()]);
  if (!names.length) throw new Error("Empty service selection");
  if (new Set(names).size !== names.length) throw new Error("Duplicate service");
  return names.map((name) => {
    const service = inventory.get(name);
    if (!service) throw new Error("Unknown service: " + name);
    return {
      name,
      directory: resolve(root, "services", name),
      origin: "https://" + service.hostname,
      ...service,
    };
  });
}
