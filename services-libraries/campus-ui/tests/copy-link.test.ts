import { expect, test } from "bun:test";
import { createOverlay } from "../src/overlay";
import { withDOM } from "./dom";

function fixture(clipboard?: unknown) {
  const log: unknown[] = [];
  const nodes = {
    sheet: {
      open: false,
      showModal() {
        log.push("show");
        this.open = true;
      },
    },
    sheetTitle: { textContent: "" },
    content: {
      replaceChildren() {
        log.push("reset");
      },
      append() {
        log.push("append");
      },
    },
    toast: { hidden: true, textContent: "" },
  };
  const document = {
    getElementById: (id: keyof typeof nodes) => nodes[id],
    createElement(tag: string) {
      return {
        value: "",
        readOnly: false,
        select() {
          log.push([tag, this.value, this.readOnly]);
        },
      };
    },
  };
  const window = {
    dispatchEvent: (e: Event) => log.push(e.type),
    setTimeout: (_fn: () => void, ms: number) => log.push(ms),
  };
  const globals = { document, window, navigator: { clipboard }, clearTimeout() {} };
  const { copyLink } = createOverlay({ icon() {}, pause: "pause", resume: "play" });
  return { log, nodes, globals, copyLink };
}

test("missing clipboard support selects the original link immediately", () => {
  for (const clipboard of [undefined, {}]) {
    const { globals, log, nodes, copyLink } = fixture(clipboard);
    withDOM(globals, () => {
      expect(copyLink("?camera=1&b=2#here", "Manual copy", "Done")).toBeUndefined();
      expect(log).toEqual([
        "reset",
        "pause",
        "show",
        "append",
        ["input", "?camera=1&b=2#here", true],
      ]);
      expect(nodes.sheetTitle).toEqual({ textContent: "Manual copy" });
      expect(nodes.toast).toEqual({ hidden: true, textContent: "" });
    });
  }
});

test("each pending write keeps its own link and settles independently", () => {
  const writes: string[] = [];
  const pending: { success: () => void; failure: () => void }[] = [];
  const clipboard = {
    writeText(url: string) {
      expect(this).toBe(clipboard);
      writes.push(url);
      return {
        then(success: () => void, failure: () => void) {
          pending.push({ success, failure });
        },
      };
    },
  };
  const { globals, log, nodes, copyLink } = fixture(clipboard);
  withDOM(globals, () => {
    expect(copyLink("#one", "First", "Copied first")).toBeUndefined();
    expect(copyLink("#two", "Second", "Copied second")).toBeUndefined();
    expect(writes).toEqual(["#one", "#two"]);
    expect(log).toEqual([]);
    pending[1]!.success();
    expect(nodes.toast).toEqual({ hidden: false, textContent: "Copied second" });
    expect(log.splice(0)).toEqual([2500]);
    pending[0]!.failure();
    expect(nodes.sheetTitle).toEqual({ textContent: "First" });
    expect(log).toEqual(["reset", "pause", "show", "append", ["input", "#one", true]]);
  });
});

test("a synchronous clipboard error reaches the caller without opening a sheet", () => {
  const failure = Error("write threw");
  const { globals, log, copyLink } = fixture({
    writeText() {
      throw failure;
    },
  });
  withDOM(globals, () => {
    expect(() => copyLink("#here", "Select", "Done")).toThrow(failure);
    expect(log).toEqual([]);
  });
});
