import { strict as assert } from "node:assert";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Scene = {
  bin: string;
  prefix: string;
  client: string;
  code: string;
  tag: string;
  inspect: { lint: true } | { part: string };
  expected: RegExp;
};

// The service loads its model before allocating a workspace. All files made
// by the local stdio session are confined to this one disposable directory.
export async function verifyScultaHistory(
  { bin, prefix, client, code, tag, inspect, expected }: Scene,
  verify: (bytes: Buffer<ArrayBuffer>) => Promise<void>,
) {
  const rpc = (id: number, method: string, params: object = {}) => ({
    jsonrpc: "2.0",
    id,
    method,
    params,
  });
  const call = (id: number, name: string, args: object) =>
    rpc(id, "tools/call", { name, arguments: args });
  const input = [
    rpc(1, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: client, version: "1.0" },
    }),
    { jsonrpc: "2.0", method: "notifications/initialized" },
    rpc(2, "tools/list"),
    call(3, "eval", {
      code,
      strict: true,
      scene: true,
      out: ["before.glb"],
    }),
    call(4, "tx", { action: "checkpoint", tag }),
    call(5, "eval", { code: "trial = box(1,1,1,at=(3,0,1))" }),
    call(6, "tx", { action: "rollback", tag }),
    call(7, "inspect", inspect),
    call(8, "export", { scene: true, path: "after.glb" }),
  ]
    .map((q) => JSON.stringify(q) + "\n")
    .join("");
  const cwd = await mkdtemp(join(tmpdir(), prefix));
  try {
    const result = Bun.spawnSync(["node", bin], { cwd, stdin: Buffer.from(input), timeout: 15000 });
    assert.equal(result.exitCode, 0, result.stderr.toString());
    const replies = result.stdout
      .toString()
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.deepEqual(
      replies.map((r) => r.id),
      [1, 2, 3, 4, 5, 6, 7, 8],
    );
    for (const reply of replies) {
      assert(!reply.error && !reply.result.isError, JSON.stringify(reply));
    }
    assert.deepEqual(replies[1].result.tools.map((t: { name: string }) => t.name).sort(), [
      "eval",
      "export",
      "inspect",
      "tx",
    ]);
    assert.match(replies[4].result.content[0].text, /trial/);
    assert.match(replies[6].result.content[0].text, expected);
    const file = await readFile(join(cwd, "after.glb"));
    assert.deepEqual(file, await readFile(join(cwd, "before.glb")));
    await verify(file);
    console.log(
      replies[0].result.serverInfo,
      "eval → checkpoint → edit → rollback → inspect → export OK",
    );
  } finally {
    await rm(cwd, { force: true, recursive: true });
  }
}
