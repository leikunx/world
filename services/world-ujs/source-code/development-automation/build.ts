import { mkdir, rm } from "node:fs/promises";

const source = "source-code/frontend-web-ux";
const output = "dist/client";
const image = await Bun.file(source + "/campus.webp").bytes();
const hash = new Bun.CryptoHasher("sha256").update(image).digest("hex").slice(0, 8);
const name = "campus-" + hash + ".webp";
const template = await Bun.file(source + "/index.html").text();
const html = template.replaceAll("@image", name);
if (image.length >= 100_000 || Buffer.byteLength(html) >= 100_000)
  throw Error("Client resource exceeds the size limit");

await rm(output, { recursive: true, force: true });
await mkdir(output + "/assets", { recursive: true });
await Bun.write(output + "/assets/" + name, image);
await Bun.write(output + "/index.html", html);
