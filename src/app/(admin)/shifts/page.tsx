"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Drawer, Empty, PageHead, ReasonModal, Tabs } from "@/components/ui";
import { day, gbp, proName, shopName } from "@/lib/format";
import { split } from "@/lib/seed";
import { actions, useDB } from "@/lib/store";
import type { DB, Shift, ShiftStatus } from "@/lib/types";

const CANCEL_REASONS = ["Shop asked us to", "Pro asked us to", "Safety concern", "Posted by mistake", "Other"];
const tone = (s: ShiftStatus) => (s === "done" ? "ok" : s === "cancelled" ? "urgent" : s === "booked" ? "solid" : "muted");

export default function Shifts() {
  const db = useDB();
  const [tab, setTab] = useState<"all" | ShiftStatus>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string>();
  if (!db) return null;

  const rows = db.shifts
    .filter((s) => (tab === "all" || s.status === tab) && `${shopName(db, s.shopId)} ${s.role} ${s.area} ${proName(db, s.hiredProId)}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.start - a.start);
  const n = (k: ShiftStatus) => db.shifts.filter((s) => s.status === k).length;

  return (
    <>
      <PageHead title="Shifts" sub="All shifts, with what the shop pays, what the pro takes home and GigBarber's fee. Only admin sees the fee.">
        <Tabs value={tab} onChange={setTab} options={[{ id: "all", label: "All", n: db.shifts.length }, { id: "open", label: "Open", n: n("open") }, { id: "booked", label: "Booked", n: n("booked") }, { id: "done", label: "Done", n: n("done") }, { id: "cancelled", label: "Cancelled", n: n("cancelled") }]} />
      </PageHead>
      <div className="toolbar">
        <input className="input" placeholder="Search shop, role, area or pro" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      </div>

      <div className="table-wrap">
        <table className="tbl cards">
          <thead>
            <tr>
              <th>When</th>
              <th>Shop</th>
              <th>Role</th>
              <th>Pro</th>
              <th className="num">Shop pays</th>
              <th className="num">Pro gets</th>
              <th className="num">Fee</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const m = split(s.shopPays, s.chair ? db.settings.proHasClientsFeePercent : s.urgent ? db.settings.urgentFeePercent : db.settings.serviceFeePercent);
              return (
                <tr key={s.id} onClick={() => setOpen(s.id)}>
                  <td data-label="When">
                    <b>{day(s.start)}</b>
                    <br />
                    <small style={{ color: "var(--muted)" }}>
                      {s.startTime} to {s.endTime}
                    </small>
                  </td>
                  <td data-label="Shop">
                    {shopName(db, s.shopId)} {s.urgent ? <Badge tone="urgent">Urgent</Badge> : null}
                  </td>
                  <td data-label="Role">{s.role} {s.chair ? <Badge tone="muted">Pro has clients</Badge> : null}</td>
                  <td data-label="Pro">{s.hiredProId ? proName(db, s.hiredProId) : <span style={{ color: "var(--muted)" }}>{s.applicants} applied</span>}</td>
                  <td className="num" data-label="Shop pays">{s.chair ? <small style={{ display: "block", color: "var(--bronze)" }}>Pro pays</small> : null}{gbp(s.shopPays)}</td>
                  <td className="num" data-label="Pro gets">{s.chair ? <small style={{ display: "block", color: "var(--bronze)" }}>Shop gets</small> : null}{gbp(m.proGets)}</td>
                  <td className="num" data-label="Fee">{gbp(m.fee)}</td>
                  <td data-label="Status">
                    <Badge tone={tone(s.status)}>{s.status}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <Empty>No shifts match.</Empty> : null}
      </div>

      {open ? <Detail db={db} id={open} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

function Detail({ db, id, onClose }: { db: DB; id: string; onClose: () => void }) {
  const [cancel, setCancel] = useState(false);
  const [now] = useState(() => Date.now());
  const s: Shift | undefined = db.shifts.find((x) => x.id === id);
  if (!s) return null;
  const feePct = s.chair ? db.settings.proHasClientsFeePercent : s.urgent ? db.settings.urgentFeePercent : db.settings.serviceFeePercent;
  const m = split(s.shopPays, feePct);
  const pay = db.payments.find((p) => p.shiftId === s.id);
  const reports = db.reports.filter((r) => r.shiftId === s.id);
  const hrs = (s.start - now) / 3600000;
  const started = s.start <= now; // no-show can only be marked once the shift has started
  const cut = db.settings.shopCancelHours;
  const rule = hrs > cut ? `More than ${cut} hours before: the shop pays nothing (${db.settings.shopCancelOver24hPays}%).` : hrs > 0 ? `Less than ${cut} hours before: the pro gets ${db.settings.shopCancelUnder24hProGets}%.` : `On the day: the pro gets ${db.settings.shopCancelOnDayProGets}%.`;

  return (
    <Drawer onClose={onClose}>
      <div>
        <h3>
          {s.role} at {shopName(db, s.shopId)}
        </h3>
        <div className="row" style={{ marginTop: 8 }}>
          <Badge tone={tone(s.status)}>{s.status}</Badge>
          {s.urgent ? <Badge tone="urgent">Urgent</Badge> : null}
        </div>
      </div>

      <div className="section">
        <h4>Shift</h4>
        <dl className="kv">
          <dt>When</dt><dd>{day(s.start)}, {s.startTime} to {s.endTime}</dd>
          <dt>Area</dt><dd>{s.area}</dd>
          <dt>Type</dt><dd>{s.chair ? "Pro has clients" : "Shift"}</dd>
          <dt>Skills</dt><dd>{s.skills.length ? s.skills.join(", ") : "Any"}</dd>
          <dt>Applicants</dt><dd>{s.applicants}</dd>
          <dt>Pro</dt><dd>{s.hiredProId ? proName(db, s.hiredProId) : "Not booked yet"}</dd>
        </dl>
      </div>

      <div className="section">
        <h4>Money</h4>
        <dl className="kv">
          <dt>{s.chair ? "Pro pays" : "Shop pays"}</dt><dd>{gbp(s.shopPays)}</dd>
          <dt>{s.chair ? "Shop gets" : "Pro takes home"}</dt><dd>{gbp(m.proGets)}</dd>
          <dt>GigBarber fee</dt><dd>{gbp(m.fee)} ({feePct}%{s.chair ? ", charged to the shop" : ""})</dd>
          <dt>Payment</dt><dd>{pay ? <Link href="/payments" style={{ color: "var(--bronze)" }}>{pay.status}</Link> : "No payment yet"}</dd>
        </dl>
      </div>

      {s.status === "cancelled" ? <div className="notice">Cancelled by {s.cancelledBy}. {s.cancelReason}{s.outcomePercent !== undefined ? ` Outcome changed: the pro gets ${s.outcomePercent}%.` : ""}</div> : null}
      {s.noShow ? <div className="notice">No-show recorded: {s.noShow === "pro" ? "the pro" : "the shop"} did not turn up.</div> : null}
      {reports.length > 0 ? (
        <div className="notice">
          {reports.length} report{reports.length === 1 ? "" : "s"} about this shift. <Link href="/reports" style={{ color: "var(--bronze)", fontWeight: 800 }}>Open reports</Link>
        </div>
      ) : null}

      {s.status === "open" || s.status === "booked" ? (
        <div className="section">
          <h4>Actions</h4>
          <button className="btn danger" onClick={() => setCancel(true)}>
            Cancel this shift
          </button>
          {s.status === "booked" ? <small style={{ color: "var(--muted)" }}>{rule} You can change any amount in Payments.</small> : null}
        </div>
      ) : null}

      {s.status === "booked" || s.status === "done" ? (
        <div className="section">
          <h4>No-show</h4>
          <div className="row">
            <button className="btn outline" disabled={!started || !!s.noShow || !s.hiredProId} onClick={() => actions.markNoShow(s.id, "pro")}>Mark pro no-show</button>
            <button className="btn outline" disabled={!started || !!s.noShow} onClick={() => actions.markNoShow(s.id, "shop")}>Mark shop no-show</button>
          </div>
          {!started ? <small style={{ color: "var(--muted)" }}>These work once the shift has started.</small> : null}
        </div>
      ) : null}
      {s.status === "cancelled" && s.hiredProId ? (
        <div className="section">
          <h4>Change cancellation outcome</h4>
          <div className="row">
            {[0, 50, 100].map((n) => (
              <button key={n} className="btn ghost sm" onClick={() => actions.setCancelOutcome(s.id, n)}>Pro gets {n}%</button>
            ))}
          </div>
          <small style={{ color: "var(--muted)" }}>Use this when the standard rule does not fit what happened. Amounts are paid from Payments.</small>
        </div>
      ) : null}

      {cancel ? (
        <ReasonModal title="Cancel this shift?" text="The shop and the pro are told straight away." confirm="Cancel shift" danger reasons={CANCEL_REASONS} onClose={() => setCancel(false)} onConfirm={(r) => { actions.cancelShift(s.id, r); setCancel(false); }} />
      ) : null}
    </Drawer>
  );
}
