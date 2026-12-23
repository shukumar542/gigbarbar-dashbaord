"use client";

import { useSyncExternalStore } from "react";
import { seed, DEFAULT_SETTINGS } from "./seed";
import type { AccountStatus, DB, DocKey, Settings } from "./types";

// A tiny store. The data is saved in this browser, so a reload keeps your changes.
// When the backend exists, these functions become API calls and the screens stay the same.
const KEY = "gigbarber.admin.v11";

let state: DB | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (state) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as DB;
      state = { ...d, dataRequests: d.dataRequests ?? [], settings: { ...DEFAULT_SETTINGS, ...d.settings } };
      return;
    }
  } catch {
    // a broken save must never stop the panel opening
  }
  state = seed();
}

function commit(next: DB) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  emit();
}

function mutate(fn: (db: DB) => string | void) {
  load();
  const next = structuredClone(state as DB);
  const said = fn(next);
  if (said) next.activity = [{ id: `a${Date.now()}${Math.random()}`, at: Date.now(), text: said }, ...next.activity].slice(0, 40);
  commit(next);
}

/** The whole database, or null on the server and during the first paint. */
export function useDB(): DB | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      if (typeof window === "undefined") return null;
      load();
      return state;
    },
    () => null,
  );
}

// ---------- toast ----------
let toastText = "";
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function say(text: string) {
  toastText = text;
  emit();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText = "";
    emit();
  }, 2600);
}
export function useToast() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toastText,
    () => "",
  );
}

// ---------- actions ----------
const gbp = (n: number) => `£${Math.round(n * 100) / 100}`;

export const actions = {
  info(text: string) {
    say(text);
  },

  reviewDoc(proId: string, key: DocKey, decision: "approved" | "rejected", note?: string, expiry?: string) {
    mutate((db) => {
      const p = db.pros.find((x) => x.id === proId);
      if (!p) return;
      p.docs[key] = { ...p.docs[key], state: decision, note: decision === "rejected" ? note : undefined, replaced: undefined, ...(expiry ? { expiry } : {}) };
      if (key === "insurance" && decision === "approved" && p.photo) p.photoChecked = true; // the first picture is checked with the insurance check
      const label = key === "id" ? "photo ID" : key;
      return `${decision === "approved" ? "Approved" : "Rejected"} ${p.name}'s ${label}`;
    });
    say(decision === "approved" ? "Document approved" : "Document rejected. The pro is told to upload it again.");
  },

  decidePro(proId: string, decision: "approve" | "reject", note?: string) {
    mutate((db) => {
      const p = db.pros.find((x) => x.id === proId);
      if (!p) return;
      p.status = decision === "approve" ? "active" : "rejected";
      p.note = decision === "reject" ? note : undefined;
      return `${decision === "approve" ? "Approved" : "Rejected"} ${p.name}'s registration`;
    });
    say(decision === "approve" ? "Pro approved. They can apply for shifts." : "Registration rejected");
  },

  completeData(id: string) {
    mutate((db) => {
      const r = db.dataRequests.find((x) => x.id === id);
      if (!r) return;
      r.status = "done";
      if (r.kind === "export") {
        r.note = "Copy sent to their email.";
      } else {
        const u = r.role === "pro" ? db.pros.find((p) => p.id === r.userId) : db.shops.find((s) => s.id === r.userId);
        if (u) {
          u.status = "removed";
          u.note = "Account and personal data deleted on request.";
        }
        r.note = "Account closed and personal data deleted. Payment records kept as the law needs.";
      }
      return r.kind === "export" ? "Data copy marked as sent" : "Account deleted on request";
    });
    say("Done");
  },

  declineData(id: string, reason: string) {
    mutate((db) => {
      const r = db.dataRequests.find((x) => x.id === id);
      if (!r) return;
      r.status = "declined";
      r.note = reason;
      return "Data request declined";
    });
    say("Request declined. They are told why.");
  },

  removePhoto(proId: string) {
    mutate((db) => {
      const p = db.pros.find((x) => x.id === proId);
      if (!p) return;
      p.photo = undefined;
      p.photoChecked = undefined;
      return `Removed ${p.name}'s profile picture`;
    });
    say("Picture removed. The pro can add another one.");
  },

  setStatus(kind: "pro" | "shop", id: string, status: AccountStatus, note?: string) {
    mutate((db) => {
      const u = kind === "pro" ? db.pros.find((x) => x.id === id) : db.shops.find((x) => x.id === id);
      if (!u) return;
      u.status = status;
      u.note = status === "active" ? undefined : note;
      const name = "name" in u ? u.name : u.business;
      const verb = status === "active" ? "Reactivated" : status === "paused" ? "Paused" : "Removed";
      return `${verb} ${name}${note && status !== "active" ? `: ${note}` : ""}`;
    });
    say(status === "active" ? "Account is active again" : status === "paused" ? "Account paused" : "Account removed");
  },

  strike(proId: string, delta: 1 | -1, reason?: string) {
    mutate((db) => {
      const p = db.pros.find((x) => x.id === proId);
      if (!p) return;
      p.strikes = Math.max(0, p.strikes + delta);
      if (delta === 1 && p.strikes >= db.settings.strikesToPause && p.status === "active") {
        p.status = "paused";
        p.note = `${p.strikes} strikes. Paused until admin reviews.`;
        return `${p.name} got a strike${reason ? ` (${reason})` : ""} and is paused at ${p.strikes} strikes`;
      }
      return `${delta === 1 ? "Gave" : "Removed"} a strike ${delta === 1 ? "to" : "from"} ${p.name}${reason && delta === 1 ? ` (${reason})` : ""}`;
    });
    say(delta === 1 ? "Strike given" : "Strike removed");
  },

  warn(kind: "pro" | "shop", id: string) {
    mutate((db) => {
      const u = kind === "pro" ? db.pros.find((x) => x.id === id) : db.shops.find((x) => x.id === id);
      if (!u) return;
      u.warnings += 1;
      return `Sent a warning to ${"name" in u ? u.name : u.business}`;
    });
    say("Warning sent");
  },

  markNoShow(shiftId: string, who: "pro" | "shop") {
    mutate((db) => {
      const s = db.shifts.find((x) => x.id === shiftId);
      if (!s) return;
      s.noShow = who;
      if (who === "pro") {
        const p = db.pros.find((x) => x.id === s.hiredProId);
        if (p) p.strikes += 1;
      }
      return `Marked ${who === "pro" ? "the pro" : "the shop"} as a no-show on a ${s.role} shift`;
    });
    say(who === "pro" ? "No-show recorded. The pro gets a strike." : "No-show recorded for the shop.");
  },

  setCancelOutcome(shiftId: string, proGetsPercent: number) {
    mutate((db) => {
      const s = db.shifts.find((x) => x.id === shiftId);
      if (!s) return;
      s.outcomePercent = proGetsPercent;
      return `Changed the cancellation outcome: the pro gets ${proGetsPercent}%`;
    });
    say("Cancellation outcome changed");
  },

  cancelShift(shiftId: string, reason: string) {
    mutate((db) => {
      const s = db.shifts.find((x) => x.id === shiftId);
      if (!s) return;
      s.status = "cancelled";
      s.cancelledBy = "admin";
      s.cancelReason = reason;
      const shop = db.shops.find((x) => x.id === s.shopId);
      return `Cancelled ${s.role} shift at ${shop?.business ?? "a shop"}: ${reason}`;
    });
    say("Shift cancelled. Both sides are told.");
  },

  refund(paymentId: string, amount: number, reason: string, proByHand?: number) {
    mutate((db) => {
      const p = db.payments.find((x) => x.id === paymentId);
      if (!p) return;
      p.refunded = Math.min(p.shopPays, p.refunded + amount);
      p.refundReason = reason;
      p.proFinal = proByHand;
      p.status = p.refunded >= p.shopPays ? "refunded" : "partly-refunded";
      const shop = db.shops.find((x) => x.id === p.shopId);
      return `Refunded ${gbp(amount)} to ${shop?.business ?? "a shop"}`;
    });
    say("Refund sent");
  },

  release(paymentId: string) {
    mutate((db) => {
      const p = db.payments.find((x) => x.id === paymentId);
      if (!p) return;
      p.status = "paid";
      p.note = undefined;
      const pro = db.pros.find((x) => x.id === p.proId);
      return `Released ${gbp(p.proGets)} to ${pro?.name ?? "a pro"}`;
    });
    say("Payment released");
  },

  reply(reportId: string, text: string) {
    mutate((db) => {
      const r = db.reports.find((x) => x.id === reportId);
      if (!r) return;
      r.thread.push({ from: "admin", text, at: Date.now() });
      return `Replied to report ${r.id.toUpperCase()}`;
    });
    say("Reply sent");
  },

  resolve(reportId: string, outcome: string) {
    mutate((db) => {
      const r = db.reports.find((x) => x.id === reportId);
      if (!r) return;
      r.status = "resolved";
      r.outcome = outcome;
      return `Resolved report ${r.id.toUpperCase()}: ${outcome}`;
    });
    say("Report resolved");
  },

  reopen(reportId: string) {
    mutate((db) => {
      const r = db.reports.find((x) => x.id === reportId);
      if (!r) return;
      r.status = "open";
      r.outcome = undefined;
    });
    say("Report reopened");
  },

  updateSettings(patch: Partial<Settings>) {
    mutate((db) => {
      db.settings = { ...db.settings, ...patch };
      return "Changed platform settings";
    });
    say("Settings saved");
  },

  resetDemo() {
    commit(seed());
    say("Demo data reset");
  },
};
