"use client";

import { useState } from "react";
import { Badge, Drawer, Empty, Field, Modal, PageHead, Stat, Tabs } from "@/components/ui";
import { dateTime, gbp, proName, refundSplit, shopName } from "@/lib/format";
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
            {rows.map((p) => {
              const chair = !!db.shifts.find((x) => x.id === p.shiftId)?.chair; // "Pro has clients": the pro pays, the shop gets
              return (
              <tr key={p.id} onClick={() => setOpen(p.id)}>
                <td data-label="Date">{dateTime(p.at)}</td>
                <td data-label="Shop">{shopName(db, p.shopId)}</td>
                <td data-label="Pro">{proName(db, p.proId)}</td>
                <td className="num" data-label="Shop paid">{chair ? <small style={{ display: "block", color: "var(--bronze)" }}>Pro pays</small> : null}{gbp(p.shopPays)}</td>
                <td className="num" data-label="Pro gets">{chair ? <small style={{ display: "block", color: "var(--bronze)" }}>Shop gets</small> : null}{gbp(p.proGets)}</td>
                <td className="num" data-label="Fee">{p.firstShiftFree ? "Free" : gbp(p.fee)}</td>
                <td data-label="Status">
                  <Badge tone={tone(p.status)}>{LABEL[p.status]}</Badge>
                </td>
              </tr>
              );
            })}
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
  const left = p ? Math.round((p.shopPays - p.refunded) * 100) / 100 : 0;
  const [amount, setAmount] = useState("");
  const [byHand, setByHand] = useState(false);
  const [proAmt, setProAmt] = useState("");
  const [why, setWhy] = useState("");
  if (!p) return null;
  const split = refundSplit({ ...p, proFinal: undefined }, p.refunded + Number(amount), byHand && proAmt !== "" ? Number(proAmt) : undefined);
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
          <dt>{shift?.chair ? "Pro pays" : "Shop pays"}</dt><dd>{gbp(p.shopPays)}</dd>
          <dt>{shift?.chair ? "Shop gets" : "Pro takes home"}</dt><dd>{gbp(p.proGets)}</dd>
          <dt>GigBarber fee</dt><dd>{p.firstShiftFree ? "£0 (free first shift)" : gbp(p.fee)}</dd>
          <dt>Refunded</dt><dd>{gbp(p.refunded)}</dd>
          {p.refunded > 0 ? (
            <>
              <dt>After the refund: pro gets</dt><dd>{gbp(refundSplit(p, p.refunded).pro)}</dd>
              <dt>After the refund: GigBarber gets</dt><dd>{gbp(refundSplit(p, p.refunded).gigbarber)}</dd>
              {p.refundReason ? <><dt>Refund reason</dt><dd>{p.refundReason}</dd></> : null}
            </>
          ) : null}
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
              <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").replace(/^(\d*\.\d{0,2}).*$/, "$1"))} />
            </div>
          </Field>
          {Number(amount) > 0 && Number(amount) <= left ? (
            <div className="notice info">
              <b>Before you send, this is who gets what</b>
              <dl className="kv" style={{ marginTop: 8 }}>
                <dt>{shopName(db, p.shopId)} (shop)</dt><dd>{gbp(split.shop)} back in total</dd>
                <dt>{proName(db, p.proId)} (pro)</dt><dd>{gbp(split.pro)}</dd>
                <dt>GigBarber</dt><dd>{gbp(split.gigbarber)}</dd>
              </dl>
              <small style={{ color: "var(--muted)" }}>{byHand ? "You set the pro's share by hand. GigBarber gets the rest." : "What is not refunded is shared between the pro and GigBarber in the same proportion as the original payment."}</small>
            </div>
          ) : null}
          <label className="row" style={{ gap: 8, margin: "8px 0" }}>
            <input type="checkbox" checked={byHand} onChange={(e) => { setByHand(e.target.checked); setProAmt(String(refundSplit(p, p.refunded + Number(amount)).pro)); }} />
            Change the split by hand
          </label>
          {byHand ? (
            <Field label="Pro gets" hint={`Up to ${gbp(Math.round((p.shopPays - p.refunded - Number(amount)) * 100) / 100)}. GigBarber gets the rest.`}>
              <div className="money">
                <b>£</b>
                <input className="input" inputMode="decimal" value={proAmt} onChange={(e) => setProAmt(e.target.value.replace(/[^0-9.]/g, "").replace(/^(\d*\.\d{0,2}).*$/, "$1"))} />
              </div>
            </Field>
          ) : null}
          <Field label="Reason" hint="Kept in the payment record.">
            <textarea className="input" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} />
          </Field>
          <div className="row">
            <button
              className="btn danger"
              disabled={!Number(amount) || Number(amount) > left || !why.trim() || (byHand && proAmt === "")}
              onClick={() => {
                actions.refund(p.id, Math.round(Number(amount) * 100) / 100, why.trim(), byHand ? Number(proAmt) : undefined);
                setRefunding(false);
                setWhy("");
                setByHand(false);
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
