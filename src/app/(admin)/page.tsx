"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Empty, PageHead, Stat } from "@/components/ui";
import { ago, dataDaysLeft, gbp, hoursWaiting } from "@/lib/format";
import { useDB } from "@/lib/store";

export default function Overview() {
  const db = useDB();
  return db ? <Body db={db} /> : null;
}

function Body({ db }: { db: NonNullable<ReturnType<typeof useDB>> }) {
  const [now] = useState(() => Date.now());
  const { settings: set } = db;

  const paid = db.payments.filter((p) => p.status === "paid" || p.status === "partly-refunded");
  const income = paid.filter((p) => !p.firstShiftFree).reduce((n, p) => n + p.fee, 0);
  const volume = paid.reduce((n, p) => n + p.shopPays, 0);
  const held = db.payments.filter((p) => p.status === "held");
  const pending = db.pros.filter((p) => p.status === "pending");
  const overdue = pending.filter((p) => hoursWaiting(p) > set.verificationTargetHours);
  const openReports = db.reports.filter((r) => r.status === "open");
  const activeUsers = db.pros.filter((p) => p.status === "active").length + db.shops.filter((s) => s.status === "active").length;

  const statusBars = (["open", "booked", "done", "cancelled"] as const).map((k) => ({ k, n: db.shifts.filter((s) => s.status === k).length }));
  const max = Math.max(1, ...statusBars.map((b) => b.n));

  const soon = db.pros
    .filter((p) => p.status === "active" && p.docs.insurance.expiry)
    .map((p) => ({ p, days: Math.round((new Date(p.docs.insurance.expiry!).getTime() - now) / 86400000) }))
    .filter((x) => x.days <= set.insuranceReminderDays)
    .sort((a, b) => a.days - b.days);

  const dataOpen = db.dataRequests.filter((r) => r.status === "open");
  const dataLate = dataOpen.filter((r) => dataDaysLeft(r.at, now) <= 7);
  const dataLeast = dataLate.length ? Math.min(...dataLate.map((r) => dataDaysLeft(r.at, now))) : 0;
  const attention = [
    pending.length > 0 && { href: "/approvals", icon: "shield", text: `${pending.length} pro${pending.length === 1 ? "" : "s"} waiting for approval`, hot: overdue.length > 0, sub: overdue.length > 0 ? `${overdue.length} waiting longer than ${set.verificationTargetHours} hours` : `Target is ${set.verificationTargetHours} hours` },
    openReports.length > 0 && { href: "/reports", icon: "flag", text: `${openReports.length} open report${openReports.length === 1 ? "" : "s"}`, sub: "Reply, refund, give a strike or pause an account" },
    held.length > 0 && { href: "/payments", icon: "card", text: `${held.length} payment${held.length === 1 ? "" : "s"} on hold`, sub: `${gbp(held.reduce((n, p) => n + p.shopPays, 0))} held in total` },
    dataOpen.length > 0 && { href: "/data-requests", icon: "shield", text: `${dataOpen.length} data request${dataOpen.length === 1 ? "" : "s"} open`, hot: dataLate.length > 0, sub: dataLate.length > 0 ? `${dataLate.length} due within 7 days. ${dataLeast < 0 ? `One is ${-dataLeast} days late` : `Next one in ${dataLeast} days`}` : "Copy or delete a person's data. Answer within one month" },
    soon.length > 0 && { href: "/users", icon: "alert", text: `${soon.length} pro insurance${soon.length === 1 ? "" : "s"} ending soon`, sub: soon.map((x) => `${x.p.name} (${x.days < 0 ? "ended" : `${x.days} days`})`).join(", ") },
  ].filter(Boolean) as { href: string; icon: string; text: string; sub: string; hot?: boolean }[];

  return (
    <>
      <PageHead title="Overview" sub="How GigBarber is doing right now." />

      <div className="grid c4">
        <Stat icon="pound" label="Fee income" gold value={gbp(income)} note={`from ${gbp(volume)} paid by shops`} />
        <Stat icon="calendar" label="Shifts posted" value={db.shifts.length} note={`${db.shifts.filter((s) => s.status === "done").length} completed`} href="/shifts" />
        <Stat icon="users" label="Active users" value={activeUsers} note={`${db.pros.filter((p) => p.status === "active").length} pros, ${db.shops.filter((s) => s.status === "active").length} shops`} href="/users" />
        <Stat icon="flag" label="Open reports" value={openReports.length} note={openReports.length ? "Needs a reply" : "All clear"} href="/reports" />
      </div>

      <div className="grid split">
        <section className="card">
          <h2>Needs your attention</h2>
          {attention.length === 0 ? (
            <Empty>Nothing waiting. Good work.</Empty>
          ) : (
            <ul className="activity">
              {attention.map((a) => (
                <li key={a.href}>
                  <Link href={a.href} style={{ display: "flex", gap: 12, width: "100%", alignItems: "center" }}>
                    <span style={{ color: a.hot ? "var(--urgent)" : "var(--bronze)" }}>
                      <Icon name={a.icon} />
                    </span>
                    <span style={{ flex: 1 }}>
                      <b>{a.text}</b>
                      <br />
                      <small style={{ color: "var(--muted)" }}>{a.sub}</small>
                    </span>
                    <span style={{ color: "var(--bronze)", fontWeight: 800 }}>Open</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Shifts by status</h2>
          <div className="bars" role="img" aria-label={statusBars.map((b) => `${b.k}: ${b.n}`).join(", ")}>
            {statusBars.map((b) => (
              <div className="bar" key={b.k}>
                <em>{b.n}</em>
                <div className="fill" style={{ height: `${(b.n / max) * 100}%` }} />
                <span style={{ textTransform: "capitalize" }}>{b.k}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card">
        <h2>Recent activity</h2>
        <ul className="activity">
          {db.activity.slice(0, 8).map((a) => (
            <li key={a.id}>
              <span className="dot" />
              {a.text}
              <time>{ago(a.at)}</time>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
