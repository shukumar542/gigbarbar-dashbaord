"use client";

import { useState } from "react";
import { Avatar, Badge, Drawer, Empty, Modal, PageHead, ReasonModal, Tabs } from "@/components/ui";
import { day, DOC_LABEL, ratingText, STATUS_LABEL } from "@/lib/format";
import { actions, useDB } from "@/lib/store";
import { V2 } from "@/lib/features";
import type { AccountStatus, DB, DocKey, Pro, Shop } from "@/lib/types";

const PAUSE_REASONS = ["Strikes", "Report under review", "Insurance ended", "Payment problem", "Other"];
const REMOVE_REASONS = ["Breaking the rules", "Fake documents", "Safety concern", "Asked to leave", "Other"];

const tone = (s: AccountStatus) => (s === "active" ? "ok" : s === "pending" ? "muted" : "urgent");

export default function Users() {
  const db = useDB();
  const [tab, setTab] = useState<"pros" | "shops">("pros");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | AccountStatus>("all");
  const [open, setOpen] = useState<{ kind: "pro" | "shop"; id: string }>();
  if (!db) return null;

  const match = (text: string) => text.toLowerCase().includes(q.toLowerCase());
  const pros = db.pros.filter((p) => (status === "all" || p.status === status) && match(`${p.name} ${p.area} ${p.email}`));
  const shops = db.shops.filter((s) => (status === "all" || s.status === status) && match(`${s.business} ${s.contact} ${s.area}`));
  const min = db.settings.minRatingsToShow;

  return (
    <>
      <PageHead title="Users" sub="Every pro and shop on GigBarber. Click a row to pause, remove or warn.">
        <Tabs value={tab} onChange={setTab} options={[{ id: "pros", label: "Pros", n: db.pros.length }, { id: "shops", label: "Shops", n: db.shops.length }]} />
      </PageHead>

      <div className="toolbar">
        <input className="input" placeholder={tab === "pros" ? "Search name, area or email" : "Search shop, contact or area"} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Waiting for review</option>
          <option value="paused">Paused</option>
          <option value="rejected">Rejected</option>
          <option value="removed">Removed</option>
        </select>
      </div>

      <div className="table-wrap">
        {tab === "pros" ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Pro</th>
                <th>Status</th>
                <th>Rating</th>
                <th className="num">Shifts</th>
                <th className="num">Strikes</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {pros.map((p) => (
                <tr key={p.id} onClick={() => setOpen({ kind: "pro", id: p.id })}>
                  <td>
                    <div className="who">
                      <Avatar name={p.name} />
                      <div>
                        <b>{p.name}</b>
                        <small>
                          {p.role} · {p.area}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={tone(p.status)}>{STATUS_LABEL[p.status]}</Badge>
                  </td>
                  <td className="stars">{ratingText(p.rating, p.ratingCount, min)}</td>
                  <td className="num">{p.shiftsDone}</td>
                  <td className="num">
                    {p.strikes} / {db.settings.strikesToPause}
                  </td>
                  <td>{day(p.joined)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Shop</th>
                <th>Status</th>
                <th>Rating</th>
                <th className="num">Shifts posted</th>
                <th>Free first shift</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s.id} onClick={() => setOpen({ kind: "shop", id: s.id })}>
                  <td>
                    <div className="who">
                      <Avatar name={s.business} shop />
                      <div>
                        <b>{s.business}</b>
                        <small>
                          {s.contact} · {s.area}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={tone(s.status)}>{STATUS_LABEL[s.status]}</Badge>
                  </td>
                  <td className="stars">{ratingText(s.rating, s.ratingCount, min)}</td>
                  <td className="num">{s.shiftsPosted}</td>
                  <td>{s.firstShiftUsed ? "Used" : "Not used yet"}</td>
                  <td>{day(s.joined)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(tab === "pros" ? pros : shops).length === 0 ? <Empty>No one matches your search.</Empty> : null}
      </div>

      {open ? <Detail db={db} kind={open.kind} id={open.id} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

function Detail({ db, kind, id, onClose }: { db: DB; kind: "pro" | "shop"; id: string; onClose: () => void }) {
  const [ask, setAsk] = useState<"pause" | "remove" | "strike">();
  const [viewDoc, setViewDoc] = useState<DocKey>();
  const pro = kind === "pro" ? db.pros.find((p) => p.id === id) : undefined;
  const shop = kind === "shop" ? db.shops.find((s) => s.id === id) : undefined;
  const u: Pro | Shop | undefined = pro ?? shop;
  if (!u) return null;
  const name = pro ? pro.name : shop!.business;
  const min = db.settings.minRatingsToShow;
  const history = db.shifts.filter((s) => (pro ? s.hiredProId === pro.id : s.shopId === shop!.id)).slice(0, 5);

  return (
    <Drawer onClose={onClose}>
      <div className="who">
        <Avatar name={name} lg shop={!!shop} photo={pro?.photo} />
        <div>
          <h3>{name}</h3>
          <Badge tone={tone(u.status)}>{STATUS_LABEL[u.status]}</Badge>
        </div>
      </div>
      {u.note ? <div className="notice">{u.note}</div> : null}

      <div className="section">
        <h4>Details</h4>
        <dl className="kv">
          {pro ? (
            <>
              <dt>Role</dt><dd>{pro.role}</dd>
              <dt>Qualification</dt><dd>{pro.qualification}</dd>
              <dt>Skills</dt><dd>{pro.skills.join(", ")}</dd>
            </>
          ) : (
            <>
              <dt>Contact</dt><dd>{shop!.contact}</dd>
              <dt>Type</dt><dd>{shop!.type}</dd>
            </>
          )}
          <dt>Email</dt><dd>{u.email}</dd>
          <dt>Phone</dt><dd>{u.phone}</dd>
          <dt>Area</dt><dd>{u.area}</dd>
          <dt>Joined</dt><dd>{day(u.joined)}</dd>
          <dt>Rating</dt>
          <dd className="stars">{ratingText(u.rating, u.ratingCount, min)} <span style={{ color: "var(--muted)", fontWeight: 500 }}>({u.ratingCount} ratings{u.ratingCount < min ? `, shown after ${min}` : ""})</span></dd>
          <dt>Warnings</dt><dd>{u.warnings}</dd>
          {pro ? (
            <>
              <dt>Picture</dt>
              <dd>
                {pro.photo ? (
                  <>
                    {pro.photo.startsWith("emoji:") ? `Emoji ${pro.photo.slice(6)}` : "Uploaded photo"} · {pro.photoChecked ? "checked" : "not checked yet"}{" "}
                    <button className="btn ghost sm" onClick={() => actions.removePhoto(pro.id)}>
                      Remove picture
                    </button>
                  </>
                ) : (
                  "None"
                )}
              </dd>
              <dt>Strikes</dt><dd>{pro.strikes} of {db.settings.strikesToPause}</dd>
              <dt>Shifts done</dt><dd>{pro.shiftsDone}</dd>
            </>
          ) : (
            <>
              <dt>Shifts posted</dt><dd>{shop!.shiftsPosted}</dd>
              <dt>Free first shift</dt><dd>{shop!.firstShiftUsed ? "Used" : "Not used yet"}</dd>
            </>
          )}
        </dl>
      </div>

      {pro ? (
        <div className="section">
          <h4>Checks</h4>
          {(Object.keys(pro.docs) as DocKey[]).map((k) => (
            <div className="doc" key={k}>
              <div className="grow">
                <b>{DOC_LABEL[k]}</b>
                {pro.docs[k].expiry ? <small>Ends {new Date(pro.docs[k].expiry!).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small> : null}
              </div>
              <Badge tone={pro.docs[k].state === "approved" ? "ok" : pro.docs[k].state === "rejected" ? "urgent" : "muted"}>{pro.docs[k].state === "missing" ? (k === "certificate" ? "None" : "Missing") : pro.docs[k].state === "submitted" ? "To check" : pro.docs[k].state === "approved" ? "Approved" : "Rejected"}</Badge>
              {pro.docs[k].state !== "missing" ? <button className="btn ghost sm" onClick={() => setViewDoc(k)}>View</button> : null}
            </div>
          ))}
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className="section">
          <h4>Recent shifts</h4>
          {history.map((s) => (
            <div className="doc" key={s.id}>
              <div className="grow">
                <b>{s.role}</b>
                <small>
                  {day(s.start)} · {s.startTime} to {s.endTime} · {s.area}
                </small>
              </div>
              <Badge tone={s.status === "cancelled" ? "urgent" : s.status === "done" ? "ok" : "muted"}>{s.status}</Badge>
            </div>
          ))}
        </div>
      ) : null}

      {pro ? (
        <div className="section">
          <h4>Tax details (admin only)</h4>
          {pro.tax ? (
            <dl className="kv">
              <dt>Date of birth</dt><dd>{new Date(pro.tax.dob).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</dd>
              <dt>Home address</dt><dd>{pro.tax.address}</dd>
              <dt>NI number or UTR</dt><dd>{pro.tax.utr}</dd>
            </dl>
          ) : (
            <small style={{ color: "var(--muted)" }}>Not given yet. The pro is asked before the first payout, and the payout is held until then.</small>
          )}
        </div>
      ) : null}

      {pro ? (
        <div className="section">
          <h4>{V2.hmrcExport ? "Payouts and tax" : "Payouts"}</h4>
          <div className="row">
            <button className="btn ghost sm" onClick={() => actions.info("Payout history shows here once the payment provider is connected")}>View payouts</button>
            <button className="btn ghost sm" onClick={() => actions.info("Bank details are held by the payment provider. Shown here once connected")}>Bank details</button>
            {V2.hmrcExport ? <button className="btn ghost sm" onClick={() => actions.info("HMRC export is made once real payments exist")}>Export for HMRC</button> : null}
          </div>
          <small style={{ color: "var(--muted)" }}>Placeholders until the backend is connected.</small>
        </div>
      ) : null}

      <div className="section">
        <h4>Actions</h4>
        <div className="row">
          {u.status === "active" ? (
            <button className="btn outline" onClick={() => setAsk("pause")}>
              Pause account
            </button>
          ) : u.status === "paused" || u.status === "removed" ? (
            <button className="btn" onClick={() => actions.setStatus(kind, id, "active")}>
              Make active again
            </button>
          ) : null}
          <button className="btn ghost" onClick={() => actions.warn(kind, id)} disabled={u.status === "removed"}>
            Send warning
          </button>
          {pro && pro.status !== "pending" && pro.status !== "rejected" ? (
            <>
              <button className="btn ghost" onClick={() => setAsk("strike")}>
                Give strike
              </button>
              <button className="btn ghost" disabled={pro.strikes === 0} onClick={() => actions.strike(pro.id, -1)}>
                Remove strike
              </button>
            </>
          ) : null}
          {u.status !== "removed" ? (
            <button className="btn danger" onClick={() => setAsk("remove")}>
              Remove account
            </button>
          ) : null}
        </div>
      </div>

      {viewDoc ? (
        <Modal title={`${DOC_LABEL[viewDoc]}: ${name}`} onClose={() => setViewDoc(undefined)}>
          <div style={{ height: 200, border: "1px dashed var(--line)", borderRadius: 12, display: "grid", placeItems: "center", color: "var(--muted)", textAlign: "center", padding: 16 }}>The uploaded file shows here.<br />Demo only: no real file yet. Documents are only seen by admin.</div>
          <button className="btn ghost" onClick={() => setViewDoc(undefined)}>Close</button>
        </Modal>
      ) : null}
      {ask === "pause" ? (
        <ReasonModal title={`Pause ${name}?`} text="They cannot take or post shifts until you make them active again." confirm="Pause account" reasons={PAUSE_REASONS} onClose={() => setAsk(undefined)} onConfirm={(r) => { actions.setStatus(kind, id, "paused", r); setAsk(undefined); }} />
      ) : null}
      {ask === "remove" ? (
        <ReasonModal title={`Remove ${name}?`} text="This closes the account. You can bring it back later if needed." confirm="Remove account" danger reasons={REMOVE_REASONS} onClose={() => setAsk(undefined)} onConfirm={(r) => { actions.setStatus(kind, id, "removed", r); setAsk(undefined); }} />
      ) : null}
      {ask === "strike" && pro ? (
        <ReasonModal title={`Give ${pro.name} a strike?`} text={`At ${db.settings.strikesToPause} strikes the account is paused by itself.`} confirm="Give strike" danger reasons={["No-show", "Late cancel", "Late", "Behaviour", "Other"]} onClose={() => setAsk(undefined)} onConfirm={(r) => { actions.strike(pro.id, 1, r); setAsk(undefined); }} />
      ) : null}
    </Drawer>
  );
}
