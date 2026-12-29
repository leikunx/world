import { add, button } from "./overlay";

type Photo = { name: string; image: string };

export function postcardJPEG(source: HTMLCanvasElement) {
  const mini = document.createElement("canvas");
  const scale = Math.min(1, 1120 / Math.max(source.width, source.height));
  mini.width = Math.round(source.width * scale);
  mini.height = Math.round(source.height * scale);
  mini.getContext("2d")!.drawImage(source, 0, 0, mini.width, mini.height);
  return mini.toDataURL("image/jpeg", 0.82);
}

export function addPostcard(parent: HTMLElement, card: Photo) {
  const photo = add(parent, "img");
  photo.alt = card.name;
  photo.src = card.image;
}

export function postcardGrid<T extends Photo>(
  parent: HTMLElement,
  cards: readonly T[],
  select: (card: T) => void,
) {
  const grid = add(parent, "div", "", "album");
  for (const card of cards) {
    const item = button(grid, "", () => select(card));
    addPostcard(item, card);
    add(item, "span", card.name);
  }
}
