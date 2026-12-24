import { download } from "./model-parts";

declare const MODULE_PARTS: string[];
try {
  const bytes = await download(MODULE_PARTS);
  // The entry URL is shared by lazy modules for the lifetime of this document.
  const entry = URL.createObjectURL(new Blob([bytes], { type: "text/javascript" }));
  await import(entry);
} catch (error) {
  document.querySelector("#status")!.textContent = "校园加载失败，请检查网络连接后刷新重试。";
  console.error(error);
}
