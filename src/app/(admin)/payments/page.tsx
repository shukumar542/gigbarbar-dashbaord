"use client";

import { useState } from "react";
import { Badge, Drawer, Empty, Field, Modal, PageHead, Stat, Tabs } from "@/components/ui";
import { dateTime, gbp, proName, shopName } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
import { V2 } from "@/lib/features";
import type { DB, PaymentStatus } from "@/lib/types";

const tone = (s: PaymentStatus) => (s === "paid" ? "ok" : s === "held" ? "muted" : "urgent");
const LABEL: Record<PaymentStatus, string> = { held: "On hold", paid: "Paid", refunded: "Refunded", "partly-refunded": "Part refunded" };

export default function Payments() {
  const db = useDB();
  const [tab, setTab] = useState<"all" | PaymentStatus>("all");
  const [open, setOpen] = useState<string>();
  if (!db) return null;

  const rows = db.payments.filter((p) => tab === "all" || p.status === tab).sort((a, b) => b.at - a.at);
  const paid = db.payments.filter((p) => p.status === "paid" || p.status === "partly-refunded");
  const income = paid.filter((p) => !p.firstShiftFree).reduce((n, p) => n + p.fee, 0);
  const held = db.payments.filter((p) => p.status === "held");
  const refunded = db.payments.reduce((n, p) => n + p.refunded, 0);
  // Estimate until the real card provider reports its charges: 1.5% + 20p of what the shop paid.
  const processing = (x: { shopPays: number }) => Math.round((x.shopPays * 0.015 + 0.2) * 100) / 100;
  const processingTotal = paid.reduce((a, p) => a + processing(p), 0);
  const exportCsv = () => {
    const lines = ["Date,Shop,Pro,Shop paid,Pro gets,Fee,Processing fee (estimate),Net income,Status"].concat(
      rows.map((p) => [new Date(p.at).toISOString().slice(0, 10), `"${shopName(db, p.shopId)}"`, `"${proName(db, p.proId)}"`, p.shopPays, p.proGets, p.firstShiftFree ? 0 : p.fee, processing(p), (p.firstShiftFree ? 0 : p.fee) - processing(p), LABEL[p.status]].join(",")),
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = "gigbarber-payments.csv";
    a.click();
  };
  const n = (k: PaymentStatus) => db.payments.filter((p) => p.status === k).length;

  return (
    <>
      <PageHead title="Payments" sub="Money in and out. The shop invoice shows the service fee as its own line. The pro statement shows no fee.">
        {V2.paymentsExtras ? <button className="btn ghost" onClick={exportCsv}>Export CSV</button> : null}
      </PageHead>

      <div className={V2.paymentsExtras ? "grid c5" : "grid c4"}>
        <Stat icon="pound" label="Fee income" gold value={gbp(income)} note="GigBarber's share, paid shifts" />
        <Stat icon="card" label="Paid by shops" value={gbp(paid.reduce((n, p) => n + p.shopPays, 0))} note={`${paid.length} payments`} />
        <Stat icon="clock" label="On hold" value={gbp(held.reduce((n, p) => n + p.shopPays, 0))} note={`${held.length} payments`} />
        {V2.paymentsExtras ? <Stat icon="pound" label="Net income" value={gbp(income - processingTotal)} note={`Fee income minus ${gbp(processingTotal)} estimated card fees`} /> : null}
        <Stat icon="alert" label="Refunded" value={gbp(refunded)} note="Total sent back to shops" />
      </div>

      <Tabs value={tab} onChange={setTab} options={[{ id: "all", label: "All", n: db.payments.length }, { id: "held", label: "On hold", n: n("held") }, { id: "paid", label: "Paid", n: n("paid") }, { id: "refunded", label: "Refunded", n: n("refunded") }]} />

      <div className="table-wrap">
        <table className="tbl cards">
          <thead>
            <tr>
              <th>Date</th>
              <th>Shop</th>
              <th>Pro</th>
              <th className="num">Shop paid</th>
              <th className="num">Pro gets</th>
              <th className="num">Fee</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} onClick={() => setOpen(p.id)}>
                <td data-label="Date">{dateTime(p.at)}</td>
                <td data-label="Shop">{shopName(db, p.shopId)}</td>
                <td data-label="Pro">{proName(db, p.proId)}</td>
                <td className="num" data-label="Shop paid">{gbp(p.shopPays)}</td>
                <td className="num" data-label="Pro gets">{gbp(p.proGets)}</td>
                <td className="num" data-label="Fee">{p.firstShiftFree ? "Free" : gbp(p.fee)}</td>
                <td data-label="Status">
                  <Badge tone={tone(p.status)}>{LABEL[p.status]}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <Empty>No payments here.</Empty> : null}
      </div>

      {open ? <Detail db={db} id={open} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

function Detail({ db, id, onClose }: { db: DB; id: string; onClose: () => void }) {
  const p = db.payments.find((x) => x.id === id);
  const [refunding, setRefunding] = useState(false);
  const left = p ? p.shopPays - p.refunded : 0;
  const [amount, setAmount] = useState("");
  if (!p) return null;
  const shift = db.shifts.find((s) => s.id === p.shiftId);

  return (
    <Drawer onClose={onClose}>
      <div>
        <h3>Payment {p.id.toUpperCase()}</h3>
        <div className="row" style={{ marginTop: 8 }}>
          <Badge tone={tone(p.status)}>{LABEL[p.status]}</Badge>
          {p.firstShiftFree ? <Badge>First shift free</Badge> : null}
        </div>
      </div>
      {p.note ? <div className="notice info">{p.note}</div> : null}

      <div className="section">
        <h4>Breakdown</h4>
        <dl className="kv">
          <dt>Shop</dt><dd>{shopName(db, p.shopId)}</dd>
          <dt>Pro</dt><dd>{proName(db, p.proId)}</dd>
          <dt>Shift</dt><dd>{shift ? `${shift.role}, ${shift.startTime} to ${shift.endTime}` : p.shiftId}</dd>
          <dt>Shop pays</dt><dd>{gbp(p.shopPays)}</dd>
          <dt>Pro takes home</dt><dd>{gbp(p.proGets)}</dd>
          <dt>GigBarber fee</dt><dd>{p.firstShiftFree ? "£0 (free first shift)" : gbp(p.fee)}</dd>
          <dt>Refunded</dt><dd>{gbp(p.refunded)}</dd>
        </dl>
      </div>

      <div className="section">
        <h4>Actions</h4>
        <div className="row">
          {p.status === "held" ? (
            <button className="btn" onClick={() => actions.release(p.id)}>
              Release to pro
            </button>
          ) : null}
          <button className="btn danger" disabled={left <= 0} onClick={() => { setAmount(String(left)); setRefunding(true); }}>
            Refund shop
          </button>
        </div>
        <small style={{ color: "var(--muted)" }}>Admin can change any outcome. Use this for exceptional cases only.</small>
      </div>

      {refunding ? (
        <Modal title="Refund the shop" onClose={() => setRefunding(false)}>
          <Field label="Amount to refund" hint={`Up to ${gbp(left)}`}>
            <div className="money">
              <b>£</b>
              <input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
            </div>
          </Field>
          <div className="row">
            <button
              className="btn danger"
              disabled={!Number(amount) || Number(amount) > left}
              onClick={() => {
                actions.refund(p.id, Number(amount));
                setRefunding(false);
              }}
            >
              Send refund
            </button>
            <button className="btn ghost" onClick={() => setRefunding(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </Drawer>
  );
}
