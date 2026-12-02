"use client";

import { useState, type FormEvent } from "react";
import { request } from "../../lib/api";

export default function SettingsPage() {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("password") !== data.get("confirm")) {
      setMessage("New passwords must match.");
      return;
    }
    setSaving(true);
    try {
      await request("/auth/password", { method: "PUT", body: JSON.stringify({
        current_password: data.get("current"), password: data.get("password"),
      }) });
      form.reset();
      setMessage("Password updated.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Settings</h1>
      <form onSubmit={save} className="grid max-w-lg gap-4 rounded-lg bg-white p-5">
        <h2 className="text-xl font-semibold">Change password</h2>
        <label className="grid gap-1">Current password<input name="current" type="password" autoComplete="current-password" className="rounded border p-2" required /></label>
        <label className="grid gap-1">New password<input name="password" type="password" autoComplete="new-password" className="rounded border p-2" minLength={8} required /></label>
        <label className="grid gap-1">Confirm new password<input name="confirm" type="password" autoComplete="new-password" className="rounded border p-2" minLength={8} required /></label>
        <button className="rounded bg-blue-700 p-2 text-white disabled:opacity-50" disabled={saving}>Update password</button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
