"use client";

import { useState } from "react";
import { Badge, Empty, Modal, PageHead, ReasonModal, Tabs } from "@/components/ui";
import { DATA_MONTH_MS as MONTH, dataDaysLeft, dateTime, day } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
import type { DataRequest, DB } from "@/lib/types";


const who = (db: DB, r: DataRequest) => (r.role === "pro" ? db.pros.find((p) => p.id === r.userId)?.name : db.shops.find((s) => s.id === r.userId)?.business) ?? "Unknown user";
const KIND = { export: "Send a copy of their data", erase: "Delete their data" } as const;
const DECLINE_REASONS = ["We must keep records by law (tax or payment)", "Could not confirm who asked", "Other"];

export default function DataRequests() {
  const db = useDB();
  return db ? <Body db={db} /> : null;
}

function Body({ db }: { db: DB }) {
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [openId, setOpenId] = useState<string>();
  const [declining, setDeclining] = useState(false);
  const [now] = useState(() => Date.now());

  const open = db.dataRequests.filter((r) => r.status === "open");
  const closed = db.dataRequests.filter((r) => r.status !== "open");
  const rows = (tab === "open" ? open : closed).slice().sort((a, b) => a.at - b.at);
  const cur = db.dataRequests.find((r) => r.id === openId);

  return (
    <>
      <PageHead title="Data requests" sub="People can ask for a copy of their data or ask us to delete it (UK GDPR). Answer within one month.">
        <Tabs value={tab} onChange={setTab} options={[{ id: "open", label: "Open", n: open.length }, { id: "closed", label: "Closed", n: closed.length }]} />
      </PageHead>

      <div className="table-wrap">
        <table className="tbl cards">
          <thead>
            <tr>
              <th>Asked</th>
              <th>Who</th>
              <th>What they want</th>
              <th>Answer by</th>
              <th>Days left</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const due = r.at + MONTH;
              const late = r.status === "open" && due < now;
              const soon = r.status === "open" && !late && due - now < 7 * 24 * 3600 * 1000;
              return (
                <tr key={r.id} onClick={() => setOpenId(r.id)}>
                  <td data-label="Asked">{dateTime(r.at)}</td>
                  <td data-label="Who">
                    <b>{who(db, r)}</b>
                    <br />
                    <small style={{ color: "var(--muted)" }}>{r.role === "pro" ? "Pro" : "Shop"}</small>
                  </td>
                  <td data-label="What they want">{r.kind === "export" ? "Copy of their data" : "Delete their data"}</td>
                  <td data-label="Answer by">{day(due)}</td>
                  <td data-label="Days left">{r.status === "open" ? (late ? `${-dataDaysLeft(r.at, now)} days late` : `${dataDaysLeft(r.at, now)} days`) : ""}</td>
                  <td data-label="Status">
                    <Badge tone={r.status === "done" ? "ok" : r.status === "declined" ? "muted" : late ? "urgent" : soon ? "urgent" : "muted"}>
                      {r.status === "done" ? "Done" : r.status === "declined" ? "Declined" : late ? "Late" : soon ? "Due soon" : "Open"}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <Empty>{tab === "open" ? "No open data requests." : "Nothing closed yet."}</Empty> : null}
      </div>

      {cur ? (
        <Modal title={`${who(db, cur)}: ${cur.kind === "export" ? "copy of data" : "delete data"}`} onClose={() => { setOpenId(undefined); setDeclining(false); }}>
          <dl className="kv">
            <dt>Asked</dt><dd>{dateTime(cur.at)}</dd>
            <dt>Answer by</dt><dd>{day(cur.at + MONTH)}</dd>
            <dt>They want</dt><dd>{KIND[cur.kind]}</dd>
            {cur.note ? (
              <>
                <dt>Note</dt><dd>{cur.note}</dd>
              </>
            ) : null}
          </dl>
          {cur.status === "open" ? (
            <>
              <div className="notice info">
                {cur.kind === "export"
                  ? "Collect their profile, shifts, payments and messages and send them to their email. Demo only: nothing is sent."
                  : "Deleting closes the account and removes their personal data. We keep only what the law needs (for example payment records). Demo only: this closes the account here."}
              </div>
              <div className="row">
                <button
                  className={cur.kind === "erase" ? "btn danger" : "btn"}
                  onClick={() => {
                    actions.completeData(cur.id);
                    setOpenId(undefined);
                  }}
                >
                  {cur.kind === "export" ? "Mark as sent" : "Delete their data"}
                </button>
                <button className="btn ghost" onClick={() => setDeclining(true)}>
                  Decline
                </button>
              </div>
            </>
          ) : null}
        </Modal>
      ) : null}

      {declining && cur ? (
        <ReasonModal
          title="Decline this request?"
          text="They will be told why. We must still explain our reason."
          confirm="Decline request"
          danger
          reasons={DECLINE_REASONS}
          onClose={() => setDeclining(false)}
          onConfirm={(reason) => {
            actions.declineData(cur.id, reason);
            setDeclining(false);
            setOpenId(undefined);
          }}
        />
      ) : null}
    </>
  );
}
