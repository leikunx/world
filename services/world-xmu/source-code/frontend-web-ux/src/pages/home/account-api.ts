import type { Account } from "../../../../backend-service/accounts";
import { isSaveData } from "../../../../backend-service/save";

export class AccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly revision?: number,
    readonly updated?: number,
  ) {
    super(message);
  }
}

export async function accountRequest(path: string, data?: object, cancel?: AbortSignal) {
  const body = data ? JSON.stringify(data) : undefined;
  // Older mobile browsers can cancel fetch but lack AbortSignal.any.
  const controller = new AbortController();
  const cancelRequest = () => controller.abort();
  if (cancel?.aborted) cancelRequest();
  else cancel?.addEventListener("abort", cancelRequest, { once: true });
  const deadline = setTimeout(cancelRequest, 15000);
  try {
    const response = await fetch("/api/account" + path, {
      method: data ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: data ? { "Content-Type": "application/json" } : {},
      body,
      keepalive: path === "/save" && !!body && new TextEncoder().encode(body).length < 60000,
      signal: controller.signal,
    });
    const value = await response.json();
    if (!response.ok)
      throw new AccountError(
        typeof value?.error === "string" ? value.error : "账号服务暂时不可用。",
        response.status,
        value?.revision,
        value?.updated,
      );
    return value;
  } finally {
    clearTimeout(deadline);
    cancel?.removeEventListener("abort", cancelRequest);
  }
}
export function isAccount(x: unknown): x is Account {
  if (!x || typeof x !== "object") return false;
  const a = x as Account;
  return (
    /^[a-f0-9-]{36}$/.test(a.context) &&
    /^[0-9a-f]{32}$/.test(a.scope) &&
    typeof a.username === "string" &&
    typeof a.nickname === "string" &&
    Number.isSafeInteger(a.revision) &&
    a.revision > 0 &&
    Number.isFinite(a.updated) &&
    Array.isArray(a.passport?.marks) &&
    isSaveData(a.state)
  );
}
