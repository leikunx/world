const fileNames = {
  swan: "芙蓉湖-黑天鹅.png",
  kite: "白城沙滩-风筝.png",
};

export type WardrobePhotoId = keyof typeof fileNames;

const database = "siming-wardrobe-photos";
const storeName = "confirmed";
const png = "image/png";
// Fits the full 3,686,400-pixel high-quality framebuffer as RGBA plus PNG overhead.
const photoLimit = 16 * 1024 * 1024;

function isPhoto(image: unknown): image is Blob {
  return image instanceof Blob && image.type === png && image.size > 0;
}

function checkSlot(id: WardrobePhotoId) {
  if (!Object.hasOwn(fileNames, id)) throw new TypeError("Unknown wardrobe photo slot");
}

// The wardrobe shares the origin's single local playthrough. Open the
// separate photo database only when a camera asks to read or confirm a shot.
function openAlbum() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Wardrobe photo storage is blocked"));
    };
    request.onerror = () => reject(request.error ?? new Error("Wardrobe photo storage failed"));
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) db.close();
      else resolve(db);
    };
  });
}

async function access<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await openAlbum();
  try {
    return await new Promise<T>((resolve, reject) => {
      const task = db.transaction(storeName, mode);
      const request = operation(task.objectStore(storeName));
      task.oncomplete = () => resolve(request.result);
      task.onabort = () =>
        reject(task.error ?? request.error ?? new Error("Wardrobe photo transaction aborted"));
    });
  } finally {
    db.close();
  }
}

export function encodeWardrobePhoto(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((image) => {
      if (isPhoto(image)) resolve(image);
      else reject(new Error("Unable to encode wardrobe photo"));
    }, png);
  });
}

export async function readWardrobePhoto(id: WardrobePhotoId): Promise<Blob | undefined> {
  checkSlot(id);
  const image: unknown = await access("readonly", (store) => store.get(id));
  return isPhoto(image) ? image : undefined;
}

export async function saveWardrobePhoto(id: WardrobePhotoId, image: Blob): Promise<void> {
  checkSlot(id);
  if (!isPhoto(image)) throw new TypeError("Expected a wardrobe photo PNG");
  if (image.size > photoLimit)
    throw new DOMException("Wardrobe photo is too large", "QuotaExceededError");
  // There is one record per subject. A failed put rolls back the replacement.
  await access("readwrite", (store) => store.put(image, id));
}

export function downloadWardrobePhoto(id: WardrobePhotoId, image: Blob): void {
  checkSlot(id);
  if (!isPhoto(image)) throw new TypeError("Expected a wardrobe photo PNG");
  const link = document.createElement("a");
  const url = URL.createObjectURL(image);
  link.href = url;
  link.download = fileNames[id];
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
