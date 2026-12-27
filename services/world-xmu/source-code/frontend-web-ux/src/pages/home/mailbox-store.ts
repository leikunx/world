import type { MailboxPhoto } from "./mailbox-capture";

export type MailboxCard = MailboxPhoto & { note: string };
const slot = "future-self";
const database = "siming-mailbox";

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    let blocked = false;
    request.onupgradeneeded = () =>
      request.result.createObjectStore("cards", { keyPath: "id" }).createIndex("slot", "slot", {
        unique: true,
      });
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Mailbox storage is blocked"));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) db.close();
      else resolve(db);
    };
  });
}

async function archive<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const task = db.transaction("cards", mode);
      const request = op(task.objectStore("cards"));
      task.oncomplete = () => resolve(request.result);
      task.onabort = () => reject(task.error ?? request.error);
    });
  } finally {
    db.close();
  }
}

export function readMailboxCard(): Promise<MailboxCard | undefined> {
  return archive("readonly", (store) => store.index("slot").get(slot));
}

export function saveMailboxCard(card: MailboxCard) {
  return archive("readwrite", (store) => store.add({ ...card, slot }));
}

export function removeMailboxCard(id: string) {
  return archive("readwrite", (store) => store.delete(id));
}
