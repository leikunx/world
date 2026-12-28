import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { digest } from "./client-digest.mjs";
import { gatherWalking, readForm } from "./evaluate.mjs";
import { readProjections } from "../../../sculta/tests/compare-dataset.mjs";
import { edition as selected, previousGround } from "../../src/edition";

function fixture(verify) {
  const folder = mkdtempSync(join(tmpdir(), "mingde-compare-"));
  try {
    const save = (key, data) => {
      const bytes = JSON.stringify(data);
      writeFileSync(join(folder, key + ".json"), bytes);
      return digest(bytes);
    };
    verify(folder, save);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

test("the same client cannot substitute another layout's observations or route traces", () => {
  fixture((folder, save) => {
    const build = "test-client";
    const file = join(folder, "observations.json");
    const layout = previousGround ? "ground8" : selected || "photo";
    for (const edition of ["photo", "ground8", "plan", "memory", "2012", undefined]) {
      if (edition === layout) continue;
      save("observations", { edition, build, rows: [] });
      save("replay", { edition, build, results: [], failures: [] });
      expect(() => gatherWalking(folder, build)).toThrow(/edition/);
      expect(() => readForm(file, build)).toThrow(/edition/);
    }
    save("observations", { edition: layout, build, rows: [] });
    expect(readForm(file, build)).toEqual([]);
    expect(() => readForm(file, "old")).toThrow(/different build/);
  });
});

test("the model scores, frames and raw assertions must belong to the same capture", () => {
  fixture((folder, save) => {
    const capture = { input: "game", edition: "plan", frames: {} };
    const captureHash = save("capture", capture);
    const assertionsHash = save("view-assertions", []);
    const score = { edition: "plan", captureHash, assertionsHash };
    save("projections", score);
    expect(readProjections(folder, "plan").results).toEqual(score);
    expect(() => readProjections(folder, "photo")).toThrow(/edition/);
    save("capture", { ...capture, edition: "photo" });
    expect(() => readProjections(folder, "photo")).toThrow(/edition/);
    save("capture", { ...capture, frames: { "007-01": {} } });
    expect(() => readProjections(folder, "plan")).toThrow(/capture/);
    save("capture", capture);
    save("view-assertions", [{ 状态: "通过" }]);
    expect(() => readProjections(folder, "plan")).toThrow(/assertions/);
  });
});
