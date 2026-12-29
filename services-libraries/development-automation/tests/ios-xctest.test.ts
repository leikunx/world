import { expect, test } from "bun:test";
import { xctestXcrun } from "../src/ios-simulator";

test("only capture requested stdout and keep XCTest diagnostics on the terminal", async () => {
  const calls: unknown[] = [];
  const run = xctestXcrun((args, options) => {
    calls.push([args, options]);
    return {
      stdout: options.stdout === "pipe" ? new Response("  identifier\n").body! : undefined,
      exited: Promise.resolve(0),
    };
  });
  const list = ["simctl", "list", "runtimes", "-j"];
  const boot = ["simctl", "bootstatus", "test-device", "-b"];
  const test = ["xcodebuild", "-scheme", "QA", "test"];
  expect(await run(list, true)).toBe("identifier");
  expect(await run(boot)).toBe("");
  expect(await run(test, false)).toBe("");
  expect(calls).toEqual([
    [list, { stdout: "pipe", stderr: "inherit" }],
    [boot, { stdout: "inherit", stderr: "inherit" }],
    [test, { stdout: "inherit", stderr: "inherit" }],
  ]);
});

test("read the stream and observe exit together, including a late nonzero status", async () => {
  const exit = Promise.withResolvers<number>();
  const stream = new TransformStream<Uint8Array>();
  const writer = stream.writable.getWriter();
  let observed = false;
  const run = xctestXcrun(() => ({
    stdout: stream.readable,
    get exited() {
      observed = true;
      return exit.promise;
    },
  }));
  const pending = run(["simctl", "create", "private name"], true);
  expect(observed).toBeTrue();
  await writer.write(new TextEncoder().encode("private output"));
  await writer.close();
  exit.resolve(1);
  await expect(pending).rejects.toThrow(/^Failed to run xcrun simctl create$/);
});

test("keep the original launch, output or exit error", async () => {
  const error = new Error("command failed");
  const launch = xctestXcrun(() => {
    throw error;
  });
  const output = xctestXcrun(() => ({
    stdout: new ReadableStream({
      start(controller) {
        controller.error(error);
      },
    }),
    exited: Promise.resolve(1),
  }));
  const exit = xctestXcrun(() => ({ stdout: undefined, exited: Promise.reject(error) }));
  await expect(launch(["simctl", "list"], true)).rejects.toBe(error);
  await expect(output(["simctl", "create"], true)).rejects.toBe(error);
  await expect(exit(["simctl", "delete"])).rejects.toBe(error);
});
