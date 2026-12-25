import { resolve } from "node:path";
import { previewCampus } from "@libraries/xmu-multiplayer/preview";
import { createApp } from "../backend-service";

// Production's API-only listener has no dependencies on this preview adapter.
export async function preview(apiOnly = false) {
  const data =
    process.env.WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY ??
    process.env.WORLD_XMU_DATA_DIRECTORY ??
    resolve(import.meta.dir, "../../not-code/runtime");
  const client = apiOnly ? undefined : resolve(import.meta.dir, "../../dist/client");
  const fetch = await createApp(client, process.env.BACKEND_VERSION_FILE);
  return previewCampus("zhangzhou", { port: Number(process.env.PORT ?? 3024), data, fetch });
}
if (import.meta.main) await preview();
