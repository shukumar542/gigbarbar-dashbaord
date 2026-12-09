"use client";

import { useState } from "react";
import { Badge, Drawer, Empty, Field, Modal, PageHead, Stat, Tabs } from "@/components/ui";
import { dateTime, gbp, proName, shopName } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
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
  const n = (k: PaymentStatus) => db.payments.filter((p) => p.status === k).length;

  return (
    <>
      <PageHead title="Payments" sub="Money in and out. The shop invoice shows the service fee as its own line. The pro statement shows no fee." />

      <div className="grid c4">
        <Stat icon="pound" label="Fee income" gold value={gbp(income)} note="GigBarber's share, paid shifts" />
        <Stat icon="card" label="Paid by shops" value={gbp(paid.reduce((n, p) => n + p.shopPays, 0))} note={`${paid.length} payments`} />
        <Stat icon="clock" label="On hold" value={gbp(held.reduce((n, p) => n + p.shopPays, 0))} note={`${held.length} payments`} />
        <Stat icon="alert" label="Refunded" value={gbp(refunded)} note="Total sent back to shops" />
      </div>

      <Tabs value={tab} onChange={setTab} options={[{ id: "all", label: "All", n: db.payments.length }, { id: "held", label: "On hold", n: n("held") }, { id: "paid", label: "Paid", n: n("paid") }, { id: "refunded", label: "Refunded", n: n("refunded") }]} />

      <div className="table-wrap">
        <table className="tbl">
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
                <td>{dateTime(p.at)}</td>
                <td>{shopName(db, p.shopId)}</td>
                <td>{proName(db, p.proId)}</td>
                <td className="num">{gbp(p.shopPays)}</td>
                <td className="num">{gbp(p.proGets)}</td>
                <td className="num">{p.firstShiftFree ? "Free" : gbp(p.fee)}</td>
                <td>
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
