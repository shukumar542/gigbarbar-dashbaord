"use client";

import { useSyncExternalStore } from "react";

// Demo sign-in: any email and password works. The real login comes with the backend.
const KEY = "gigbarber.admin.session";
const listeners = new Set<() => void>();

const read = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export function login() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
  listeners.forEach((l) => l());
}

export function logout() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

/** true or false in the browser, null on the server and during the first paint. */
export function useAuthed(): boolean | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => read(),
    () => null,
  );
}
