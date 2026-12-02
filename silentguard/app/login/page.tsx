"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { request } from "../lib/api";
import { login, register } from "../services/authService";

function subscribeToHydration() {
  return () => {};
}

export default function LoginPage() {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [registration, setRegistration] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    request<{ enabled: boolean }>("/auth/registration", {}, false)
      .then(({ enabled }) => setRegistration(enabled))
      .catch(() => setRegistration(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const username = String(data.get("email")).trim();
    const password = String(data.get("password"));
    setBusy(true);
    setError("");
    try {
      if (registering) {
        await register(String(data.get("name")), username, password);
        setRegistering(false);
      }
      const token = await login(username, password);
      localStorage.setItem("token", token.access_token);
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form method="post" onSubmit={submit} className="grid w-full max-w-md gap-4 rounded-2xl bg-white p-6 shadow-lg sm:p-8">
        <h1 className="text-3xl font-bold">{registering ? "Create a SilentGuard account" : "SilentGuard Login"}</h1>
        {registering && <label className="grid gap-1">Name
          <input autoComplete="name" name="name" maxLength={100} required className="rounded border p-3" />
        </label>}
        <label className="grid gap-1">Email
          <input type="email" autoComplete="username" name="email" required className="rounded border p-3" />
        </label>
        <label className="grid gap-1">Password
          <input type="password" autoComplete={registering ? "new-password" : "current-password"}
            name="password" minLength={registering ? 8 : undefined} required className="rounded border p-3" />
        </label>
        {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <button type="submit" disabled={!ready || busy} className="rounded bg-blue-700 p-3 font-semibold text-white disabled:opacity-50">
          {!ready ? "Loading sign-in..." : busy ? "Please wait..." : registering ? "Create account" : "Login"}
        </button>
        <noscript><p>Enable JavaScript to sign in to SilentGuard.</p></noscript>
        {registration && <button type="button" disabled={busy} className="text-blue-700 underline"
          onClick={() => { setRegistering(!registering); setError(""); }}>
          {registering ? "Back to login" : "Register as a viewer"}
        </button>}
      </form>
    </main>
  );
}
