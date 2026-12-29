import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyScultaHistory } from "./sculta-history";

// A local stdio fixture records the request stream outside the disposable scene.
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "history-test-"));
  const bin = join(root, "server.mjs");
  await writeFile(
    bin,
    `
import { readFileSync, writeFileSync } from "node:fs";
const lines = readFileSync(0, "utf8").trim().split("\\n").map(s => JSON.parse(s));
writeFileSync(new URL("./calls.json", import.meta.url), JSON.stringify({ cwd: process.cwd(), lines }));
const code = lines[3].params.arguments.code;
const replies = lines.filter(r => r.id).map(({id}) => ({ id, result: {} }));
replies[0].result.serverInfo = { name: "fixture" };
replies[1].result.tools = ["eval", "tx", "inspect", "export"].map(name => ({ name }));
replies[4].result.content = [{ text: "trial" }];
replies[6].result.content = [{ text: "sample" }];
if (code === "failed") replies[5].result.isError = true;
if (code === "missing") replies.pop();
writeFileSync("before.glb", "old");
writeFileSync("after.glb", code === "changed" ? "new" : "old");
for (const reply of replies) console.log(JSON.stringify(reply));
`,
  );
  const run = (code: string, verify: (bytes: Buffer<ArrayBuffer>) => Promise<void>) =>
    verifyScultaHistory(
      {
        bin,
        prefix: "test-history-",
        client: "local",
        code,
        tag: "mark",
        inspect: { part: "sample" },
        expected: /sample/,
      },
      verify,
    );
  async function calls() {
    const record = JSON.parse(await readFile(join(root, "calls.json"), "utf8"));
    expect(existsSync(record.cwd)).toBeFalse();
    return record;
  }
  return { run, calls, cleanup: () => rm(root, { recursive: true, force: true }) };
}

test("the local scene is checked only after a matching rollback and export", async () => {
  const { run, calls, cleanup } = await fixture();
  try {
    const files: string[] = [];
    await run("valid", async (file) => {
      files.push(file.toString());
    });
    expect(files).toEqual(["old"]);
    const { lines } = await calls();
    expect(lines.map((r: { id?: number }) => r.id)).toEqual([1, undefined, 2, 3, 4, 5, 6, 7, 8]);
    expect(lines[0].params.clientInfo.name).toBe("local");
    expect(lines[3].params.arguments).toEqual({
      code: "valid",
      strict: true,
      scene: true,
      out: ["before.glb"],
    });
    expect(lines[4].params.arguments).toEqual({ action: "checkpoint", tag: "mark" });
    expect(lines[6].params.arguments).toEqual({ action: "rollback", tag: "mark" });
    expect(lines[7].params.arguments).toEqual({ part: "sample" });
    expect(lines[8].params.arguments).toEqual({ scene: true, path: "after.glb" });
  } finally {
    await cleanup();
  }
});

test("failed or missing replies, changed bytes and service checks all clean their scenes", async () => {
  const { run, calls, cleanup } = await fixture();
  try {
    let verified = 0;
    for (const code of ["missing", "failed", "changed"]) {
      await expect(
        run(code, async () => {
          verified++;
        }),
      ).rejects.toThrow();
      await calls();
    }
    expect(verified).toBe(0);
    const error = Error("service check");
    await expect(
      run("valid", async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    await calls();
  } finally {
    await cleanup();
  }
});
