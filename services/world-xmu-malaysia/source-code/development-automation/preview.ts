import { resolve } from "node:path";
import { previewCampus } from "@libraries/xmu-multiplayer/preview";
import { createApp, submissionLimit } from "../backend-service";

// Production's API-only listener has no dependencies on this preview adapter.
export async function preview(apiOnly = false) {
  const data =
    process.env.WORLD_XMU_MALAYSIA_DATA_DIRECTORY ??
    process.env.WORLD_XMU_DATA_DIRECTORY ??
    resolve(import.meta.dir, "../../not-code/runtime");
  const client = apiOnly ? undefined : resolve(import.meta.dir, "../../dist/client");
  const fetch = await createApp(client, process.env.BACKEND_VERSION_FILE, data);
  return previewCampus("malaysia", {
    port: Number(process.env.PORT ?? 3026),
    data,
    fetch,
    maxBody: submissionLimit,
  });
}
if (import.meta.main) await preview();
