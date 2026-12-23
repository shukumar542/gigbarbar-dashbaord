"use client";

import { useState } from "react";
import { Field, PageHead } from "@/components/ui";
import { gbp } from "@/lib/format";
import { split } from "@/lib/seed";
import { actions, useDB } from "@/lib/store";
import { V2 } from "@/lib/features";
import type { Settings } from "@/lib/types";

export default function SettingsPage() {
  const db = useDB();
  if (!db) return null;
  return <Form initial={db.settings} />;
}

type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];

function Form({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  const num = (k: NumKey, label: string, opts: { suffix?: string; money?: boolean; hint?: string; max?: number }) => (
    <Field label={label} hint={opts.hint}>
      <div className={opts.suffix ? "suffix" : ""}>
        <input
          className="input"
          inputMode="numeric"
          value={String(s[k])}
          onChange={(e) => {
            const v = Math.min(opts.max ?? 100000, Number(e.target.value.replace(/\D/g, "")));
            setS((p) => ({ ...p, [k]: v }));
          }}
        />
        {opts.suffix ? <b>{opts.suffix}</b> : null}
      </div>
    </Field>
  );

  const ex = split(100, s.serviceFeePercent);
  const ex2 = split(150, s.proHasClientsFeePercent);

  return (
    <>
      <PageHead title="Settings" sub="Change fees, distances and rules without new code. Changes reach the apps once the backend is connected." />

      <div className="grid c2">
        <section className="card">
          <h2>Fees</h2>
          {V2.urgentFee ? num("urgentFeePercent", "Service fee (urgent shifts)", { suffix: "%", max: 100, hint: "Charged to the shop instead of the normal fee when a shift is urgent. Pros pay nothing." }) : null}
          {num("serviceFeePercent", "Service fee (shifts)", { suffix: "%", max: 100, hint: "Charged to the shop, on top of the pro's price. Pros pay nothing." })}
          <div className="notice info">
            Example: the pro asks to take home <b>{gbp(ex.proGets)}</b>. The shop pays <b>{gbp(100)}</b>. GigBarber keeps <b>{gbp(ex.fee)}</b>. The apps never show the fee.
          </div>
          {num("proHasClientsFeePercent", "Fee for \"Pro has clients\"", { suffix: "%", max: 100, hint: "Same as normal shifts. Charged to the shop, never the pro." })}
          <div className="notice info">
            Example: a Pro has clients fee of <b>{gbp(150)}</b> gives GigBarber <b>{gbp(ex2.fee)}</b>, paid by the shop.
          </div>
          <label className="row" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={s.firstShiftFree} onChange={(e) => setS((p) => ({ ...p, firstShiftFree: e.target.checked }))} style={{ width: 20, height: 20, accentColor: "#CD7F32" }} />
            <span>
              <b>First shift is free</b>
              <br />
              <small style={{ color: "var(--muted)" }}>One per shop account. No service fee on it.</small>
            </span>
          </label>
        </section>

        <section className="card">
          <h2>Cancellations and strikes</h2>
          {num("shopCancelHours", "Early or late: hours before the shift", { suffix: "hours", max: 240, hint: "Cancelling earlier than this counts as early. The shop gets no strikes." })}
          {num("shopCancelOver24hPays", `Shop cancels more than ${s.shopCancelHours} hours before: shop pays`, { suffix: "%", max: 100 })}
          {num("shopCancelUnder24hProGets", `Shop cancels under ${s.shopCancelHours} hours: pro gets`, { suffix: "%", max: 100 })}
          {num("shopCancelOnDayProGets", "Shop cancels on the day: pro gets", { suffix: "%", max: 100 })}
          {num("strikesToPause", "Strikes that pause an account", { max: 10, hint: "A pro who cancels late or does not turn up gets a strike. The shop pays nothing." })}
        </section>

        <section className="card">
          <h2>Ratings</h2>
          {num("minRatingsToShow", "Ratings needed before one is shown", { max: 20, hint: "Applies to the overall rating, each skill and each category. Until then it shows as New." })}
          <div className="grid">
            <small style={{ color: "var(--muted)" }}>Pros are rated on skill, punctuality, professionalism, reliability and communication.</small>
            <small style={{ color: "var(--muted)" }}>Shops are rated on payment, environment, treatment, accuracy and perks.</small>
          </div>
        </section>

        <section className="card">
          <h2>Checks and payouts</h2>
          {num("autoConfirmHours", "Confirm a shift by itself after", { suffix: "hours", max: 240, hint: "After a shift ends, if nobody confirmed it and nobody reported a problem, it confirms itself and the pro is paid." })}
          {num("verificationTargetHours", "Target time to check a new pro", { suffix: "hours", max: 240, hint: "Approvals older than this show as late." })}
          {num("insuranceReminderDays", "Insurance reminder", { suffix: "days", max: 120, hint: "Pros are reminded this long before their insurance ends." })}
          {num("insuranceFinalReminderDays", "Second insurance reminder", { suffix: "days", max: 60, hint: "A closer reminder, 7 days before by default." })}
        </section>
      </div>

      <section className="card">
        <h2>Lists</h2>
        <Chips label="Professional types" items={s.roles} onChange={(v) => setS((p) => ({ ...p, roles: v as string[] }))} hint="Add makeup, nails or beauty here later. No code needed." />
        <Chips label="Skills" items={s.skills} onChange={(v) => setS((p) => ({ ...p, skills: v as string[] }))} />
        {V2.citiesLanguages ? <Chips label="Cities" items={s.cities} onChange={(v) => setS((p) => ({ ...p, cities: v as string[] }))} hint="Where GigBarber runs. Add a city when you open it." /> : null}
        {V2.citiesLanguages ? <Chips label="Languages" items={s.languages} onChange={(v) => setS((p) => ({ ...p, languages: v as string[] }))} /> : null}
        <Chips label="Report reasons" items={s.reportReasons} onChange={(v) => setS((p) => ({ ...p, reportReasons: v as string[] }))} />
        <Chips label="Travel distances (miles)" items={s.travelMiles} numeric onChange={(v) => setS((p) => ({ ...p, travelMiles: v as number[] }))} />
      </section>

      <div className="row" style={{ position: "sticky", bottom: 16, background: "var(--deep)", border: "1px solid var(--line)", borderRadius: 16, padding: 12, justifyContent: "space-between" }}>
        <span style={{ color: dirty ? "var(--bronze)" : "var(--muted)", fontWeight: 700 }}>{dirty ? "You have unsaved changes" : "All changes saved"}</span>
        <span className="row">
          <button className="btn ghost" disabled={!dirty} onClick={() => setS(initial)}>
            Undo
          </button>
          <button className="btn" disabled={!dirty} onClick={() => actions.updateSettings(s)}>
            Save settings
          </button>
        </span>
      </div>
    </>
  );
}

function Chips({ label, items, onChange, numeric, hint }: { label: string; items: (string | number)[]; onChange: (v: (string | number)[]) => void; numeric?: boolean; hint?: string }) {
  const [text, setText] = useState("");
  const add = () => {
    const t = text.trim();
    if (!t) return;
    const v = numeric ? Number(t) : t;
    if (numeric && !v) return;
    if (!items.includes(v)) onChange(numeric ? [...(items as number[]), v as number].sort((a, b) => a - b) : [...items, v]);
    setText("");
  };
  return (
    <div className="section">
      <h4>{label}</h4>
      <div className="row">
        {items.map((i) => (
          <span key={String(i)} className="badge muted" style={{ paddingRight: 4 }}>
            {i}
            <button aria-label={`Remove ${i}`} onClick={() => onChange(items.filter((x) => x !== i))} style={{ background: "transparent", border: 0, color: "var(--muted)", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: "0 6px" }}>
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="row">
        <input className="input" style={{ maxWidth: 260 }} value={text} placeholder={numeric ? "Add a number" : "Add new"} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} aria-label={`Add to ${label}`} />
        <button className="btn outline sm" onClick={add}>
          Add
        </button>
      </div>
      {hint ? <small style={{ color: "var(--placeholder)" }}>{hint}</small> : null}
    </div>
  );
}
