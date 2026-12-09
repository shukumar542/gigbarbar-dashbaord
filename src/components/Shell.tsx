"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logout, useAuthed } from "@/lib/auth";
import { actions, useDB, useToast } from "@/lib/store";
import { Icon } from "./icons";

const NAV = [
  { href: "/", label: "Overview", icon: "home" },
  { href: "/approvals", label: "Approvals", icon: "shield", count: "approvals" },
  { href: "/users", label: "Users", icon: "users" },
  { href: "/shifts", label: "Shifts", icon: "calendar" },
  { href: "/payments", label: "Payments", icon: "card" },
  { href: "/reports", label: "Reports", icon: "flag", count: "reports" },
  { href: "/data-requests", label: "Data requests", icon: "shield", count: "data" },
  { href: "/settings", label: "Settings", icon: "sliders" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const authed = useAuthed();
  const db = useDB();
  const toast = useToast();
  const path = usePathname();
  const router = useRouter();
  // The phone menu closes by itself when the page changes, because it is tied to the page it was opened on.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;

  // Not signed in: go to the login page.
  useEffect(() => {
    if (authed === false) router.replace("/login");
  }, [authed, router]);

  if (!authed || !db) return <div style={{ minHeight: "100vh", visibility: "hidden" }}>{children}</div>;

  const counts = {
    approvals: db.pros.filter((p) => p.status === "pending").length,
    reports: db.reports.filter((r) => r.status === "open").length,
    data: db.dataRequests.filter((r) => r.status === "open").length,
  };

  return (
    <div className="app">
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main menu">
        <div className="brand">
          <Image src="/logo.svg" alt="" width={38} height={38} unoptimized />
          <div>
            <b>
              Gig<span>Barber</span>
            </b>
            <small>Admin</small>
          </div>
        </div>
        <nav className="nav">
          {NAV.map((n) => {
            const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
            const c = "count" in n ? counts[n.count] : 0;
            return (
              <Link key={n.href} href={n.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
                <Icon name={n.icon} />
                {n.label}
                {c > 0 ? <span className="count">{c}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className="side-foot">
          <small>Signed in as GigBarber team</small>
          <button
            className="btn ghost sm"
            onClick={() => {
              logout();
              router.replace("/login");
            }}
          >
            <Icon name="logout" /> Log out
          </button>
          <button className="btn ghost sm" onClick={() => actions.resetDemo()}>
            Reset demo data
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="topbar">
          <button className="btn ghost sm" onClick={() => setOpenAt(open ? null : path)} aria-label="Menu" aria-expanded={open}>
            <Icon name={open ? "close" : "menu"} />
          </button>
          <b>
            Gig<span style={{ color: "var(--bronze)" }}>Barber</span> Admin
          </b>
        </div>
        <main className="page">{children}</main>
      </div>
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
