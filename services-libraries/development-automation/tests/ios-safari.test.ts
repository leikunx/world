import { expect, test } from "bun:test";
import { safariXcrun } from "../src/ios-simulator";

function runner(options: { text?: string; issue?: string; status?: number; signal?: string } = {}) {
  const { text = "", issue = "", status = 0, signal = null } = options;
  const calls: unknown[] = [];
  const run = safariXcrun((args, options) => {
    calls.push([args, options.stdout, options.stderr, options.timeout]);
    return {
      stdout: options.stdout === "pipe" ? new Response(text).body! : undefined,
      stderr: options.stderr === "pipe" ? new Response(issue).body! : undefined,
      exited: Promise.resolve(status),
      signalCode: signal,
    };
  });
  return { run, calls };
}

test("capture and time limits distinguish boot, Safari, XCTest and cleanup", async () => {
  const { run, calls } = runner({ text: "  result\n" });
  expect(await run(["simctl", "list", "runtimes", "-j"], true)).toBe("result");
  await run(["simctl", "create"], true);
  expect(await run(["simctl", "bootstatus"])).toBe("result");
  await run(["simctl", "launch"]);
  await run(["simctl", "openurl"]);
  await run(["xcodebuild", "-scheme", "CampusUITests", "test"]);
  await run(["simctl", "shutdown"]);
  await run(["simctl", "delete"]);
  expect(calls).toEqual([
    [["simctl", "list", "runtimes", "-j"], "pipe", "inherit", undefined],
    [["simctl", "create"], "pipe", "inherit", undefined],
    [["simctl", "bootstatus"], "pipe", "pipe", 600_000],
    [["simctl", "launch"], "inherit", "pipe", 90_000],
    [["simctl", "openurl"], "inherit", "pipe", 90_000],
    [["xcodebuild", "-scheme", "CampusUITests", "test"], "inherit", "inherit", 600_000],
    [["simctl", "shutdown"], "inherit", "inherit", undefined],
    [["simctl", "delete"], "inherit", "inherit", undefined],
  ]);
});

test("boot reads complete and split migration diagnostics from either stream", async () => {
  for (const message of ["Data Migration Failed", "Status=3, isTerminal=YES"]) {
    for (let cut = 0; cut <= message.length; cut++) {
      const data = { text: message.slice(0, cut), issue: message.slice(cut) };
      await expect(runner(data).run(["simctl", "bootstatus"])).rejects.toThrow(
        "Simulator migration failed",
      );
    }
  }
  for (const data of [
    { text: "Status=2, isTerminal=NO", issue: "Waiting on Data Migration" },
    { text: "Status=3, isTerminal=NO", issue: "Finished" },
    { text: "Status=4294967295, isTerminal=YES", issue: "" },
  ]) {
    expect(await runner(data).run(["simctl", "bootstatus"])).toBe(data.text);
  }
});

test("a reported migration failure takes priority over the boot exit status", async () => {
  for (const data of [
    { text: "Status=3,\n isTerminal=YES" },
    { issue: "data migration failed", status: 1 },
    { text: "Data Migra", issue: "tion Failed", signal: "SIGTERM" },
  ]) {
    await expect(runner(data).run(["simctl", "bootstatus"])).rejects.toThrow(
      "Simulator migration failed",
    );
  }
  const report = "Status=3, isTerminal=NO";
  expect(await runner({ text: report }).run(["simctl", "bootstatus"])).toBe(report);
});

test("only Safari startup tolerates a timeout while its caller checks the visit", async () => {
  for (const op of ["launch", "openurl"]) {
    const args = ["simctl", op];
    expect(await runner({ signal: "SIGTERM" }).run(args)).toBe("");
    const timeout = { issue: "NSPOSIXErrorDomain, code=60", status: 1 };
    expect(await runner(timeout).run(args)).toBe("");
    await expect(runner({ signal: "SIGINT" }).run(args)).rejects.toThrow("SIGINT");
    await expect(runner({ status: 1, issue: " fail\n" }).run(args)).rejects.toThrow(
      "Failed to run xcrun simctl " + op + " fail",
    );
  }
  for (const args of [
    ["simctl", "bootstatus"],
    ["xcodebuild", "-scheme"],
    ["simctl", "delete"],
  ]) {
    await expect(runner({ signal: "SIGTERM" }).run(args)).rejects.toThrow("SIGTERM");
  }
});

test("Safari timeouts require a complete POSIX code", async () => {
  for (const op of ["launch", "openurl"]) {
    const args = ["simctl", op];
    const issue = "An error occurred (domain=NSPOSIXErrorDomain, code=60): timed out";
    expect(await runner({ issue, status: 1 }).run(args)).toBe("");
    for (const code of ["600", "601", "60A"]) {
      const issue = "NSPOSIXErrorDomain, code=" + code;
      await expect(runner({ issue, status: 1 }).run(args)).rejects.toThrow(
        "Failed to run xcrun simctl " + op + " " + issue,
      );
    }
  }
});

test("spawn and exit failures keep their original identity", async () => {
  const error = Error("process error");
  const failStart = safariXcrun(() => {
    throw error;
  });
  const failExit = safariXcrun(() => ({
    stdout: undefined,
    stderr: undefined,
    exited: Promise.reject(error),
    signalCode: null,
  }));
  await expect(failStart(["simctl", "openurl"])).rejects.toBe(error);
  await expect(failExit(["simctl", "launch"])).rejects.toBe(error);
});
