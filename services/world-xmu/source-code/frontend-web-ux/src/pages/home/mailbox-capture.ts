import type { WalkTarget } from "./game";

export type MailboxTarget = Pick<WalkTarget, "x" | "z" | "name">;
export type MailboxPhoto = { id: string; image: Blob; target: MailboxTarget; at: number };
let latest: MailboxPhoto | undefined;

export function rememberMailboxPhoto(image: Blob, target: MailboxTarget) {
  const { x, z } = target;
  const name = target.name.trim();
  if (image.size && Number.isFinite(x) && Number.isFinite(z) && name)
    latest = { id: crypto.randomUUID(), image, target: { x, z, name }, at: Date.now() };
}

export function recentMailboxPhoto() {
  return latest;
}

export function forgetMailboxPhoto(id: string) {
  if (latest?.id === id) latest = undefined;
}
