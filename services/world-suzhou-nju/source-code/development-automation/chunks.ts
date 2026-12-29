import { directoryChunks } from "@libraries/development-automation/directory-chunks";
import type { GetManualChunk } from "rollup";

export function chunks(): GetManualChunk {
  return directoryChunks("places.json");
}
