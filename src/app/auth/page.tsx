"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useRepository } from "@/lib/data/provider";
import { isDemoRepository } from "@/lib/data/demo/demo-repository";
import { useAuth } from "@/lib/session/auth";
import { Button, Card, SegmentedControl, TextField } from "@/components/ui";
import { Logo } from "@/components/app/Logo";

type Mode = "signup" | "login";

function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const repo = useRepository();
  const { signUp, logIn, usingSupabase } = useAuth();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "login" ? "login" : "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        const r = await signUp({ name, email, password });
        if (!r.ok) return setError(r.error);
        // A new account starts a brand-new household; the grown-up is added in onboarding.
        if (isDemoRepository(repo)) repo.reset({ mode: "blank", starters: true, householdName: "Our family" });
        if (r.needsConfirmation) setInfo("Check your email to confirm your account. You can keep setting up meanwhile.");
        router.push("/onboarding");
      } else {
        const r = await logIn({ email, password });
        if (!r.ok) return setError(r.error);
        router.push("/profiles");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[calc(2rem+var(--sab))] pt-8">
      <div className="flex items-center justify-between">
        <Link href="/" className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-indigo-700 hover:text-heading">← Back</Link>
        <Logo className="w-32" priority />
        <span className="w-16" />
      </div>
      <div className="flex flex-1 flex-col justify-center py-10">
        <h1 className="text-3xl font-extrabold">{mode === "signup" ? "Create your family account" : "Welcome back"}</h1>
        <p className="mt-2 text-ink-soft">{mode === "signup" ? "One account for the grown-up who sets things up. Kids don't need an email." : "Log in to see your family."}</p>
        <div className="mt-6">
          <SegmentedControl label="Sign up or log in" value={mode} onChange={(m) => { setMode(m); setError(null); }} options={[{ value: "signup", label: "Sign up" }, { value: "login", label: "Log in" }]} />
        </div>
        <Card className="mt-5">
          <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
            {mode === "signup" && <TextField label="Your first name" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mei" />}
            <TextField label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <div className="relative">
              <TextField label="Password" type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} hint={mode === "signup" ? "At least 8 characters." : undefined} />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-[2.05rem] rounded-md px-2 py-1.5 text-xs font-semibold text-gold-400 hover:bg-indigo-600" aria-pressed={show}>{show ? "Hide" : "Show"}</button>
            </div>
            {error && <p role="alert" className="rounded-control bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{error}</p>}
            {info && <p role="status" className="rounded-control bg-info-soft px-4 py-3 text-sm text-info">{info}</p>}
            <Button type="submit" size="lg" loading={busy}>{mode === "signup" ? "Create account" : "Log in"}</Button>
          </form>
        </Card>
        <p className="mt-5 text-center text-sm text-ink-soft">
          {mode === "signup" ? "Already have an account? " : "New to Homelytics? "}
          <button type="button" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(null); }} className="font-semibold text-gold-400 underline underline-offset-4">{mode === "signup" ? "Log in" : "Create an account"}</button>
        </p>
        <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
          {usingSupabase ? "Secured with Supabase Auth." : "Demo mode: your account is stored only on this device (password hashed). Real sign-in turns on when Supabase is connected."}
        </p>
      </div>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm />
    </Suspense>
  );
}
