import { expect, test } from "bun:test";
import { expectedPartDigest, verifyPartDigest } from "../src/part-integrity";

test("built parts use the first six SHA-256 bytes in base64url, including - and _", async () => {
  for (const [url, body, digest] of [
    ["/assets/model-0--44g_C5M.bin", "ab", "-44g_C5M"],
    ["/assets/detail_1-x0-RlDl5.glb", "glTF", "x0-RlDl5"],
    ["/assets/sky-pA_z1ZAP.webp", "RIFF", "pA_z1ZAP"],
  ] as const) {
    expect(expectedPartDigest(url, body.length)).toBe(digest);
    await verifyPartDigest(await new Response(body).arrayBuffer(), digest, url);
    await expect(
      verifyPartDigest(await new Response("!" + body.slice(1)).arrayBuffer(), digest, url),
    ).rejects.toThrow(url);
  }
});

test("development URLs and unrelated files do not opt in", () => {
  const url = "/assets/sky-pA_z1ZAP.webp";
  expect(expectedPartDigest(url, 0)).toBeUndefined();
  for (const path of [
    url + "?url",
    "/sky-pA_z1ZAP.webp",
    "/assets/sky-abcdefg.webp",
    "/assets/sky-abcdefghi.webp",
    "/assets/sub/sky-pA_z1ZAP.webp",
    "/assets/sky-pA_z1ZAP.js",
    "/assets/sky-pA_z1ZAP.css",
  ])
    expect(expectedPartDigest(path, 4)).toBeUndefined();
});
