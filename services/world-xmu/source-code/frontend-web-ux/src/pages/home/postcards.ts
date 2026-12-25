import type { WebGLRenderer } from "three";
import type { SceneShot } from "../../../../backend-service/social-protocol";
import { byKey } from "../../../../backend-service/social-sites";
import { stampDate } from "./stamp-book";

export type Card = { id: string; at: number; name: string; image: Blob; team: boolean };
export type Portrait = (renderer: WebGLRenderer) => void;
const memory = new Map<string, Card>();
// No images or camera frames go over the socket. The shared ID makes a
// replay harmless, without introducing a central photo service.
async function archive<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("siming-postcards", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("photos", { keyPath: "id" }).createIndex("at", "at");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const task = db.transaction("photos", mode);
      const req = op(task.objectStore("photos"));
      task.oncomplete = () => resolve(req.result);
      task.onabort = () => reject(task.error);
      task.onerror = () => reject(task.error);
    });
  } finally {
    db.close();
  }
}
export async function cards(): Promise<Card[]> {
  const all = await archive("readonly", (s) => s.index("at").getAll()).catch(() => [] as Card[]);
  return [...all, ...memory.values()].sort((a, b) => b.at - a.at);
}
export async function discard(id: string) {
  if (memory.delete(id)) return;
  await archive("readwrite", (s) => s.delete(id));
}
export async function prepare(shot: SceneShot) {
  const m = await import("./live-actors");
  return m.prepareParty(shot.people);
}
export async function compose(
  shot: SceneShot,
  ready: (card: Card, saved: boolean) => void,
  fail: () => void,
): Promise<Portrait> {
  const team = shot.people.length > 1;
  const position = team ? await (await import("./live-actors")).lineup(shot.people) : undefined;
  const name = byKey.get(shot.site)!.name;
  // The canvas is readable only in this same frame. Render into the
  // existing context and copy once for the border, lettering and seal.
  return (renderer) => {
    try {
      position?.(renderer);
      const source = renderer.domElement;
      const fit = Math.min(1, 1920 / Math.max(source.width, source.height));
      const w = Math.round(source.width * fit),
        h = Math.round(source.height * fit);
      const paper = document.createElement("canvas");
      const unit = Math.max(12, Math.round(w / 48)),
        pad = Math.ceil(unit * 0.85);
      const ctx = paper.getContext("2d")!;
      const font = 'px "PingFang SC",sans-serif';
      const rows: string[] = [];
      ctx.font = unit + font;
      let line = "";
      for (const p of shot.people) {
        const next = line ? line + "   /   " + p.name : p.name;
        if (line && ctx.measureText(next).width > w) {
          rows.push(line);
          line = p.name;
        } else line = next;
      }
      rows.push(line);
      paper.width = w + 2 * pad;
      paper.height = h + pad * 2 + Math.ceil(unit * (4.5 + rows.length * 1.6));
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(0, 0, paper.width, paper.height);
      ctx.drawImage(source, pad, pad, w, h);
      ctx.translate(pad, h + pad);
      ctx.fillStyle = "#143f46";
      ctx.font = "bold " + Math.round(unit * 1.65) + font;
      ctx.fillText(name, 0, unit * 2.35, w * 0.69);
      ctx.fillStyle = "#586b6b";
      ctx.font = unit + font;
      rows.forEach((line, i) => ctx.fillText(line, 0, unit * (5.6 + i * 1.55), w));
      ctx.fillText("厦门大学   /   " + stampDate(shot.at) + "   CST", 0, unit * 3.95, w * 0.7);
      ctx.translate(w - unit * 4.3, unit * 2.1);
      ctx.rotate(-0.085);
      ctx.fillStyle = ctx.strokeStyle = "#b74c39";
      ctx.lineWidth = unit * 0.1;
      ctx.strokeRect(-3.9 * unit, -1.15 * unit, 7.8 * unit, 2.3 * unit);
      ctx.font = "bold " + Math.round(unit * 1.28) + font;
      ctx.textAlign = "center";
      ctx.fillText(team ? "厦 园 同 行" : "厦 园 留 影", 0, 0.48 * unit, 7 * unit);
      paper.toBlob(
        async (image) => {
          if (!image) return fail();
          const card = { id: shot.token || crypto.randomUUID(), at: shot.at, name, image, team };
          try {
            await archive("readwrite", (s) => s.put(card));
          } catch {
            memory.set(card.id, card);
            ready(card, false);
            return;
          }
          ready(card, true);
        },
        "image/jpeg",
        0.92,
      );
    } catch {
      fail();
    }
  };
}
