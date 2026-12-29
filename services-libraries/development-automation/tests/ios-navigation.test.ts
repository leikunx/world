import { expect, test } from "bun:test";
import { openSafariPreview } from "../src/ios-simulator";

const url = "http://127.0.0.1:1234/local";
const open = ["simctl", "openurl", "phone", url];
const launch = ["simctl", "launch", "phone", "com.apple.mobilesafari"];

function fixture(when: "never" | "launch" | "openurl" | "wait", attempt: number) {
  const calls: (string[] | number)[] = [];
  let visits = 0;
  let opens = 0;
  const run = async (args: string[]) => {
    calls.push(args);
    if (args[1] === "openurl") opens++;
    if (args[1] === when && opens === attempt) visits++;
    return "";
  };
  const wait = async (ms: number) => {
    calls.push(ms);
    if (when === "wait" && opens === attempt) visits++;
  };
  return { run, wait, calls, reached: () => visits > 0 };
}

test("a visit during relaunch does not open a second page or simulate a reload", async () => {
  for (const attempt of [1, 2]) {
    const { run, wait, calls, reached } = fixture("launch", attempt);
    await openSafariPreview(run, "phone", url, reached, wait);
    expect(reached()).toBe(true);
    expect(calls).toEqual(
      attempt === 1 ? [open, 10_000, launch] : [open, 10_000, launch, open, 20_000, launch],
    );
  }
});

test("the service decides when a preview counts as reached", async () => {
  for (const when of ["openurl", "wait", "never"] as const) {
    for (const attempt of [1, 2, 3]) {
      const { run, wait, calls, reached } = fixture(when, attempt);
      await openSafariPreview(run, "phone", url, reached, wait);
      expect(reached()).toBe(when !== "never");
      expect(calls).toEqual(
        [open, 10_000, launch, open, 20_000, launch, open, 30_000].slice(
          0,
          when === "never" ? 8 : attempt * 3 - 1,
        ),
      );
    }
  }
});

test("an already visited local page needs no commands, a run without a waiter opens once", async () => {
  const { run, wait, calls, reached } = fixture("never", 0);
  await openSafariPreview(run, "phone", url, () => true, wait);
  expect(calls).toEqual([]);
  await openSafariPreview(run, "phone", url, reached);
  expect(calls).toEqual([open]);
});

test("opening, waiting or relaunching errors keep their identity and stop retries", async () => {
  for (const fail of ["openurl", "wait", "launch"]) {
    const failure = Error(fail);
    const calls: string[] = [];
    const step = async (name: string) => {
      calls.push(name);
      if (fail === name) throw failure;
    };
    const navigation = openSafariPreview(
      async (args) => {
        await step(args[1]!);
        return "";
      },
      "phone",
      url,
      () => false,
      () => step("wait"),
    );
    await expect(navigation).rejects.toBe(failure);
    expect(calls.at(-1)).toBe(fail);
    expect(calls).toHaveLength(["openurl", "wait", "launch"].indexOf(fail) + 1);
  }
});
