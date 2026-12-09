"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./icons";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Badge({ tone, children }: { tone?: "muted" | "ok" | "urgent" | "solid"; children: ReactNode }) {
  return <span className={`badge ${tone ?? ""}`}>{children}</span>;
}

export function Stat({ icon, label, value, note, gold, href }: { icon: string; label: string; value: ReactNode; note?: ReactNode; gold?: boolean; href?: string }) {
  const inner = (
    <>
      <div className="k">
        <Icon name={icon} /> {label}
      </div>
      <div className={`v ${gold ? "gold" : ""}`}>{value}</div>
      {note ? <div className="d">{note}</div> : null}
    </>
  );
  return href ? (
    <Link className="stat" href={href}>
      {inner}
    </Link>
  ) : (
    <div className="stat">{inner}</div>
  );
}

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; n?: number }[] }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} className={value === o.id ? "on" : ""} onClick={() => onChange(o.id)}>
          {o.label}
          {o.n !== undefined ? <span className="n">{o.n}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}

export function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEscape(onClose);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="row between">
          <span />
          <button className="btn ghost sm" onClick={onClose} aria-label="Close">
            <Icon name="close" /> Close
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEscape(onClose);
  return (
    <div className="overlay center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

/** Asks for a reason before a serious action (pause, remove, reject, cancel). */
export function ReasonModal({ title, text, confirm, danger, reasons, onClose, onConfirm }: { title: string; text?: string; confirm: string; danger?: boolean; reasons?: string[]; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [pick, setPick] = useState(reasons?.[0] ?? "");
  const [note, setNote] = useState("");
  const reason = [pick, note.trim()].filter(Boolean).join(": ");
  return (
    <Modal title={title} onClose={onClose}>
      {text ? <p className="sub">{text}</p> : null}
      {reasons ? (
        <Field label="Reason">
          <select className="select" value={pick} onChange={(e) => setPick(e.target.value)}>
            {reasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field label={reasons ? "Notes (optional)" : "Reason"} hint="The user sees this. Keep it short and polite.">
        <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="row">
        <button className={`btn ${danger ? "danger" : ""}`} disabled={!reason} onClick={() => onConfirm(reason)}>
          {confirm}
        </button>
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Avatar({ name, shop, lg, photo }: { name: string; shop?: boolean; lg?: boolean; photo?: string }) {
  if (photo)
    return (
      <span className={`avatar ${lg ? "lg" : ""}`} title="Profile picture">
        {photo.startsWith("emoji:") ? photo.slice(6) : "\u{1F4F7}"}
      </span>
    );
  const t = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return <span className={`avatar ${shop ? "shop" : ""} ${lg ? "lg" : ""}`}>{t}</span>;
}
