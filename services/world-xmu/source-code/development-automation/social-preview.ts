import { resolve } from "node:path";
import { startCampus } from "../backend-service/social-server";
import { startBackend } from "../backend-service";

export async function startPreviewAPIs() {
  const stop = await startBackend();
  try {
    const live = startCampus({
      port: Number(process.env.WORLD_XMU_LIVE_PORT ?? Number(process.env.PORT ?? 3022) + 10000),
      directory:
        process.env.WORLD_XMU_DATA_DIRECTORY ?? resolve(import.meta.dir, "../../not-code/runtime"),
    });
    return async () => {
      await Promise.all([stop(), live.stop()]);
    };
  } catch (e) {
    await stop();
    throw e;
  }
}
