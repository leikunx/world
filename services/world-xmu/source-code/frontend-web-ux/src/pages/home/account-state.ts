import type { Account } from "../../../../backend-service/accounts";

declare global {
  interface Window {
    simingAccount?: Account;
    resumeSiming?: (notice?: string) => void;
  }
}

export function activeAccount() {
  return typeof window === "undefined" ? undefined : window.simingAccount;
}

// The marker only tells the boot screen when to request a save. It cannot
// authenticate the player and never contains credentials or a save.
export const loginKey = "world-xmu:login:v1";
export function loginMarker() {
  try {
    return localStorage.getItem(loginKey);
  } catch {
    return null;
  }
}
export function guestOuting() {
  return new URLSearchParams(location.search).get("flight") === "furong";
}
