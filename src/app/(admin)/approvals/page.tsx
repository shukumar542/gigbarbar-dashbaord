"use client";

import { useState } from "react";
import { Avatar, Badge, Empty, Modal, PageHead, ReasonModal, Tabs } from "@/components/ui";
import { allDocsApproved, DOC_LABEL, ago, daysUntil, hoursWaiting } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
import type { DocKey, Pro } from "@/lib/types";

const DOC_KEYS: DocKey[] = ["id", "insurance", "certificate"];
const REJECT_REASONS = ["Photo is not clear", "Name does not match", "Document is out of date", "Document looks wrong", "Missing document"];

export default function Approvals() {
  const db = useDB();
  const [tab, setTab] = useState<"waiting" | "recheck" | "ending" | "rejected">("waiting");
  const [now] = useState(() => (typeof window === "undefined" ? 0 : Date.now())); // read in the browser only
  const [view, setView] = useState<{ pro: Pro; key: DocKey }>();
  const [rejectDoc, setRejectDoc] = useState<{ pro: Pro; key: DocKey }>();
  const [rejectPro, setRejectPro] = useState<Pro>();
  // What the admin checked on the insurance paper. Both ticks and an end date are needed to approve it.
  const [ins, setIns] = useState<Record<string, { pl: boolean; tc: boolean; expiry: string }>>({});
  if (!db) return null;

  const waiting = db.pros.filter((p) => p.status === "pending").sort((a, b) => a.joined - b.joined);
  const rejected = db.pros.filter((p) => p.status === "rejected");
  // A pro who replaced a document must be checked again before taking new shifts.
  const recheck = db.pros.filter((p) => p.status === "active" && DOC_KEYS.some((k) => p.docs[k].state === "submitted"));
  // Active pros whose insurance ends within the reminder window (30 days), or already ended.
  const ending = db.pros.filter((p) => p.status === "active" && p.docs.insurance.expiry && daysUntil(p.docs.insurance.expiry, now) <= db.settings.insuranceReminderDays);
  const list = tab === "waiting" ? waiting : tab === "recheck" ? recheck : tab === "ending" ? ending : rejected;
  const checking = tab === "waiting" || tab === "recheck";

  return (
    <>
      <PageHead title="Approvals" sub={`New pros cannot take shifts until their photo ID and insurance are checked. The certificate is optional. Target: ${db.settings.verificationTargetHours} hours.`}>
        <Tabs value={tab} onChange={setTab} options={[{ id: "waiting", label: "Waiting", n: waiting.length }, { id: "recheck", label: "Replaced documents", n: recheck.length }, { id: "ending", label: "Insurance ending", n: ending.length }, { id: "rejected", label: "Rejected", n: rejected.length }]} />
      </PageHead>

      {list.length === 0 ? <Empty>{tab === "waiting" ? "No pros are waiting for approval." : tab === "recheck" ? "No replaced documents to check." : tab === "ending" ? "No insurance ends soon." : "No rejected registrations."}</Empty> : null}

      <div className="grid c2">
        {list.map((p) => {
          const hrs = hoursWaiting(p);
          const late = tab === "waiting" && hrs > db.settings.verificationTargetHours;
          return (
            <section className="card" key={p.id}>
              <div className="row between">
                <div className="who">
                  <Avatar name={p.name} lg />
                  <div>
                    <b style={{ fontSize: 18 }}>{p.name}</b>
                    <small>
                      {p.role} · {p.area}
                    </small>
                    <small style={{ display: "block" }}>{p.qualification}</small>
                  </div>
                </div>
                {tab === "waiting" ? <Badge tone={late ? "urgent" : "muted"}>{late ? `Late: ${hrs} h` : `${hrs} h waiting`}</Badge> : tab === "recheck" ? <Badge tone="urgent">Cannot take new shifts</Badge> : tab === "ending" ? <Badge tone="urgent">Insurance ending</Badge> : <Badge tone="urgent">Rejected</Badge>}
              </div>

              <div className="section">
                <h4>Documents</h4>
                {tab === "recheck" ? <div className="notice">{p.name} replaced a document. They cannot take new shifts until you have checked it again.</div> : null}
                {DOC_KEYS.map((k) => {
                  const d = p.docs[k];
                  const endsOn = k === "insurance" ? (ins[p.id]?.expiry || d.expiry) : undefined;
                  const left = endsOn ? daysUntil(endsOn, now) : undefined;
                  const ended = left !== undefined && left < 0; // a finished file cannot be approved
                  const soon = left !== undefined && left >= 0 && left <= db.settings.insuranceReminderDays;
                  return (
                    <div className="doc" key={k}>
                      <div className="grow">
                        <b>{DOC_LABEL[k]}</b>
                        <small>
                          {d.state === "missing" ? (k === "insurance" ? "Pro said: not insured yet" : k === "certificate" ? "Optional, not uploaded" : "Not uploaded") : d.expiry ? `Ends ${new Date(d.expiry).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "Uploaded"}
                          {d.note ? ` · ${d.note}` : ""}
                        </small>
                        {k === "insurance" && d.state !== "missing" && (ended || soon) ? (
                          <div className="notice" style={{ marginTop: 6, borderColor: "var(--urgent)", color: "var(--urgent)", fontWeight: 700 }}>
                            {ended ? `Insurance ended ${-left!} day${left === -1 ? "" : "s"} ago. A finished file cannot be approved.` : `Insurance ends in ${left} day${left === 1 ? "" : "s"}.`}
                          </div>
                        ) : null}
                        {k === "insurance" && checking && d.state === "submitted" ? (
                          <div className="row" style={{ gap: 12, marginTop: 6, flexWrap: "wrap" }}>
                            <label className="row" style={{ gap: 6, cursor: "pointer" }}>
                              <input type="checkbox" checked={ins[p.id]?.pl ?? false} onChange={(e) => setIns((x) => ({ ...x, [p.id]: { pl: e.target.checked, tc: x[p.id]?.tc ?? false, expiry: x[p.id]?.expiry ?? d.expiry ?? "" } }))} />
                              <small>Public liability covered</small>
                            </label>
                            <label className="row" style={{ gap: 6, cursor: "pointer" }}>
                              <input type="checkbox" checked={ins[p.id]?.tc ?? false} onChange={(e) => setIns((x) => ({ ...x, [p.id]: { pl: x[p.id]?.pl ?? false, tc: e.target.checked, expiry: x[p.id]?.expiry ?? d.expiry ?? "" } }))} />
                              <small>Treatment cover</small>
                            </label>
                            <label className="row" style={{ gap: 6 }}>
                              <small>Ends on</small>
                              <input className="input" type="date" style={{ width: 160 }} value={ins[p.id]?.expiry ?? d.expiry ?? ""} onChange={(e) => setIns((x) => ({ ...x, [p.id]: { pl: x[p.id]?.pl ?? false, tc: x[p.id]?.tc ?? false, expiry: e.target.value } }))} />
                            </label>
                          </div>
                        ) : null}
                      </div>
                      <Badge tone={d.state === "approved" ? "ok" : d.state === "rejected" ? "urgent" : "muted"}>{d.state === "missing" ? (k === "certificate" ? "None" : "Missing") : d.state === "submitted" ? "To check" : d.state === "approved" ? "Approved" : "Rejected"}</Badge>
                      <div className="row" style={{ gap: 6 }}>
                        {d.state !== "missing" ? (
                          <button className="btn ghost sm" onClick={() => setView({ pro: p, key: k })}>
                            View
                          </button>
                        ) : null}
                        {checking && d.state === "submitted" ? (
                          <>
                            <button
                              className="btn sm"
                              disabled={k === "insurance" && (!(ins[p.id]?.pl && ins[p.id]?.tc && endsOn) || ended)}
                              title={k === "insurance" ? (ended ? "The insurance has ended" : "Tick both covers and set the end date first") : undefined}
                              onClick={() => actions.reviewDoc(p.id, k, "approved", undefined, k === "insurance" ? ins[p.id]?.expiry || d.expiry : undefined)}
                            >
                              Approve
                            </button>
                            <button className="btn danger sm" onClick={() => setRejectDoc({ pro: p, key: k })}>
                              Reject
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
                {p.photo ? (
                  <div className="doc">
                    <Avatar name={p.name} photo={p.photo} />
                    <div className="grow">
                      <b>Profile picture (optional)</b>
                      <small>Checked with the insurance check: approving the insurance approves the picture too.</small>
                    </div>
                    <button className="btn danger sm" onClick={() => actions.removePhoto(p.id)}>
                      Remove
                    </button>
                  </div>
                ) : null}
              </div>

              {tab === "recheck" ? (
                <small style={{ color: "var(--muted)" }}>Approve or reject the replaced document. Until then the pro cannot take new shifts.</small>
              ) : tab === "ending" ? (
                <small style={{ color: "var(--muted)" }}>The pro is reminded {db.settings.insuranceReminderDays} and {db.settings.insuranceFinalReminderDays} days before. When it ends they cannot take shifts until a new file is approved.</small>
              ) : tab === "waiting" ? (
                <>
                  {!allDocsApproved(p) ? <div className="notice info">Approve the photo ID and insurance first, and check any certificate that was uploaded. A pro without checked insurance cannot take shifts.</div> : null}
                  <div className="row">
                    <button className="btn" disabled={!allDocsApproved(p)} onClick={() => actions.decidePro(p.id, "approve")}>
                      Approve registration
                    </button>
                    <button className="btn danger" onClick={() => setRejectPro(p)}>
                      Reject
                    </button>
                  </div>
                  <small style={{ color: "var(--muted)" }}>Signed up {ago(p.joined)}</small>
                </>
              ) : (
                <div className="notice">{p.note}</div>
              )}
            </section>
          );
        })}
      </div>

      {view ? (
        <Modal title={`${DOC_LABEL[view.key]}: ${view.pro.name}`} onClose={() => setView(undefined)}>
          <div style={{ height: 220, border: "1px dashed var(--line)", borderRadius: 12, display: "grid", placeItems: "center", color: "var(--muted)", textAlign: "center", padding: 16 }}>
            The uploaded file shows here.
            <br />
            Demo only: no real file yet. Documents are only seen by admin.
          </div>
          <button className="btn ghost" onClick={() => setView(undefined)}>
            Close
          </button>
        </Modal>
      ) : null}

      {rejectDoc ? (
        <ReasonModal
          title={`Reject ${DOC_LABEL[rejectDoc.key]}`}
          text={`${rejectDoc.pro.name} will be asked to upload it again.`}
          confirm="Reject document"
          danger
          reasons={REJECT_REASONS}
          onClose={() => setRejectDoc(undefined)}
          onConfirm={(r) => {
            actions.reviewDoc(rejectDoc.pro.id, rejectDoc.key, "rejected", r);
            setRejectDoc(undefined);
          }}
        />
      ) : null}

      {rejectPro ? (
        <ReasonModal
          title={`Reject ${rejectPro.name}?`}
          text="They will be told their registration was not approved and why."
          confirm="Reject registration"
          danger
          reasons={REJECT_REASONS}
          onClose={() => setRejectPro(undefined)}
          onConfirm={(r) => {
            actions.decidePro(rejectPro.id, "reject", r);
            setRejectPro(undefined);
          }}
        />
      ) : null}
    </>
  );
}
