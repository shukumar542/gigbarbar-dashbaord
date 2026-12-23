"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field } from "@/components/ui";
import { login, useAuthed } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const authed = useAuthed();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"password" | "code">("password"); // second step: a code sent to the team phone
  const [code, setCode] = useState("");

  useEffect(() => {
    if (authed) router.replace("/");
  }, [authed, router]);

  return (
    <div className="login">
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          if (step === "password") {
            setStep("code");
            return;
          }
          login();
          router.replace("/");
        }}
      >
        <div className="hero">
          <Image src="/logo.svg" alt="GigBarber barber pole" width={76} height={76} unoptimized />
          <h1>
            Gig<span>Barber</span> Admin
          </h1>
          <p>For the GigBarber team only.</p>
        </div>
        <div className="card">
          {step === "password" ? (
            <>
              <Field label="Email">
                <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gigbarber.co.uk" required />
              </Field>
              <Field label="Password">
                <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
              <button className="btn" type="submit">
                Continue
              </button>
              <p className="sub">Demo only: any email and password works.</p>
            </>
          ) : (
            <>
              <p style={{ margin: 0 }}>We sent a 6 digit code to the team phone ending in <b>•• 41</b>. Enter it to log in.</p>
              <Field label="Code">
                <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" autoFocus required />
              </Field>
              <button className="btn" type="submit" disabled={code.length !== 6}>
                Log in
              </button>
              <button className="btn ghost" type="button" onClick={() => { setStep("password"); setCode(""); }}>
                Back
              </button>
              <p className="sub">Demo only: any 6 digits work.</p>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
