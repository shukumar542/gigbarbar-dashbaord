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

  useEffect(() => {
    if (authed) router.replace("/");
  }, [authed, router]);

  return (
    <div className="login">
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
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
          <Field label="Email">
            <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gigbarber.co.uk" required />
          </Field>
          <Field label="Password">
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <button className="btn" type="submit">
            Log in
          </button>
          <p className="sub">Demo only: any email and password works.</p>
        </div>
      </form>
    </div>
  );
}
