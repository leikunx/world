import "./postcards.css";
export interface Postcard {
  id: number;
  name: string;
  dusk: boolean;
  url: string;
}
const shelf = "cards";
async function transact<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("world-changsha-mingde.photos", 1);
    req.onupgradeneeded = () => req.result.createObjectStore(shelf, { keyPath: "id" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(shelf, mode);
      const req = action(transaction.objectStore(shelf));
      transaction.oncomplete = () => resolve(req.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

// Player images are deliberately local and opt-in. Keep the high-resolution
// download independent from the compact collection and its storage quota.
export async function keep(card: Postcard) {
  const image = new Image();
  image.src = card.url;
  await image.decode();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const compact = { ...card, url: canvas.toDataURL("image/jpeg", 0.89) };
  await transact("readwrite", (store) => store.put(compact));
}
export async function showCards(root: HTMLElement, show: (card: Postcard) => void) {
  const cards: Postcard[] = await transact("readonly", (store) => store.getAll());
  root.replaceChildren();
  if (!cards.length) {
    root.textContent = "按 P 或点相机拍照，再点「收入明信片」。照片只保存在这台设备的当前浏览器。";
    return;
  }
  const fmt = new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  for (const card of cards.reverse()) {
    if (!card.url.startsWith("data:image/jpeg;base64,")) continue;
    const button = document.createElement("button");
    const image = new Image();
    image.alt = card.name;
    image.loading = "lazy";
    image.src = card.url;
    const title = document.createElement("b");
    title.textContent = card.name;
    const caption = document.createElement("small");
    caption.textContent = (card.dusk ? "暮色 · " : "日光 · ") + fmt.format(card.id);
    button.append(image, title, caption);
    button.onclick = () => show(card);
    root.append(button);
  }
}
export const removeCard = (id: number) => transact("readwrite", (store) => store.delete(id));
