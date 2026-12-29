import { expect, spyOn, test } from "bun:test";
import { cityContext } from "../src/page";

function canvas(getContext: (...args: unknown[]) => unknown) {
  return { getContext } as HTMLCanvasElement;
}

test("acquire WebGL 2 synchronously without consuming the scene's load result", async () => {
  const loading = Promise.withResolvers<unknown>();
  const observe = spyOn(loading.promise, "catch");
  const calls: unknown[][] = [];
  const gl = {} as WebGL2RenderingContext;
  const element = canvas((...args) => {
    calls.push(args);
    return gl;
  });
  expect(cityContext(element, loading.promise, "missing")).toBe(gl);
  expect(calls).toEqual([
    ["webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }],
  ]);
  expect(observe).not.toHaveBeenCalled();
  const error = Error("district failed");
  loading.reject(error);
  await expect(loading.promise).rejects.toBe(error);
});

test("a missing context reports the page's message and handles a late download failure", async () => {
  const loading = Promise.withResolvers<unknown>();
  const observe = spyOn(loading.promise, "catch");
  expect(() =>
    cityContext(
      canvas(() => null),
      loading.promise,
      "GPU unavailable",
    ),
  ).toThrow("GPU unavailable");
  expect(observe).toHaveBeenCalledTimes(1);
  loading.reject(Error("late download"));
  await Promise.resolve();
});

test("keep the original context error even if the scene also fails", async () => {
  for (const reason of [new Error("driver fault"), null, 0]) {
    const loading = Promise.withResolvers<unknown>();
    const observe = spyOn(loading.promise, "catch");
    let failure: unknown = "no failure";
    try {
      cityContext(
        canvas(() => {
          throw reason;
        }),
        loading.promise,
        "fallback",
      );
    } catch (error) {
      failure = error;
    }
    expect(failure).toBe(reason);
    expect(observe).toHaveBeenCalledTimes(1);
    loading.reject(Error("module unavailable"));
    await Promise.resolve();
  }
});
