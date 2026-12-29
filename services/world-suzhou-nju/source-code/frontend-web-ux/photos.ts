import { byId, openSheet, add, button, closeSheet, download } from "./ui";
import { storage, persist } from "./preferences";
import type { Place } from "./places";
import { addPostcard, postcardGrid, postcardJPEG } from "@libraries/campus-ui/postcards";
type Card = { image: string; place: string; name: string; date: string };
const key = "album-v1";
export function album() {
  return storage<Card[]>(
    key,
    [],
    (v) =>
      Array.isArray(v) &&
      v.every(
        (c) =>
          typeof c?.image === "string" &&
          c.image.startsWith("data:image/jpeg;base64,") &&
          typeof c.name === "string" &&
          typeof c.date === "string",
      ),
  );
}
function show(card: Card, caption: string) {
  const body = openSheet(card.name + " · 南大苏州");
  addPostcard(body, card);
  add(body, "p", card.date + "　" + caption);
  const row = add(body, "div", "", "row");
  button(row, "保存图片", () => download(card.image, "南大苏州-" + card.name), "solid");
  button(row, "我的相册", gallery);
  button(row, "返回漫游", closeSheet);
}
export function gallery() {
  const body = openSheet("校园明信片");
  const shots = album();
  add(
    body,
    "p",
    shots.length
      ? "在浏览器中保存最近 9 张。点照片可以查看或下载。"
      : "在地标旁按 P 或点相机图标，留下第一张校园明信片。",
  );
  postcardGrid(body, shots, (card) => show(card, "本地相册"));
  button(add(body, "div", "", "row"), "返回漫游", closeSheet, "solid");
}
export function snap(source: HTMLCanvasElement, place: Place, stamp: boolean) {
  const card = {
    image: postcardJPEG(source),
    place: stamp ? place.key : "",
    name: place.name.split("（")[0],
    date: new Date().toLocaleDateString("zh-CN"),
  };
  const shots = [card, ...album()].slice(0, 9);
  const ok = persist(key, shots);
  show(
    card,
    ok
      ? stamp
        ? "已收藏地标明信片"
        : "已保存，靠近地标可点亮明信片"
      : "浏览器存储空间不足，请直接保存图片",
  );
  byId("content").querySelector("img")!.alt = card.name;
  return ok;
}
