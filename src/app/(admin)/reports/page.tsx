"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Drawer, Empty, Field, Modal, PageHead, ReasonModal, Tabs } from "@/components/ui";
import { ago, dateTime, gbp, proName, shopName } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
import type { DB, Pro, Report } from "@/lib/types";

export default function Reports() {
  const db = useDB();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [open, setOpen] = useState<string>();
  if (!db) return null;

  const list = db.reports.filter((r) => r.status === tab).sort((a, b) => b.at - a.at);
  const n = (k: "open" | "resolved") => db.reports.filter((r) => r.status === k).length;

  return (
    <>
      <PageHead title="Reports" sub="Problems sent from the Help button in the apps. Reply, refund, give a strike or pause an account.">
        <Tabs value={tab} onChange={setTab} options={[{ id: "open", label: "Open", n: n("open") }, { id: "resolved", label: "Resolved", n: n("resolved") }]} />
      </PageHead>

      {list.length === 0 ? <Empty>{tab === "open" ? "No open reports. All clear." : "Nothing resolved yet."}</Empty> : null}

      <div className="grid">
        {list.map((r) => (
          <button key={r.id} className="card" style={{ textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit" }} onClick={() => setOpen(r.id)}>
            <div className="row between">
              <div className="row">
                <Badge tone={r.reason === "Payment" ? "solid" : "muted"}>{r.reason}</Badge>
                <Badge tone="muted">{r.about}</Badge>
              </div>
              <small style={{ color: "var(--muted)" }}>{ago(r.at)}</small>
            </div>
            <div>
              <b>{who(db, r)}</b>
              <p className="sub" style={{ marginTop: 4 }}>{r.notes}</p>
            </div>
          </button>
        ))}
      </div>

      {open ? <Detail db={db} id={open} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

function who(db: DB, r: Report) {
  const from = r.fromRole === "pro" ? proName(db, r.fromId) : shopName(db, r.fromId);
  const about = r.targetId ? (r.targetId.startsWith("sh") ? shopName(db, r.targetId) : proName(db, r.targetId)) : undefined;
  return about ? `${from} reported ${about}` : `${from} sent a report`;
}

function Detail({ db, id, onClose }: { db: DB; id: string; onClose: () => void }) {
  const r = db.reports.find((x) => x.id === id);
  const [text, setText] = useState("");
  const [ask, setAsk] = useState<"pause" | "refund" | "strike">();
  const [amount, setAmount] = useState("");
  const [why, setWhy] = useState("");
  if (!r) return null;

  const targetIsPro = r.targetId && !r.targetId.startsWith("sh");
  const target = r.targetId ? (targetIsPro ? db.pros.find((p) => p.id === r.targetId) : db.shops.find((s) => s.id === r.targetId)) : undefined;
  const pay = db.payments.find((p) => p.shiftId === r.shiftId);
  const shift = db.shifts.find((s) => s.id === r.shiftId);
  const left = pay ? pay.shopPays - pay.refunded : 0;
  const name = target ? ("name" in target ? target.name : target.business) : undefined;

  const close = (outcome: string) => actions.resolve(r.id, outcome);

  return (
    <Drawer onClose={onClose}>
      <div>
        <h3>{who(db, r)}</h3>
        <div className="row" style={{ marginTop: 8 }}>
          <Badge tone={r.status === "open" ? "solid" : "ok"}>{r.status === "open" ? "Open" : "Resolved"}</Badge>
          <Badge tone="muted">{r.reason}</Badge>
          <Badge tone="muted">{r.about}</Badge>
        </div>
      </div>

      {shift ? (
        <div className="notice info">
          Shift: {shift.role} at {shopName(db, shift.shopId)}, {shift.startTime} to {shift.endTime}. <Link href="/shifts" style={{ color: "var(--bronze)", fontWeight: 800 }}>All shifts</Link>
        </div>
      ) : null}

      <div className="section">
        <h4>Conversation with the user</h4>
        <div className="chat">
          {r.thread.map((m, i) => (
            <div key={i} className={`bubble ${m.from === "admin" ? "me" : ""}`}>
              <small>{m.from === "admin" ? "GigBarber team" : "User"} · {dateTime(m.at)}</small>
              {m.text}
            </div>
          ))}
        </div>
        {r.status === "open" ? (
          <>
            <textarea className="textarea" placeholder="Write a reply" value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply" />
            <div>
              <button className="btn" disabled={!text.trim()} onClick={() => { actions.reply(r.id, text.trim()); setText(""); }}>
                Send reply
              </button>
            </div>
          </>
        ) : null}
      </div>

      <div className="section">
        <h4>Chat history for this shift</h4>
        {r.chat.length === 0 ? (
          <small style={{ color: "var(--muted)" }}>No messages were sent.</small>
        ) : (
          <div className="chat">
            {r.chat.map((m, i) => (
              <div key={i} className={`bubble ${m.from === "shop" ? "me" : ""}`} style={m.flagged ? { borderColor: "var(--urgent)" } : undefined}>
                <small>{m.from === "shop" ? "Shop" : "Pro"}{m.flagged ? " · tried to share contact details" : ""}</small>
                {m.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {r.status === "resolved" ? (
        <>
          <div className="notice info">Outcome: {r.outcome}</div>
          <div>
            <button className="btn ghost" onClick={() => actions.reopen(r.id)}>
              Reopen
            </button>
          </div>
        </>
      ) : (
        <div className="section">
          <h4>Take action</h4>
          <div className="row">
            {pay && left > 0 ? (
              <button className="btn outline" onClick={() => { setAmount(String(left)); setAsk("refund"); }}>
                Refund shop
              </button>
            ) : null}
            {target && targetIsPro && (target as Pro).photo ? (
              <button className="btn outline" onClick={() => actions.removePhoto(target.id)}>
                Remove picture
              </button>
            ) : null}
            {target && targetIsPro ? (
              <button className="btn outline" onClick={() => setAsk("strike")}>
                Give strike
              </button>
            ) : null}
            {target && target.status === "active" ? (
              <button className="btn outline" onClick={() => setAsk("pause")}>
                Pause {name}
              </button>
            ) : null}
            {target ? (
              <button className="btn ghost" onClick={() => actions.warn(targetIsPro ? "pro" : "shop", target.id)}>
                Send warning
              </button>
            ) : null}
          </div>
          <div className="row">
            <button className="btn" onClick={() => close("Replied. No further action.")}>
              Mark as resolved
            </button>
          </div>
        </div>
      )}

      {ask === "pause" && target ? (
        <ReasonModal title={`Pause ${name}?`} confirm="Pause account" reasons={["Report under review", "Strikes", "Payment problem", "Other"]} onClose={() => setAsk(undefined)} onConfirm={(reason) => { actions.setStatus(targetIsPro ? "pro" : "shop", target.id, "paused", reason); close(`Paused ${name}`); setAsk(undefined); }} />
      ) : null}
      {ask === "strike" && target ? (
        <ReasonModal title={`Give ${name} a strike?`} text={`At ${db.settings.strikesToPause} strikes the account is paused by itself.`} confirm="Give strike" danger reasons={[r.reason, "Other"]} onClose={() => setAsk(undefined)} onConfirm={(reason) => { actions.strike(target.id, 1, reason); close(`Strike given to ${name}`); setAsk(undefined); }} />
      ) : null}
      {ask === "refund" && pay ? (
        <Modal title="Refund the shop" onClose={() => setAsk(undefined)}>
          <Field label="Amount to refund" hint={`Up to ${gbp(left)}`}>
            <div className="money">
              <b>£</b>
              <input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
            </div>
          </Field>
          <Field label="Reason" hint="Kept in the payment record. To change the split by hand, use Payments.">
            <textarea className="input" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} />
          </Field>
          <div className="row">
            <button className="btn danger" disabled={!Number(amount) || Number(amount) > left || !why.trim()} onClick={() => { actions.refund(pay.id, Number(amount), why.trim()); setWhy(""); close(`Refunded ${gbp(Number(amount))} to the shop`); setAsk(undefined); }}>
              Send refund
            </button>
            <button className="btn ghost" onClick={() => setAsk(undefined)}>
              Cancel
            </button>
          </div>
        </Modal>
      ) : null}
    </Drawer>
  );
}
