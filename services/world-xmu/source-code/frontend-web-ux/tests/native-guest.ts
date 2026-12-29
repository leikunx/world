import { expect, type Browser } from "@playwright/test";
import { saveKey } from "../src/pages/home/persistence";
import type { SaveRecord } from "../../backend-service/save";

// Keep the original message and transport. Delay only delivery to the game
// callback in this disposable browser. A missing event must fail the test.
function holdFirst(which: "close" | "hello") {
  const w = window as Window & { qaRelease?: () => void };
  const Native = WebSocket;
  let used = false;
  window.WebSocket = class extends Native {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      if (new URL(this.url).pathname !== "/api/campus/live") return;
      const hold = (event: Event, deliver: () => void) => {
        used = true;
        event.stopImmediatePropagation();
        w.qaRelease = () => {
          delete w.qaRelease;
          deliver();
        };
      };
      if (which === "close")
        this.addEventListener(
          "close",
          (event) => {
            const original = this.onclose;
            if (!used && original && event.code === 4002)
              hold(event, () => original.call(this, event));
          },
          true,
        );
      if (which === "hello")
        this.addEventListener(
          "message",
          (event) => {
            const original = this.onmessage;
            if (
              !used &&
              original &&
              typeof event.data === "string" &&
              JSON.parse(event.data).type === "hello"
            ) {
              hold(event, () => original.call(this, event));
            }
          },
          true,
        );
    }
  };
}

// A Playwright tab can report visible even when its sibling has focus. Use a
// disposable Chrome window without focus emulation. Never attach to user tabs.
export async function guestWindow(browser: Browser, baseURL: string) {
  if (new URL(baseURL).hostname !== "127.0.0.1") throw Error("Local server required");
  const session = await browser.newBrowserCDPSession();
  const { browserContextId } = await session.send("Target.createBrowserContext", {
    disposeOnDetach: true,
  });
  const dispose = async () => {
    try {
      await session.send("Target.disposeBrowserContext", { browserContextId });
    } finally {
      await session.detach();
    }
  };
  async function tab(first: boolean) {
    const { targetId } = await session.send("Target.createTarget", {
      browserContextId,
      url: "about:blank",
      newWindow: first,
      background: !first,
    });
    const { windowId } = await session.send("Browser.getWindowForTarget", { targetId });
    const { sessionId } = await session.send("Target.attachToTarget", { targetId, flatten: false });
    let sequence = 0;
    type Reply = {
      id: number;
      error?: { message: string };
      result?: { result?: { value?: unknown }; exceptionDetails?: unknown };
    };
    const waiting = new Map<number, (message: Reply) => void>();
    session.on("Target.receivedMessageFromTarget", (event) => {
      if (event.sessionId !== sessionId) return;
      const frame: Reply = JSON.parse(event.message);
      waiting.get(frame.id)?.(frame);
    });
    async function send(method: string, params: unknown = {}) {
      const id = ++sequence;
      const answer = new Promise<Reply>((resolve) => waiting.set(id, resolve));
      try {
        await session.send("Target.sendMessageToTarget", {
          sessionId,
          message: JSON.stringify({ id, method, params }),
        });
        const reply = await answer;
        if (reply.error || reply.result?.exceptionDetails) throw Error(method + " failed");
        return reply.result?.result?.value;
      } finally {
        waiting.delete(id);
      }
    }
    const read = async () => {
      const result = (await send("Runtime.evaluate", {
        returnByValue: true,
        expression: `(()=>{
    const badge=document.getElementById("onlineOpen");
    return {
     hidden:document.hidden, focused:document.hasFocus(),
     online:badge?.classList.contains("connected")&&badge.textContent.trim()==="2 在线",
     paused:!!document.querySelector("#playElsewhere[open]"),
     writable:document.getElementById("save")?.disabled===false,
     changes:window.qaVisibility||[],
     current:window.game?.snapshot?.(),
     bytes:localStorage.getItem(${JSON.stringify(saveKey)})
    }
   })()`,
      })) as {
        hidden: boolean;
        focused: boolean;
        online: boolean;
        paused: boolean;
        writable: boolean;
        changes: boolean[];
        current?: SaveRecord["state"];
        bytes: string | null;
      };
      const { bytes, current, ...visible } = result;
      const record: SaveRecord | null = JSON.parse(bytes ?? "null");
      const restored =
        !!record?.state && !!current && JSON.stringify(current) === JSON.stringify(record.state);
      return {
        visible,
        bytes,
        restored,
        revision: record?.revision ?? 0,
        driving: record?.state?.driving,
      };
    };
    const activate = async () => {
      await session.send("Target.activateTarget", { targetId });
    };
    const waitingForEvent = async () =>
      (await send("Runtime.evaluate", {
        expression: "typeof window.qaRelease === 'function'",
        returnByValue: true,
      })) === true;
    const deliver = async () => {
      await send("Runtime.evaluate", { expression: "window.qaRelease()" });
    };
    const start = async (hold?: "close" | "hello") => {
      await activate();
      await send("Page.enable");
      if (hold)
        await send("Page.addScriptToEvaluateOnNewDocument", {
          source: "(" + holdFirst.toString() + ")(" + JSON.stringify(hold) + ")",
        });
      await send("Page.addScriptToEvaluateOnNewDocument", {
        source: `
     localStorage.setItem("siming.nickname.v1","厦园同学");
     window.qaVisibility=[];
     document.addEventListener("visibilitychange",event=>{
       if(event.isTrusted)window.qaVisibility.push(document.hidden);
     });`,
      });
      await send("Page.navigate", { url: new URL("/?prefetch=0", baseURL).href });
    };
    const play = async () => {
      await expect
        .poll(
          async () => {
            try {
              return (await read()).visible;
            } catch {
              return null;
            }
          },
          { timeout: 30000 },
        )
        .toMatchObject({
          hidden: false,
          focused: true,
          online: true,
          paused: false,
          writable: true,
        });
      return read();
    };
    const drive = async () => {
      const before = await read();
      for (const type of ["keyDown", "keyUp"]) {
        await send("Input.dispatchKeyEvent", {
          type,
          key: "e",
          code: "KeyE",
          windowsVirtualKeyCode: 69,
        });
      }
      await expect
        .poll(async () => {
          const next = await read();
          return (
            next.revision > before.revision &&
            typeof next.driving === "boolean" &&
            next.driving !== before.driving
          );
        })
        .toBe(true);
      return read();
    };
    return { windowId, activate, start, play, drive, read, waiting: waitingForEvent, deliver };
  }
  try {
    const a = await tab(true),
      b = await tab(false);
    expect(a.windowId).toBe(b.windowId);
    return { a, b, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}
