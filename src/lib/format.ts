import type { AccountStatus, DB, DocKey, Pro } from "./types";

export const gbp = (n: number) => `£${(Math.round(n * 100) / 100).toLocaleString("en-GB", Number.isInteger(Math.round(n * 100) / 100) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const dateTime = (t: number) => `${day(t)}, ${new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;

export function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const DOC_LABEL: Record<DocKey, string> = { id: "Photo ID", insurance: "Insurance", certificate: "Certificate" };

export const STATUS_LABEL: Record<AccountStatus, string> = {
  pending: "Waiting for review",
  active: "Active",
  paused: "Paused",
  removed: "Removed",
  rejected: "Rejected",
};

/** Photo ID and insurance must be approved. The certificate is optional: a missing one does not block approval, an uploaded one still has to be approved or rejected. */
export const allDocsApproved = (p: Pro) =>
  (Object.keys(p.docs) as DocKey[]).every((k) => (k === "certificate" ? p.docs[k].state !== "submitted" && p.docs[k].state !== "rejected" : p.docs[k].state === "approved"));
export const hoursWaiting = (p: Pro) => Math.round((Date.now() - p.joined) / 3600000);

export const proName = (db: DB, id?: string) => db.pros.find((p) => p.id === id)?.name ?? "No one yet";
export const shopName = (db: DB, id?: string) => db.shops.find((s) => s.id === id)?.business ?? "Unknown shop";

/** A rating stays hidden until it has enough ratings. Same rule as the apps. */
export const ratingText = (rating: number, count: number, min: number) => (count >= min ? `★ ${rating.toFixed(1)}` : "New");

/** UK GDPR: a data request must be answered within one month. */
export const DATA_MONTH_MS = 30 * 24 * 3600 * 1000;
export const dataDaysLeft = (at: number, now: number) => Math.ceil((at + DATA_MONTH_MS - now) / 86400000);

/** Whole days until a date like "2027-03-14". Negative when it has passed. */
export const daysUntil = (iso: string, now: number) => Math.ceil((new Date(iso).getTime() - now) / 86400000);

/** A part refund: what the shop gets back, and how the rest is shared between the pro and GigBarber (in the same proportion as the payment). */
export function refundSplit(p: { shopPays: number; proGets: number; fee: number; proFinal?: number }, refund: number, proByHand?: number) {
  const r = Math.min(Math.max(refund, 0), p.shopPays);
  const rest = p.shopPays - r;
  const manual = proByHand ?? p.proFinal;
  const auto = p.shopPays ? Math.round(((p.proGets * rest) / p.shopPays) * 100) / 100 : 0;
  const pro = manual === undefined ? auto : Math.min(Math.max(manual, 0), Math.round(rest * 100) / 100);
  return { shop: Math.round(r * 100) / 100, pro, gigbarber: Math.round((rest - pro) * 100) / 100 };
}
