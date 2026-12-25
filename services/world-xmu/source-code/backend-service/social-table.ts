// Local Bun only. build.ts writes the standalone release module, and the
// Vite plugin substitutes exactly the same table without importing the scene.
import { catalog } from "../development-automation/stamp-catalog";
export const table = catalog();
